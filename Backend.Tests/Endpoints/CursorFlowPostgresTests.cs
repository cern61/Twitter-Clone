using System.Net.Http.Headers;
using System.Net.Http.Json;
using Backend.Contracts;
using Backend.Data;
using Backend.Models;
using Backend.Tests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace Backend.Tests.Endpoints;

[Collection(PostgresCollection.Name)]
public class CursorFlowPostgresTests(PostgresTestFactory factory)
{
    private static async Task<UserProfile> RegisterAsync(HttpClient client)
    {
        var name = "u" + Guid.NewGuid().ToString("N")[..10];
        using var response = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(name, name, $"{name}@example.com", "GucluSifre123"));
        response.EnsureSuccessStatusCode();
        var auth = (await response.Content.ReadFromJsonAsync<AuthResponse>())!;
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return auth.User;
    }

    // İlk 41 kayıt iki sayfa sınırında da aynı zamana sahip. Son iki kayıt daha eski.
    private async Task<Guid[]> SeedAsync(Guid owner, Guid? peer = null)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var date = DateTime.UtcNow.Date.AddDays(-1);
        // En büyük iki UUID eski kayıtlarda olsun. Yalnızca UUID ile sayfalama bu kayıtları kaçırır.
        var sorted = Enumerable.Range(0, 43).Select(_ => Guid.NewGuid()).OrderDescending().ToArray();
        var ids = sorted.Skip(2).Concat(sorted.Take(2)).ToArray();
        for (var i = 0; i < ids.Length; i++)
        {
            var id = ids[i];
            var time = i < 41 ? date : date.AddDays(-1);
            db.Tweets.Add(new Tweet { Id = id, UserId = owner, Content = $"T{i}", CreatedAt = time });
            if (peer is not Guid other)
            {
                continue;
            }

            // Üç ayrı tabloda aynı UUID dizisiyle beklenen sıralamayı doğrudan karşılaştır.
            db.Messages.Add(new Message
            {
                Id = id, SenderId = i % 2 == 0 ? owner : other, RecipientId = i % 2 == 0 ? other : owner,
                Content = $"M{i}", CreatedAt = time
            });
            db.Notifications.Add(new Notification
            {
                Id = id, ActorId = other, RecipientId = owner, Type = NotificationTypes.Like,
                TweetId = id, CreatedAt = time
            });
        }
        await db.SaveChangesAsync();
        return ids;
    }

    private static async Task AssertPagesAsync<T>(HttpClient client, string path, Func<T, Guid> id,
        Guid[] expected, Func<Task>? afterFirst = null)
    {
        string? cursor = null;
        for (var offset = 0; offset < expected.Length; offset += 20)
        {
            var separator = path.Contains('?') ? '&' : '?';
            var url = cursor is null ? path : $"{path}{separator}cursor={Uri.EscapeDataString(cursor)}";
            var page = (await client.GetFromJsonAsync<PageResponse<T>>(url))!;
            Assert.Equal(expected.Skip(offset).Take(20), page.Items.Select(id));
            cursor = page.NextCursor;
            if (offset + 20 < expected.Length)
            {
                Assert.False(string.IsNullOrWhiteSpace(cursor));
            }
            if (offset == 0 && afterFirst is not null)
            {
                await afterFirst();
            }
        }
        Assert.Null(cursor);
    }

    [DockerFact]
    public async Task Profile_NewPostAndSoftDeletesBetweenPages_KeepRemainingOrder()
    {
        using var client = factory.CreateClient();
        var owner = await RegisterAsync(client);
        var ids = await SeedAsync(owner.Id);
        var expected = ids.Where(id => id != ids[25]).ToArray();
        await AssertPagesAsync<TweetResponse>(client, $"/api/users/{owner.Username}/tweets?includeReplies=false",
            item => item.Id, expected, async () =>
            {
                using var post = await client.PostAsJsonAsync("/api/tweets", new CreateTweetRequest("Yeni", null));
                post.EnsureSuccessStatusCode();
                // İlk sayfanın son kaydı silinse de cursor çalışmalı. Görülmeyen silinmiş kayıt atlanmalı.
                using var boundary = await client.DeleteAsync($"/api/tweets/{ids[19]}");
                boundary.EnsureSuccessStatusCode();
                using var unseen = await client.DeleteAsync($"/api/tweets/{ids[25]}");
                unseen.EnsureSuccessStatusCode();
            });
    }

    [DockerFact]
    public async Task MessagesAndNotifications_EqualTimestamps_ReturnEveryIdExactlyOnce()
    {
        using var client = factory.CreateClient();
        using var other = factory.CreateClient();
        var owner = await RegisterAsync(client);
        var peer = await RegisterAsync(other);
        var ids = await SeedAsync(owner.Id, peer.Id);
        await AssertPagesAsync<MessageResponse>(client, $"/api/messages/{peer.Username}", item => item.Id, ids);
        await AssertPagesAsync<NotificationResponse>(client, "/api/notifications", item => item.Id, ids);
    }
}
