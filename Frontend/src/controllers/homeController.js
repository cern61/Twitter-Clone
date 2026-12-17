import { renderHomePage } from '../pages/HomePage.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import { getHomeFeed, getPublicFeed } from '../services/feedService.js';
import { createTweet } from '../services/tweetService.js';
import {
  followUser,
  getUserSuggestions
} from '../services/profileService.js';
import { renderTweetList, filterVisibleTweets } from '../components/TweetList.js';
import { app, countCharacters } from '../utils/dom.js';
import { getSafeImageUrl } from '../utils/format.js';
import { showToast } from '../components/Toast.js';
import { createPaginatedList, createStatus } from '../utils/paginatedList.js';
import { bindUserSearch } from '../components/UserSearch.js';

// Ana sayfa akışının sayfa sayfa yükleme durumu (bkz. getHomeFeedList).
let homeFeedList = null;

// Ana sayfa akışı: 'home' = takip edilenler ve kendi gönderilerin, 'public' = Keşfet (herkesin gönderileri).
// Seçim sekme kapanana kadar hatırlanır.
export const HOME_FEED_MODE_KEY = 'homeFeedMode';

function getHomeFeedMode() {
  return sessionStorage.getItem(HOME_FEED_MODE_KEY) === 'public' ? 'public' : 'home';
}

const EMPTY_FEED_MESSAGES = {
  home: 'Takip ettiğin kişilerin gönderisi yok. Keşfet sekmesinden yeni gönderilere göz atabilirsin.',
  public: 'Henüz gönderi bulunmuyor.'
};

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

// Ana sayfa akışı. Sayfa yeniden çizildiyse (yeni .tweet-feed) yeni bir liste oluşturulur;
// eski listenin devam eden isteği, kapsayıcısı sayfadan kalktığı için yok sayılır.
function getHomeFeedList(feed) {
  if (homeFeedList?.container !== feed) {
    homeFeedList = createPaginatedList({
      container: feed,
      moreButton: document.querySelector('#load-more-tweets'),
      fetchPage: cursor => (getHomeFeedMode() === 'public' ? getPublicFeed : getHomeFeed)(cursor),
      filterItems: filterVisibleTweets,
      renderItems: tweets => feed.insertAdjacentHTML('beforeend', renderTweetList(tweets)),
      itemSelector: '.tweet-card',
      renderEmpty: list => list.appendChild(createStatus(EMPTY_FEED_MESSAGES[getHomeFeedMode()])),
      loadingText: 'Gönderiler yükleniyor...',
      errorPrefix: 'Gönderiler yüklenemedi',
      moreButtonText: 'Daha Fazla Gönderi Yükle'
    });
  }

  return homeFeedList;
}

// Backend üzerinden gerçek gönderileri yükle
export async function loadHomeFeed(loadMore = false) {
  const feed = document.querySelector('.tweet-feed');

  if (!feed) return;

  await getHomeFeedList(feed).load(loadMore);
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

      // Geçersiz veya http(s) olmayan fotoğraf adresinde harf avatarı gösterilir.
      const imageUrl = getSafeImageUrl(user.avatarUrl);

      if (imageUrl) {
        const image = document.createElement('img');
        image.src = imageUrl;
        image.alt = displayName;
        avatar.replaceChildren(image);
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

// "Takip ettiklerin" / "Keşfet" sekmeleri: seçili sekmeyi işaretler, tıklanınca akışı yeniden yükler.
export function bindFeedTabs() {
  const tabs = [...app.querySelectorAll('.feed-tab')];

  function markActive(mode) {
    tabs.forEach(tab => {
      const isActive = tab.dataset.feed === mode;
      tab.classList.toggle('active', isActive);
      tab.setAttribute('aria-selected', String(isActive));
    });
  }

  markActive(getHomeFeedMode());

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const mode = tab.dataset.feed === 'public' ? 'public' : 'home';

      if (mode === getHomeFeedMode()) return;

      sessionStorage.setItem(HOME_FEED_MODE_KEY, mode);
      markActive(mode);
      void loadHomeFeed();
    });
  });
}

// Ana sayfa: sayfayı çizer, önerileri ve akışı yükler.
export function initHomePage() {
  app.innerHTML = renderHomePage();
  // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
  void refreshNavBadges();
  void loadUserSuggestions();
  bindTweetComposer();
  bindFeedTabs();
  bindUserSearch(app);

  const moreButton = app.querySelector('#load-more-tweets');

  moreButton?.addEventListener('click', () => {
    void loadHomeFeed(true);
  });

  void loadHomeFeed();
}
