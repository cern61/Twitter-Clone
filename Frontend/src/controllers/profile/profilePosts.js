// Profil gönderilerini sayfa sayfa yükler; "Daha Fazla Gönderi Yükle" butonunu yönetir.
// Kurulum, ilk sayfa yüklenince biten bir Promise döndürür.
import { getUserTweets } from '../../services/profileService.js';
import { renderTweetList, filterVisibleTweets } from '../../components/TweetList.js';
import { createPaginatedList, createStatus } from '../../utils/paginatedList.js';

export async function setupProfilePosts(container, context) {
  const { username, currentHash } = context;

  const postsContainer = container.querySelector('.profile-posts');
  const moreProfileButton = container.querySelector(
    '#load-more-profile-tweets'
  );

  if (!postsContainer) return;

  const postsList = createPaginatedList({
    container: postsContainer,
    moreButton: moreProfileButton,
    fetchPage: cursor => getUserTweets(username, cursor),
    filterItems: filterVisibleTweets,
    // Bir sayfanın tamamı yanıtsa sonraki sayfaya geç.
    skipEmptyPages: true,
    // Profil kaydedildiyse güncel bilgiler kullanılır.
    renderItems: tweets => postsContainer.insertAdjacentHTML(
      'beforeend', renderTweetList(tweets, context.profile)
    ),
    itemSelector: '.tweet-card',
    renderEmpty: list => list.appendChild(createStatus('Henüz gönderi bulunmuyor.')),
    loadingText: 'Gönderiler yükleniyor...',
    errorPrefix: 'Gönderiler yüklenemedi',
    moreButtonText: 'Daha Fazla Gönderi Yükle',
    // Başka bir sayfaya geçildiyse sonuç yazılmaz.
    isStale: () => window.location.hash !== currentHash
  });

  const loadProfileTweets = (loadMore = false) => postsList.load(loadMore);

  moreProfileButton?.addEventListener('click', () => {
    // postsList.load hatalarını kendi içinde yakalayıp listeye yazar; dönen Promise bilerek beklenmiyor.
    void loadProfileTweets(true);
  });

  await loadProfileTweets();
}
