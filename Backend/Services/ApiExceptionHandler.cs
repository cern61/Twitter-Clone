using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace Backend.Services;

// Yakalanmayan hataları günlüğe yazar ve ProblemDetails gövdesiyle cevaplar.
public static class ApiExceptionHandler
{
    public static async Task HandleAsync(HttpContext context)
    {
        var exception = context.Features.Get<IExceptionHandlerFeature>()?.Error;
        var logger = context.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("ApiErrors");
        var postgresError = exception as PostgresException
            ?? (exception as DbUpdateException)?.GetBaseException() as PostgresException;

        if (postgresError is not null)
        {
            context.Response.StatusCode = StatusCodeFor(postgresError);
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
    }

    private static int StatusCodeFor(PostgresException error) => error.SqlState switch
    {
        PostgresErrorCodes.UniqueViolation => StatusCodes.Status409Conflict,
        PostgresErrorCodes.CheckViolation => StatusCodes.Status400BadRequest,
        PostgresErrorCodes.ForeignKeyViolation => StatusCodes.Status404NotFound,
        _ => StatusCodes.Status500InternalServerError
    };
}
