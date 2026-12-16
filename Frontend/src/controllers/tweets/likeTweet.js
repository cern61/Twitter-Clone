// Beğeni / beğeniyi geri alma: arayüz yalnızca API isteği başarılı olunca güncellenir.
import { likeTweet, unlikeTweet } from '../../services/tweetService.js';
import { showErrorToast } from './notify.js';

export async function handleLike({ button, card }) {
  const tweetId = card.dataset.tweetId;
  const liked = button.getAttribute('aria-pressed') === 'true';
  const counter = button.querySelector('.like-count');

  if (!tweetId || !counter) {
    showErrorToast('Gönderi bilgileri bulunamadı.');
    return;
  }

  const currentCount = Number(counter.textContent) || 0;

  // Tekrarlanan istekleri engelle
  if (button.disabled) return;

  button.disabled = true;

  try {
    if (liked) {
      await unlikeTweet(tweetId);
    } else {
      await likeTweet(tweetId);
    }

    // API başarılı olduktan sonra arayüzü güncelle
    showLikeState(button, counter, !liked, currentCount);

  } catch (error) {
    showErrorToast(error.message);

  } finally {
    if (button.isConnected) {
      button.disabled = false;
    }
  }
}

function showLikeState(button, counter, newLiked, previousCount) {
  button.setAttribute('aria-pressed', String(newLiked));

  counter.textContent = String(
    Math.max(0, previousCount + (newLiked ? 1 : -1))
  );

  button.classList.toggle('is-liked', newLiked);

  button.setAttribute(
    'aria-label',
    newLiked ? 'Beğeniyi kaldır' : 'Beğen'
  );
}
