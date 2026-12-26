using Backend.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Backend.Data;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Tweet> Tweets => Set<Tweet>();
    public DbSet<Like> Likes => Set<Like>();
    public DbSet<Follow> Follows => Set<Follow>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var isPostgreSql = Database.IsNpgsql();
        var sql = isPostgreSql ? ProviderSql.PostgreSql : ProviderSql.Sqlite;

        if (isPostgreSql)
        {
            modelBuilder.HasDefaultSchema("public");
        }

        modelBuilder.Entity<User>(entity => ConfigureUser(entity, sql));
        modelBuilder.Entity<Tweet>(entity => ConfigureTweet(entity, sql));
        modelBuilder.Entity<Like>(entity => ConfigureLike(entity, sql));
        modelBuilder.Entity<Follow>(entity => ConfigureFollow(entity, sql));
        modelBuilder.Entity<Message>(entity => ConfigureMessage(entity, sql));
        modelBuilder.Entity<Notification>(entity => ConfigureNotification(entity, sql));
    }

    private static void ConfigureUser(EntityTypeBuilder<User> entity, ProviderSql sql)
    {
        entity.HasKey(user => user.Id);
        entity.Property(user => user.Id).HasDefaultValueSql(sql.NewId);
        entity.Property(user => user.Username).HasColumnType(sql.IgnoreCaseType)
            .UseCollation(sql.IgnoreCaseCollation).HasMaxLength(15);
        entity.Property(user => user.DisplayName).HasMaxLength(50);
        entity.Property(user => user.Email).HasColumnType(sql.IgnoreCaseType)
            .UseCollation(sql.IgnoreCaseCollation).HasMaxLength(254);
        entity.Property(user => user.Bio).HasMaxLength(160);
        entity.Property(user => user.Location).HasMaxLength(30);
        entity.Property(user => user.Website).HasMaxLength(100);
        entity.Property(user => user.AvatarUrl).HasMaxLength(500);
        entity.Property(user => user.CreatedAt).HasDefaultValueSql(sql.Now);
        entity.Property(user => user.UpdatedAt).HasDefaultValueSql(sql.Now);
    }

    private static void ConfigureTweet(EntityTypeBuilder<Tweet> entity, ProviderSql sql)
    {
        entity.HasKey(tweet => tweet.Id);
        entity.Property(tweet => tweet.Id).HasDefaultValueSql(sql.NewId);
        entity.Property(tweet => tweet.Content).HasMaxLength(280);
        entity.Property(tweet => tweet.CreatedAt).HasDefaultValueSql(sql.Now);
        entity.HasQueryFilter(tweet => tweet.DeletedAt == null);
        entity.HasOne(tweet => tweet.Author).WithMany().HasForeignKey(tweet => tweet.UserId)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasOne<Tweet>().WithMany().HasForeignKey(tweet => tweet.ParentId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    private static void ConfigureLike(EntityTypeBuilder<Like> entity, ProviderSql sql)
    {
        entity.HasKey(like => new { like.UserId, like.TweetId });
        entity.Property(like => like.CreatedAt).HasDefaultValueSql(sql.Now);
        entity.HasOne<User>().WithMany().HasForeignKey(like => like.UserId).OnDelete(DeleteBehavior.Cascade);
        entity.HasOne<Tweet>().WithMany().HasForeignKey(like => like.TweetId).OnDelete(DeleteBehavior.Cascade);
    }

    private static void ConfigureFollow(EntityTypeBuilder<Follow> entity, ProviderSql sql)
    {
        entity.HasKey(follow => new { follow.FollowerId, follow.FollowingId });
        entity.Property(follow => follow.CreatedAt).HasDefaultValueSql(sql.Now);
        entity.HasOne<User>().WithMany().HasForeignKey(follow => follow.FollowerId).OnDelete(DeleteBehavior.Cascade);
        entity.HasOne<User>().WithMany().HasForeignKey(follow => follow.FollowingId).OnDelete(DeleteBehavior.Cascade);
    }

    private static void ConfigureMessage(EntityTypeBuilder<Message> entity, ProviderSql sql)
    {
        entity.HasKey(message => message.Id);
        entity.Property(message => message.Id).HasDefaultValueSql(sql.NewId);
        entity.Property(message => message.Content).HasMaxLength(1000);
        entity.Property(message => message.CreatedAt).HasDefaultValueSql(sql.Now);
        entity.HasOne(message => message.Sender).WithMany().HasForeignKey(message => message.SenderId)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasOne<User>().WithMany().HasForeignKey(message => message.RecipientId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    private static void ConfigureNotification(EntityTypeBuilder<Notification> entity, ProviderSql sql)
    {
        entity.HasKey(notification => notification.Id);
        entity.Property(notification => notification.Id).HasDefaultValueSql(sql.NewId);
        entity.Property(notification => notification.Type).HasMaxLength(10);
        entity.Property(notification => notification.CreatedAt).HasDefaultValueSql(sql.Now);
        entity.HasOne(notification => notification.Actor).WithMany().HasForeignKey(notification => notification.ActorId)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasOne<User>().WithMany().HasForeignKey(notification => notification.RecipientId)
            .OnDelete(DeleteBehavior.Cascade);
        entity.HasOne<Tweet>().WithMany().HasForeignKey(notification => notification.TweetId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    // Gerçek veritabanı PostgreSQL, testlerin bir kısmı SQLite kullanır; ikisinde farklı yazılan SQL parçaları.
    private sealed record ProviderSql(string? NewId, string Now, string IgnoreCaseType, string? IgnoreCaseCollation)
    {
        public static readonly ProviderSql PostgreSql = new("gen_random_uuid()", "now()", "citext", null);
        public static readonly ProviderSql Sqlite = new(null, "CURRENT_TIMESTAMP", "TEXT", "NOCASE");
    }
}
