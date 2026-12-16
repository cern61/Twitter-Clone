// Gönderi silme: onay penceresi, API isteği, kartı kaldırma ve liste/sayı güncellemesi.
// Detay sayfasında silinen gönderiden sonra ana sayfaya dönülür.
import { deleteTweet } from '../../services/tweetService.js';
import { showToast } from '../../components/Toast.js';
import { showConfirm } from '../../components/ConfirmDialog.js';
import { app } from '../../utils/dom.js';
import { showErrorToast } from './notify.js';

export async function handleDelete({ button, card }) {
  const tweetId = card.dataset.tweetId;

  if (!tweetId) {
    showErrorToast('Gönderi ID bulunamadı.');
    return;
  }

  const confirmed = await showConfirm({
    title: 'Gönderi silinsin mi?',
    message: 'Bu işlem geri alınamaz.',
    confirmText: 'Sil',
    danger: true
  });

  if (!confirmed) return;

  button.disabled = true;

  try {
    await deleteTweet(tweetId);

    showToast('Gönderi silindi.', { type: 'success' });

    // Detay sayfasında silinen gönderiden sonra ana sayfaya dön.
    if (card.closest('.tweet-detail-page')) {
      window.location.hash = '#home';
      return;
    }

    removeCard(card);

  } catch (error) {
    showErrorToast(error.message);

  } finally {
    if (button.isConnected) {
      button.disabled = false;
    }
  }
}

// Kartı listeden kaldırır, profildeki gönderi sayısını azaltır ve
// liste boşaldıysa (yüklenecek başka sayfa da yoksa) bilgi gösterir.
function removeCard(card) {
  const list = card.parentElement;
  card.remove();

  const tweetCountElement = app.querySelector('#profile-tweet-count');

  if (tweetCountElement) {
    tweetCountElement.textContent = String(
      Math.max(0, (Number(tweetCountElement.textContent) || 0) - 1)
    );
  }

  const moreButton = app.querySelector(
    '#load-more-tweets, #load-more-profile-tweets'
  );

  if (
    list?.isConnected &&
    !list.querySelector('.tweet-card') &&
    (!moreButton || moreButton.hidden)
  ) {
    list.innerHTML =
      '<p class="feed-status">Henüz gönderi bulunmuyor.</p>';
  }
}
