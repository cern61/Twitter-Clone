using System.Globalization;
using System.Text;
using System.Threading.RateLimiting;
using Backend.Data;
using Backend.Endpoints;
using Backend.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Npgsql;

var builder = WebApplication.CreateBuilder(args);
var jwtSecret = builder.Configuration["Jwt:Secret"];
if (string.IsNullOrWhiteSpace(jwtSecret) || Encoding.UTF8.GetByteCount(jwtSecret) < 32)
{
    throw new InvalidOperationException("Configure Jwt:Secret with at least 32 bytes using user-secrets or an environment variable.");
}

var connectionString = builder.Configuration.GetConnectionString("Default");
if (string.IsNullOrWhiteSpace(connectionString))
{
    throw new InvalidOperationException("Configure ConnectionStrings:Default using user-secrets or an environment variable.");
}

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString).UseSnakeCaseNamingConvention());
builder.Services.AddScoped<JwtTokenService>();
builder.Services.AddHttpClient();
builder.Services.AddScoped<SupabaseStorageService>();
builder.Services.AddProblemDetails();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Name = "Authorization",
        Type = SecuritySchemeType.Http,
        Scheme = "bearer",
        BearerFormat = "JWT",
        In = ParameterLocation.Header
    });
    options.AddSecurityRequirement(new OpenApiSecurityRequirement
    {
        [new OpenApiSecurityScheme
        {
            Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
        }] = []
    });
});
builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
{
    var origins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>()
        ?? (builder.Environment.IsDevelopment()
            ? ["http://localhost:3000", "http://localhost:5173"]
            : []);
    if (origins.Length > 0)
    {
        // Retry-After, tarayıcıdaki JavaScript'in okuyabilmesi için açıkça izin verilir.
        policy.WithOrigins(origins).AllowAnyHeader().AllowAnyMethod().WithExposedHeaders("Retry-After");
    }
}));
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "MaviTwitter",
            ValidateAudience = true,
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "MaviTwitterClient",
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30)
        };
    });
builder.Services.AddAuthorization();

// Giriş/kayıt uçlarına istek sınırı: art arda şifre denemesini engeller.
// Her IP adresi için ayrı sayaç tutulur; sınır ayardan okunur (yoksa dakikada 10 istek).
builder.Services.AddRateLimiter(options =>
{
    var permitLimit = builder.Configuration.GetValue("RateLimiting:Auth:PermitLimit", 10);
    var windowSeconds = builder.Configuration.GetValue("RateLimiting:Auth:WindowSeconds", 60);

    options.AddPolicy(AuthEndpoints.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
        context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permitLimit,
            Window = TimeSpan.FromSeconds(windowSeconds),
            QueueLimit = 0,
            AutoReplenishment = true
        }));

    // Sınır aşılınca: 429, Retry-After başlığı ve diğer hatalar gibi ProblemDetails gövdesi.
    options.OnRejected = async (context, cancellationToken) =>
    {
        var response = context.HttpContext.Response;
        response.StatusCode = StatusCodes.Status429TooManyRequests;

        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            response.Headers.RetryAfter = Math.Max(1, (int)Math.Ceiling(retryAfter.TotalSeconds))
                .ToString(CultureInfo.InvariantCulture);
        }

        await Results.Problem(
            statusCode: StatusCodes.Status429TooManyRequests,
            title: "Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.")
            .ExecuteAsync(context.HttpContext);
    };
});

var app = builder.Build();
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var exception = context.Features.Get<Microsoft.AspNetCore.Diagnostics.IExceptionHandlerFeature>()?.Error;
    var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("ApiErrors");
    var postgresError = exception as PostgresException
        ?? (exception as DbUpdateException)?.GetBaseException() as PostgresException;

    if (postgresError is not null)
    {
        context.Response.StatusCode = postgresError.SqlState switch
        {
            PostgresErrorCodes.UniqueViolation => StatusCodes.Status409Conflict,
            PostgresErrorCodes.CheckViolation => StatusCodes.Status400BadRequest,
            PostgresErrorCodes.ForeignKeyViolation => StatusCodes.Status404NotFound,
            _ => StatusCodes.Status500InternalServerError
        };
        logger.LogWarning("Database request failed with PostgreSQL code {SqlState}.", postgresError.SqlState);
    }
    else
    {
        context.Response.StatusCode = StatusCodes.Status500InternalServerError;
        logger.LogError(exception, "Unhandled API request failure.");
    }

    await Results.Problem(
        statusCode: context.Response.StatusCode,
        title: context.Response.StatusCode == StatusCodes.Status500InternalServerError
            ? "An unexpected error occurred."
            : "The request could not be completed.",
        extensions: new Dictionary<string, object?> { ["traceId"] = context.TraceIdentifier })
        .ExecuteAsync(context);
}));

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("Frontend");
// CORS'tan sonra: reddedilen 429 cevabı da CORS başlıklarını alır, tarayıcı mesajı okuyabilir;
// endpoint'lerden önce: sınır aşılınca istek giriş/kayıt koduna (ve veritabanına) hiç ulaşmaz.
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapAuthEndpoints();
app.MapUserEndpoints();
app.MapTweetEndpoints();
app.MapFeedEndpoints();
app.MapMessageEndpoints();
app.MapNotificationEndpoints();
await app.RunAsync();

public partial class Program;
