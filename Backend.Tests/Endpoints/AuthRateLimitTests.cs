using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Contracts;
using Backend.Tests.Infrastructure;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Tests.Endpoints;

// Giriş/kayıt uçlarındaki istek sınırı (rate limiting).
// Veritabanına ulaşmayan istekler kullanılır: boş giriş bilgileri doğrulamada 400 döner.
public class AuthRateLimitTests
{
    private const string TooManyMessage = "Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.";
    private static readonly LoginRequest EmptyLogin = new("", "");

    [Fact]
    public async Task Login_FirstThreeRequestsPass_FourthIsRejected()
    {
        using var factory = new RateLimitTestFactory();
        using var client = factory.CreateClient();

        for (var i = 0; i < 3; i++)
        {
            var response = await client.PostAsJsonAsync("/api/auth/login", EmptyLogin);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        var rejected = await client.PostAsJsonAsync("/api/auth/login", EmptyLogin);
        Assert.Equal(HttpStatusCode.TooManyRequests, rejected.StatusCode);
    }

    [Fact]
    public async Task RejectedResponse_HasRetryAfterAndTurkishProblemDetails()
    {
        using var factory = new RateLimitTestFactory();
        using var client = factory.CreateClient();

        HttpResponseMessage response = null!;
        for (var i = 0; i < 4; i++)
        {
            response = await client.PostAsJsonAsync("/api/auth/login", EmptyLogin);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        var retryAfter = Assert.Single(response.Headers.GetValues("Retry-After"));
        Assert.InRange(int.Parse(retryAfter), 1, 60);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal(429, body.RootElement.GetProperty("status").GetInt32());
        Assert.Equal(TooManyMessage, body.RootElement.GetProperty("title").GetString());
    }

    [Fact]
    public async Task LoginAndRegister_ShareTheSameLimit()
    {
        using var factory = new RateLimitTestFactory();
        using var client = factory.CreateClient();

        for (var i = 0; i < 3; i++)
        {
            await client.PostAsJsonAsync("/api/auth/login", EmptyLogin);
        }

        var register = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest("", "Test", "test@example.com", "Test12345!"));
        Assert.Equal(HttpStatusCode.TooManyRequests, register.StatusCode);
    }

    [Fact]
    public async Task WhenLimitIsReached_OtherEndpointsStillWork()
    {
        using var factory = new RateLimitTestFactory();
        using var client = factory.CreateClient();

        for (var i = 0; i < 4; i++)
        {
            await client.PostAsJsonAsync("/api/auth/login", EmptyLogin);
        }

        var health = await client.GetAsync("/health");
        Assert.Equal(HttpStatusCode.OK, health.StatusCode);

        // Auth dışındaki bir API ucu da sınırdan etkilenmez (token yok: 401, 429 değil).
        var notifications = await client.GetAsync("/api/notifications");
        Assert.Equal(HttpStatusCode.Unauthorized, notifications.StatusCode);
    }

    [Fact]
    public async Task EachIpAddress_HasItsOwnCounter()
    {
        using var factory = new RateLimitTestFactory();
        using var client = factory.CreateClient();

        for (var i = 0; i < 4; i++)
        {
            await PostLoginFrom(client, "10.0.0.1");
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, (await PostLoginFrom(client, "10.0.0.1")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PostLoginFrom(client, "10.0.0.2")).StatusCode);
    }

    private static Task<HttpResponseMessage> PostLoginFrom(HttpClient client, string ip)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login")
        {
            Content = JsonContent.Create(EmptyLogin)
        };
        request.Headers.Add(TestClientIpStartupFilter.HeaderName, ip);
        return client.SendAsync(request);
    }

    // ApiTestFactory'nin ayarları + düşük sınır (dakikada 3 istek).
    private sealed class RateLimitTestFactory : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Jwt:Secret", ApiTestFactory.Secret);
            builder.UseSetting("Jwt:Issuer", ApiTestFactory.Issuer);
            builder.UseSetting("Jwt:Audience", ApiTestFactory.Audience);
            builder.UseSetting("ConnectionStrings:Default", "Host=127.0.0.1;Port=1;Database=test;Username=test;Password=test");
            builder.UseSetting("RateLimiting:Auth:PermitLimit", "3");
            builder.UseSetting("RateLimiting:Auth:WindowSeconds", "60");
            builder.ConfigureTestServices(services =>
                services.AddSingleton<IStartupFilter, TestClientIpStartupFilter>());
        }
    }

    // Test sunucusunda istemci IP'si yoktur; bu filtre IP'yi test başlığından alır.
    // Uygulamanın en başında çalıştığı için istek sınırı bu IP'yi görür.
    private sealed class TestClientIpStartupFilter : IStartupFilter
    {
        public const string HeaderName = "X-Test-Client-Ip";

        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use((context, nextMiddleware) =>
            {
                if (IPAddress.TryParse(context.Request.Headers[HeaderName], out var ip))
                {
                    context.Connection.RemoteIpAddress = ip;
                }
                return nextMiddleware(context);
            });
            next(app);
        };
    }
}
