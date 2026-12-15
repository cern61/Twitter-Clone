import { icon } from './icons.js';
import {
  escapeHTML,
  formatFullDate,
  formatRelativeTime,
  getSafeImageUrl
} from '../utils/format.js';

export function renderTweetCard(tweet = {}) {
  const {
    id = '',
    displayName = 'Kullanıcı',
    username = 'kullanici',
    avatar = 'K',
    avatarUrl = '',
    createdAt = '',
    content = '',
    likeCount = 0,
    replyCount = 0,
    isLiked = false,
    isOwner = false
  } = tweet;

  const safeLikeCount = Math.max(0, Number(likeCount) || 0);
  const safeReplyCount = Math.max(0, Number(replyCount) || 0);
  const safeUsername = String(username || '@kullanici').trim().replace(/^@/, '') || 'kullanici';
  const profileHref = `#profile/${encodeURIComponent(safeUsername)}`;
  const imageUrl = getSafeImageUrl(avatarUrl);
  const relativeTime = formatRelativeTime(createdAt);

  const avatarHTML = imageUrl
    ? `<img src="${escapeHTML(imageUrl)}" alt="" loading="lazy">`
    : escapeHTML(avatar);

  return `
    <article
      class="tweet-card"
      data-tweet-id="${escapeHTML(id)}"
    >
      <a class="avatar tweet-avatar" href="${profileHref}" aria-label="${escapeHTML(displayName)} profili">${avatarHTML}</a>

      <div class="tweet-main">

        <header class="tweet-user">
          <a class="tweet-author" href="${profileHref}">${escapeHTML(displayName)}</a>
          <a class="tweet-profile-link" href="${profileHref}">@${escapeHTML(safeUsername)}</a>
          ${relativeTime ? `
          <span class="tweet-dot" aria-hidden="true">·</span>
          <time class="tweet-time" datetime="${escapeHTML(createdAt)}" title="${escapeHTML(formatFullDate(createdAt))}">${escapeHTML(relativeTime)}</time>` : ''}
        </header>

        <p class="tweet-content">${escapeHTML(content)}</p>

        <div class="tweet-actions">

          <button type="button" class="action action-reply" data-action="reply" aria-label="Yanıtla">
            <span class="action-icon">${icon('reply')}</span>
            <span class="reply-count">${safeReplyCount}</span>
          </button>

          <button
            type="button"
            data-action="like"
            class="action action-like${isLiked ? ' is-liked' : ''}"
            aria-pressed="${Boolean(isLiked)}"
            aria-label="${isLiked ? 'Beğeniyi kaldır' : 'Beğen'}"
          >
            <span class="action-icon like-icon" aria-hidden="true">${icon('heart')}</span>
            <span class="like-count">${safeLikeCount}</span>
          </button>

          <button type="button" class="action action-share" data-action="share" aria-label="Paylaş">
            <span class="action-icon">${icon('share')}</span>
          </button>

          ${isOwner ? `
          <button type="button" class="action action-delete" data-action="delete" aria-label="Gönderiyi sil" title="Sil">
            <span class="action-icon">${icon('trash')}</span>
          </button>` : ''}

        </div>

        <form class="reply-composer" hidden>
          <textarea
            maxlength="560"
            placeholder="Yanıtını yaz..."
            aria-label="Yanıtın"
          ></textarea>

          <div class="reply-controls">
            <span class="reply-counter">0/280</span>

            <button type="submit" class="btn btn-primary btn-sm" disabled>
              Yanıtla
            </button>
          </div>
        </form>

        <div class="tweet-replies"></div>

      </div>
    </article>
  `;
}
