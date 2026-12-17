import { renderTweetDetailPage } from '../pages/TweetDetailPage.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import { getTweet, getTweetReplies } from '../services/tweetService.js';
import { renderReplies, renderTweetList } from '../components/TweetList.js';
import { app } from '../utils/dom.js';

function showStatus(container, text) {
  const status = document.createElement('p');
  status.className = 'feed-status';
  status.textContent = text;
  container.replaceChildren(status);
}

// Gönderi detay sayfası: gönderinin kendisi ve altında yanıtları.
// Beğeni, yanıt ve silme butonları bindTweetInteractions üzerinden çalışır.
export async function loadTweetDetail(tweetId) {
  const currentHash = window.location.hash;

  app.innerHTML = renderTweetDetailPage();
  // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
  void refreshNavBadges();

  const container = app.querySelector('#tweet-detail');

  if (!tweetId) {
    showStatus(container, 'Gönderi bulunamadı.');
    return;
  }

  let tweet;

  try {
    tweet = await getTweet(tweetId);
  } catch (error) {
    if (window.location.hash !== currentHash || !container.isConnected) return;
    showStatus(container, `Gönderi yüklenemedi: ${error.message}`);
    return;
  }

  if (window.location.hash !== currentHash || !container.isConnected) return;

  if (
    !tweet ||
    tweet.isDeleted ||
    typeof tweet.content !== 'string' ||
    tweet.content.trim().length === 0
  ) {
    showStatus(container, 'Gönderi bulunamadı.');
    return;
  }

  container.innerHTML = renderTweetList([tweet]);

  // Yanıtlar kartın kendi yanıt alanına çizilir; böylece yeni yanıt
  // gönderildiğinde bindTweetInteractions aynı listeyi yeniler.
  const repliesContainer = container.querySelector('.tweet-replies');

  if (!repliesContainer) return;

  repliesContainer.textContent = 'Yanıtlar yükleniyor...';

  try {
    const page = await getTweetReplies(tweetId);

    if (!repliesContainer.isConnected) return;

    renderReplies(repliesContainer, page.items);
    repliesContainer.dataset.loaded = 'true';
  } catch (error) {
    if (!repliesContainer.isConnected) return;
    repliesContainer.textContent = `Yanıtlar yüklenemedi: ${error.message}`;
  }
}
