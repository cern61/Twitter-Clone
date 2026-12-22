using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Backend.Contracts;
using Backend.Tests.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;

namespace Backend.Tests.Endpoints;

// Kullanıcı arama (GET /api/users/search?q=...).
// Veritabanına gitmeyen senaryolar ApiTestFactory ile, arama sonuçları SQLite'lı AuthTestFactory ile
// test edilir. PostgreSQL'e özgü davranış (citext, LIKE ... ESCAPE) ayrıca UserSearchPostgresTests'te doğrulanır.
public class UserSearchTests : IClassFixture<ApiTestFactory>
{
    private const string Password = "GucluSifre123";
    private readonly ApiTestFactory _apiFactory;

    public UserSearchTests(ApiTestFactory apiFactory) => _apiFactory = apiFactory;

    private static async Task RegisterAsync(
        WebApplicationFactory<Program> factory, string username, string displayName)
    {
        var response = await factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(username, displayName, $"{username}@example.com", Password));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    private static async Task<string[]> SearchAsync(WebApplicationFactory<Program> factory, string query)
    {
        // Token gönderilmez: arama giriş yapmadan da kullanılabilir.
        var users = await factory.CreateClient()
            .GetFromJsonAsync<List<UserSummary>>($"/api/users/search?q={Uri.EscapeDataString(query)}");
        return users!.Select(user => user.Username).ToArray();
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("@")]
    public async Task Search_EmptyQuery_ReturnsEmptyListWithoutDatabase(string query)
    {
        var response = await _apiFactory.CreateClient()
            .GetAsync($"/api/users/search?q={Uri.EscapeDataString(query)}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty((await response.Content.ReadFromJsonAsync<List<UserSummary>>())!);
    }

    [Fact]
    public async Task Search_MissingQuery_ReturnsEmptyList()
    {
        var response = await _apiFactory.CreateClient().GetAsync("/api/users/search");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Empty((await response.Content.ReadFromJsonAsync<List<UserSummary>>())!);
    }

    [Fact]
    public async Task Search_TooLongQuery_ReturnsValidationError()
    {
        var response = await _apiFactory.CreateClient()
            .GetAsync($"/api/users/search?q={new string('a', 51)}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        using var body = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(body.RootElement.GetProperty("errors").TryGetProperty("q", out _));
    }

    [Fact]
    public async Task Search_MatchesUsernameOrDisplayName_IgnoresCaseAndAtSign()
    {
        using var factory = new AuthTestFactory();
        await RegisterAsync(factory, "ali_yilmaz", "Ali Yilmaz");
        await RegisterAsync(factory, "zeynep_k", "Zeynep Ali");
        await RegisterAsync(factory, "veli_can", "Veli Can");

        // "ali" kullanıcı adında (ali_yilmaz) ve görünen adda (Zeynep Ali) geçiyor; sonuç kullanıcı adına göre sıralı.
        string[] aliResults = ["ali_yilmaz", "zeynep_k"];
        string[] veliResults = ["veli_can"];
        Assert.Equal(aliResults, await SearchAsync(factory, "ALI"));
        Assert.Equal(veliResults, await SearchAsync(factory, "@veli"));
        Assert.Empty(await SearchAsync(factory, "olmayan"));
    }

    [Fact]
    public async Task Search_TreatsUnderscoreAsPlainText()
    {
        using var factory = new AuthTestFactory();
        await RegisterAsync(factory, "ab_cd", "Birinci");
        await RegisterAsync(factory, "abxcd", "Ikinci");

        // LIKE'ta _ "herhangi bir karakter" demektir; aramada düz metin olarak ele alınmalı.
        string[] expected = ["ab_cd"];
        Assert.Equal(expected, await SearchAsync(factory, "b_c"));
    }

    [Fact]
    public async Task Search_ReturnsAtMostTenUsers()
    {
        using var factory = new AuthTestFactory();
        for (var i = 1; i <= 12; i++)
        {
            await RegisterAsync(factory, $"kisi{i:00}", $"Kisi {i}");
        }

        var result = await SearchAsync(factory, "kisi");

        Assert.Equal(10, result.Length);
        Assert.Equal("kisi01", result[0]);
    }
}

// Aynı aramanın gerçek PostgreSQL'deki davranışı (citext kullanıcı adı, lower(), LIKE ... ESCAPE).
// Docker yoksa testler atlanır. Veritabanı diğer testlerle paylaşıldığı için adlar rastgele üretilir.
[Collection(PostgresCollection.Name)]
public class UserSearchPostgresTests
{
    private const string Password = "GucluSifre123";
    private readonly PostgresTestFactory _factory;

    public UserSearchPostgresTests(PostgresTestFactory factory) => _factory = factory;

    private static string NewToken() => Guid.NewGuid().ToString("N")[..8];

    private async Task RegisterAsync(string username, string displayName)
    {
        var response = await _factory.CreateClient().PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(username, displayName, $"{username}@example.com", Password));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    private async Task<string[]> SearchAsync(string query)
    {
        var users = await _factory.CreateClient()
            .GetFromJsonAsync<List<UserSummary>>($"/api/users/search?q={Uri.EscapeDataString(query)}");
        return users!.Select(user => user.Username).ToArray();
    }

    [DockerFact]
    public async Task Search_IsCaseInsensitive_OnUsernameAndDisplayName()
    {
        var token = NewToken();
        var byUsername = $"u{token}";                 // aranan metin kullanıcı adında
        var byDisplayName = $"e{NewToken()}";         // aranan metin yalnızca görünen adda
        await RegisterAsync(byUsername, "Test Kullanici");
        await RegisterAsync(byDisplayName, $"Ekran {token.ToUpperInvariant()}");

        // Sonuç kullanıcı adına göre sıralı: "e..." < "u..."
        Assert.Equal(new[] { byDisplayName, byUsername }, await SearchAsync(token.ToUpperInvariant()));
    }

    [DockerFact]
    public async Task Search_TreatsUnderscoreAsPlainText()
    {
        var token = NewToken();
        await RegisterAsync($"{token}_ab", "Birinci");
        await RegisterAsync($"{token}xab", "Ikinci");

        Assert.Equal(new[] { $"{token}_ab" }, await SearchAsync($"{token}_"));
    }
}
