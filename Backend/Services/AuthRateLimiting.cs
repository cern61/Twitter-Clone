using System.Globalization;
using System.Threading.RateLimiting;
using Backend.Endpoints;
using Microsoft.AspNetCore.RateLimiting;

namespace Backend.Services;

// Giriş/kayıt uçlarına istek sınırı: art arda şifre denemesini engeller.
// Her IP adresi için ayrı sayaç tutulur; sınır ayardan okunur (yoksa dakikada 10 istek).
public static class AuthRateLimiting
{
    public static IServiceCollection AddAuthRateLimiter(
        this IServiceCollection services, IConfiguration configuration) =>
        services.AddRateLimiter(options =>
        {
            var permitLimit = configuration.GetValue("RateLimiting:Auth:PermitLimit", 10);
            var windowSeconds = configuration.GetValue("RateLimiting:Auth:WindowSeconds", 60);

            options.AddPolicy(AuthEndpoints.RateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permitLimit,
                    Window = TimeSpan.FromSeconds(windowSeconds),
                    QueueLimit = 0,
                    AutoReplenishment = true
                }));

            options.OnRejected = RejectAsync;
        });

    // Sınır aşılınca: 429, Retry-After başlığı ve diğer hatalar gibi ProblemDetails gövdesi.
    private static async ValueTask RejectAsync(OnRejectedContext context, CancellationToken cancellationToken)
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
    }
}
