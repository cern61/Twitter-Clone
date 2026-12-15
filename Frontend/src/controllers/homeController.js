import { renderHomePage } from '../pages/HomePage.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import { getHomeFeed } from '../services/feedService.js';
import { createTweet } from '../services/tweetService.js';
import {
  followUser,
  getUserSuggestions
} from '../services/profileService.js';
import { renderTweetList, filterVisibleTweets } from '../components/TweetList.js';
import { app, countCharacters } from '../utils/dom.js';
import { showToast } from '../components/Toast.js';

let homeFeedCursor = null;
let isLoadingHomeFeed = false;
let homeFeedRequestId = 0;

// Tweet oluşturma alanı

export function bindTweetComposer() {
  const textarea = document.querySelector('#tweet-content');
  const counter = document.querySelector('#tweet-counter');
  const button = document.querySelector('#share-tweet');
  const feed = document.querySelector('.tweet-feed');

  if (!textarea || !counter || !button || !feed) return;

  let isSubmitting = false;

  // Başka sayfadan "Gönderi Oluştur" ile gelindiyse yazma alanına odaklan.
  if (sessionStorage.getItem('focusComposer')) {
    sessionStorage.removeItem('focusComposer');
    textarea.focus();
  }

  function updateComposer() {
    const length = countCharacters(textarea.value.trim());

    counter.textContent = `${length}/280`;
    button.disabled =
      isSubmitting || textarea.value.trim().length === 0 || length > 280;
  }

  textarea.addEventListener('input', updateComposer);

  // Gerçek API üzerinden gönderi oluştur
  button.addEventListener('click', async () => {
    const content = textarea.value.trim();

    if (!content || isSubmitting) return;

    isSubmitting = true;
    updateComposer();

    try {
      await createTweet(content);

      textarea.value = '';
      updateComposer();

      // Akışı veritabanından yeniden yükle
      await loadHomeFeed();

    } catch (error) {
      showToast(error.message, { type: 'error' });
    } finally {
      isSubmitting = false;
      updateComposer();
    }
  });

  updateComposer();
}

// Backend üzerinden gerçek gönderileri yükle

export async function loadHomeFeed(loadMore = false) {
  const feed = document.querySelector('.tweet-feed');
  const moreButton = document.querySelector('#load-more-tweets');

  if (!feed) return;

  if (loadMore && (isLoadingHomeFeed || !homeFeedCursor)) return;

  // Yeni istek, devam eden eski isteğin sonucunu geçersiz kılar.
  const requestId = ++homeFeedRequestId;
  const isStale = () =>
    requestId !== homeFeedRequestId || !feed.isConnected;

  if (!loadMore) {
    homeFeedCursor = null;
    feed.innerHTML = '<p class="feed-status">Gönderiler yükleniyor...</p>';

    if (moreButton) moreButton.hidden = true;
  }

  isLoadingHomeFeed = true;

  if (moreButton) {
    moreButton.disabled = true;
    moreButton.textContent = 'Yükleniyor...';
  }

  try {
    const page = await getHomeFeed(loadMore ? homeFeedCursor : null);

    if (isStale()) return;

    feed.querySelector('.feed-status')?.remove();

    const tweetHTML = renderTweetList(
      filterVisibleTweets(page.items, feed)
    );

    if (loadMore) {
      feed.insertAdjacentHTML('beforeend', tweetHTML);
    } else {
      feed.innerHTML = tweetHTML ||
        '<p class="feed-status">Henüz gönderi bulunmuyor.</p>';
    }

    homeFeedCursor = page.nextCursor ?? null;

    if (moreButton) {
      moreButton.hidden = !homeFeedCursor;
    }

  } catch (error) {
    if (isStale()) return;

    const message = document.createElement('p');
    message.className = 'feed-status';
    message.textContent = `Gönderiler yüklenemedi: ${error.message}`;

    feed.querySelector('.feed-status')?.remove();

    if (loadMore) {
      feed.appendChild(message);
    } else {
      feed.replaceChildren(message);
    }

  } finally {
    if (requestId === homeFeedRequestId) {
      isLoadingHomeFeed = false;

      if (moreButton?.isConnected) {
        moreButton.disabled = false;
        moreButton.textContent = 'Daha Fazla Gönderi Yükle';
      }
    }
  }
}

export async function loadUserSuggestions() {
  const container = app.querySelector('.suggestions');

  if (!container) return;

  const heading = container.querySelector('h2');

  container.textContent = 'Öneriler yükleniyor...';

  try {
    const users = await getUserSuggestions();

    if (!container.isConnected) return;

    container.replaceChildren();

    if (heading) {
      container.appendChild(heading);
    } else {
      const title = document.createElement('h2');
      title.textContent = 'Önerilen Kullanıcılar';
      container.appendChild(title);
    }

    if (users.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Şu anda önerilecek kullanıcı yok.';
      container.appendChild(empty);
      return;
    }

    users.forEach(user => {
      const card = document.createElement('div');
      card.className = 'suggested-user';

      const avatar = document.createElement('div');
      avatar.className = 'suggested-user-avatar';

      const displayName = user.displayName || 'Kullanıcı';
      avatar.textContent = displayName.trim().charAt(0).toUpperCase();

      if (user.avatarUrl) {
        const image = document.createElement('img');

        try {
          const imageUrl = new URL(user.avatarUrl);

          if (['http:', 'https:'].includes(imageUrl.protocol)) {
            image.src = imageUrl.href;
            image.alt = displayName;
            avatar.replaceChildren(image);
          }
        } catch {
          // Geçersiz fotoğraf adresinde harf avatarı gösterilir.
        }
      }

      const info = document.createElement('div');
      info.className = 'suggested-user-info';

      const name = document.createElement('strong');
      name.textContent = displayName;

      const username = String(user.username || '')
        .replace(/^@/, '');

      const usernameText = document.createElement('span');
      usernameText.textContent = `@${username}`;

      info.append(name, usernameText);

      const followButton = document.createElement('button');
      followButton.type = 'button';
      followButton.className = 'suggested-follow-button';
      followButton.textContent = 'Takip Et';

      followButton.addEventListener('click', async () => {
        followButton.disabled = true;
        followButton.textContent = 'İşleniyor...';

        try {
          await followUser(username);

          card.remove();

        } catch (error) {
          showToast(error.message, { type: 'error' });
          followButton.disabled = false;
          followButton.textContent = 'Takip Et';
        }
      });

      // Kullanıcı profiline yönlendiren bağlantı
      const profileLink = document.createElement('a');

      profileLink.className = 'suggested-user-link';
      profileLink.href = `#profile/${encodeURIComponent(username)}`;

      profileLink.append(avatar, info);

      // Profil bağlantısı ve takip butonu
      card.append(profileLink, followButton);

      container.appendChild(card);
    });

  } catch (error) {
    container.textContent =
      `Öneriler yüklenemedi: ${error.message}`;
  }
}

// Ana sayfa: sayfayı çizer, önerileri ve akışı yükler.
export function initHomePage() {
  app.innerHTML = renderHomePage();
  refreshNavBadges();
  loadUserSuggestions();
  bindTweetComposer();

  const moreButton = app.querySelector('#load-more-tweets');

  moreButton?.addEventListener('click', () => {
    loadHomeFeed(true);
  });

  loadHomeFeed();
}
