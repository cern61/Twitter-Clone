import { renderTweetCard } from './TweetCard.js';
import { getCurrentUser } from '../services/session.js';

// Yanıt listesini ekrana çizer.
export function renderReplies(container, items) {
  const replies = items.filter(reply =>
    !reply.isDeleted &&
    !reply.parentDeleted &&
    typeof reply.content === 'string' &&
    reply.content.trim().length > 0
  );

  container.replaceChildren();

  if (replies.length === 0) {
    container.textContent = 'Henüz yanıt bulunmuyor.';
    return;
  }

  replies.forEach(reply => {
    const item = document.createElement('div');
    item.className = 'tweet-reply';

    const author = reply.author ?? {};

    const header = document.createElement('div');
    header.className = 'tweet-reply-header';

    const authorName = document.createElement('strong');
    authorName.textContent = author.displayName || 'Kullanıcı';

    const username = document.createElement('span');
    username.textContent =
      `@${(author.username || 'kullanici').replace(/^@/, '')}`;

    header.append(authorName, username);

    const content = document.createElement('p');
    content.textContent = reply.content;

    item.append(header, content);
    container.appendChild(item);
  });
}

// Akışta ve profilde gösterilebilecek ana gönderiler.
export function filterVisibleTweets(items, container) {
  const existingIds = new Set(
    [...container.querySelectorAll('.tweet-card')]
      .map(card => card.dataset.tweetId)
  );

  return items.filter(tweet =>
    tweet.parentId === null &&
    !tweet.isDeleted &&
    typeof tweet.content === 'string' &&
    tweet.content.trim().length > 0 &&
    !existingIds.has(String(tweet.id))
  );
}

// Gönderi listesini HTML'e çevirir.
export function renderTweetList(tweets, fallbackAuthor = {}) {
  const currentUser = getCurrentUser();

  return tweets.map(tweet => {
    const author = tweet.author ?? {};
    const displayName =
      author.displayName || fallbackAuthor.displayName || 'Kullanıcı';
    const username =
      author.username || fallbackAuthor.username || 'kullanici';

    return renderTweetCard({
      id: tweet.id,
      displayName,
      username,
      avatar: displayName.trim().charAt(0).toUpperCase(),
      avatarUrl: author.avatarUrl || fallbackAuthor.avatarUrl,
      createdAt: tweet.createdAt,
      content: tweet.content,
      likeCount: tweet.likeCount,
      replyCount: tweet.replyCount,
      isLiked: tweet.isLiked,
      isOwner: Boolean(
        currentUser?.id &&
        author.id &&
        String(currentUser.id).toLowerCase() ===
        String(author.id).toLowerCase()
      )
    });
  }).join('');
}
