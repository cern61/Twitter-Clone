import { escapeHTML, getSafeImageUrl } from '../utils/format.js';
import { getCurrentUser } from '../services/session.js';

// maxlength UTF-16 birimi sayar (emoji = 2). Asıl 280 sınırı sayaç ve
// backend tarafından karakter (rune) bazında uygulanır.
export function renderTweetComposer() {
  const user = getCurrentUser();
  const name = user?.displayName || user?.username || 'K';
  const avatarUrl = getSafeImageUrl(user?.avatarUrl);
  const avatar = avatarUrl
    ? `<img src="${escapeHTML(avatarUrl)}" alt="">`
    : escapeHTML(name.trim().charAt(0).toUpperCase());

  return `
    <section class="tweet-composer">

      <span class="avatar" aria-hidden="true">${avatar}</span>

      <div class="composer-main">
        <textarea
          id="tweet-content"
          maxlength="560"
          rows="2"
          placeholder="Neler oluyor?"
          aria-label="Gönderi metni"
        ></textarea>

        <div class="composer-actions">

          <span id="tweet-counter" class="tweet-counter">0/280</span>

          <button
            type="button"
            id="share-tweet"
            class="btn btn-primary share-button"
            disabled
          >
            Paylaş
          </button>

        </div>
      </div>

    </section>
  `;
}
