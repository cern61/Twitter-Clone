using Backend.Contracts;
using Backend.Data;
using Backend.Models;
using Microsoft.EntityFrameworkCore;

namespace Backend.Services;

public static class TweetPaging
{
    public const int PageSize = 20;

    public static IQueryable<Tweet> BeforeCursor(IQueryable<Tweet> query, TweetCursor? cursor) =>
        cursor is null
            ? query
            : query.Where(tweet => tweet.CreatedAt < cursor.CreatedAt
                || (tweet.CreatedAt == cursor.CreatedAt && tweet.Id < cursor.Id));

    public static async Task<PageResponse<TweetResponse>> ReadAsync(
        IQueryable<Tweet> query, AppDbContext db, Guid? viewerId, CancellationToken cancellationToken)
    {
        var items = await query
            .Where(tweet => tweet.DeletedAt == null)
            .OrderByDescending(tweet => tweet.CreatedAt)
            .ThenByDescending(tweet => tweet.Id)
            .ProjectTweets(db, viewerId)
            .Take(PageSize + 1)
            .ToListAsync(cancellationToken);

        return ToPage(items, tweet => new TweetCursor(tweet.CreatedAt, tweet.Id));
    }

    // PageSize + 1 kayıt okunmuş listeyi sayfa yanıtına çevirir. Fazladan okunan kayıt
    // varsa onu atar ve son kaydın (created_at, id) bilgisinden sonraki cursor'ı üretir.
    // Tweet, mesaj ve bildirim listeleri aynı sayfalama kuralını bu metotla paylaşır.
    public static PageResponse<T> ToPage<T>(List<T> items, Func<T, TweetCursor> cursorOf)
    {
        var hasMore = items.Count > PageSize;
        if (hasMore)
        {
            items.RemoveAt(PageSize);
        }

        var nextCursor = hasMore && items.Count > 0
            ? ApiHelpers.EncodeCursor(cursorOf(items[^1]))
            : null;
        return new PageResponse<T>(items, nextCursor);
    }
}
