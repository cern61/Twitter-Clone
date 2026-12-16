// Profil gönderilerini sayfa sayfa yükler; "Daha Fazla Gönderi Yükle" butonunu yönetir.
// Kurulum, ilk sayfa yüklenince biten bir Promise döndürür.
import { getUserTweets } from '../../services/profileService.js';
import { renderTweetList, filterVisibleTweets } from '../../components/TweetList.js';

export async function setupProfilePosts(container, context) {
  const { username, currentHash } = context;

  const postsContainer = container.querySelector('.profile-posts');
  const moreProfileButton = container.querySelector(
    '#load-more-profile-tweets'
  );

  if (!postsContainer) return;

  let profileCursor = null;
  let profileHasMore = true;
  let isLoadingProfileTweets = false;

  async function loadProfileTweets(loadMore = false) {
    if (isLoadingProfileTweets) return;

    if (loadMore && (!profileHasMore || !profileCursor)) return;

    isLoadingProfileTweets = true;

    if (!loadMore) {
      postsContainer.innerHTML =
        '<p class="feed-status">Gönderiler yükleniyor...</p>';
    }

    if (moreProfileButton) {
      moreProfileButton.disabled = true;
      moreProfileButton.textContent = 'Yükleniyor...';
    }

    try {
      let cursor = loadMore ? profileCursor : null;
      let page;
      let tweets;

      // Bir sayfanın tamamı yanıtsa sonraki sayfaya geç.
      do {
        page = await getUserTweets(username, cursor);

        if (
          window.location.hash !== currentHash ||
          !postsContainer.isConnected
        ) return;

        tweets = filterVisibleTweets(page.items, postsContainer);
        cursor = page.nextCursor ?? null;
      } while (tweets.length === 0 && cursor);

      // Profil kaydedildiyse güncel bilgiler kullanılır.
      const tweetHTML = renderTweetList(tweets, context.profile);

      if (loadMore) {
        postsContainer.querySelector('.feed-status')?.remove();
        postsContainer.insertAdjacentHTML('beforeend', tweetHTML);
      } else {
        postsContainer.innerHTML = tweetHTML ||
          '<p class="feed-status">Henüz gönderi bulunmuyor.</p>';
      }

      profileCursor = page.nextCursor ?? null;
      profileHasMore = Boolean(profileCursor);

      if (moreProfileButton) {
        moreProfileButton.hidden = !profileHasMore;
      }

    } catch (error) {
      const message = document.createElement('p');
      message.className = 'feed-status';
      message.textContent =
        `Gönderiler yüklenemedi: ${error.message}`;

      postsContainer.querySelector('.feed-status')?.remove();

      if (loadMore) {
        postsContainer.appendChild(message);
      } else {
        postsContainer.replaceChildren(message);
      }

    } finally {
      isLoadingProfileTweets = false;

      if (moreProfileButton?.isConnected) {
        moreProfileButton.disabled = false;
        moreProfileButton.textContent =
          'Daha Fazla Gönderi Yükle';
      }
    }
  }

  moreProfileButton?.addEventListener('click', () => {
    loadProfileTweets(true);
  });

  await loadProfileTweets();
}
