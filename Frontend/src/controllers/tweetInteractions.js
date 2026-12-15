import {
  createTweet,
  likeTweet,
  unlikeTweet,
  getTweetReplies,
  deleteTweet
} from '../services/tweetService.js';
import { renderReplies } from '../components/TweetList.js';
import { app, countCharacters } from '../utils/dom.js';
import { showToast } from '../components/Toast.js';
import { showConfirm } from '../components/ConfirmDialog.js';

// Paylaş butonunun yanında 2 saniyelik geçici bir bilgi yazısı gösterir.
function showShareFeedback(button, text, isError = false) {
  const actions = button.closest('.tweet-actions');

  if (!actions) return;

  actions.querySelector('.share-feedback')?.remove();

  const feedback = document.createElement('span');
  feedback.className = `share-feedback${isError ? ' is-error' : ''}`;
  feedback.setAttribute('role', 'status');
  feedback.textContent = text;
  button.after(feedback);

  setTimeout(() => feedback.remove(), 2000);
}

// Paylaşım menüsü yalnızca dokunmatik (mobil) cihazlarda açılır;
// masaüstünde bağlantı doğrudan panoya kopyalanır.
function canUseShareSheet() {
  return typeof navigator.share === 'function' &&
    window.matchMedia?.('(pointer: coarse)').matches === true;
}

export function bindTweetInteractions() {
  if (!app) return;

  // Beğeni ve yanıt alanını açma
  app.addEventListener('click', async (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    // "Gönderi Oluştur" kısayolu: her sayfada çalışır.
    if (target.closest('.post-button')) {
      const composer = app.querySelector('#tweet-content');

      if (composer) {
        composer.scrollIntoView({ behavior: 'smooth', block: 'center' });
        composer.focus();
      } else {
        sessionStorage.setItem('focusComposer', 'true');
        window.location.hash = '#home';
      }

      return;
    }

    // Gönderi metnine tıklayınca detay sayfasına git.
    // Butonlar, linkler ve yanıt formu bunu tetiklemez.
    const contentElement = target.closest('.tweet-content');

    if (
      contentElement &&
      !target.closest('a, button, form') &&
      !contentElement.closest('.tweet-detail-page') &&
      !window.getSelection()?.toString()
    ) {
      const tweetId = contentElement.closest('.tweet-card')?.dataset.tweetId;

      if (tweetId) {
        window.location.hash = `#tweet/${encodeURIComponent(tweetId)}`;
      }

      return;
    }

    const button = target.closest('button[data-action]');

    if (!button) return;

    const card = button.closest('.tweet-card');

    if (!card) return;

    // GERÇEK API ÜZERİNDEN GÖNDERİ SİLME
    if (button.dataset.action === 'delete') {
      const tweetId = card.dataset.tweetId;

      if (!tweetId) {
        showToast('Gönderi ID bulunamadı.', { type: 'error' });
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

        const list = card.parentElement;
        card.remove();

        // Profildeki gönderi sayısını azalt.
        const tweetCountElement = app.querySelector('#profile-tweet-count');

        if (tweetCountElement) {
          tweetCountElement.textContent = String(
            Math.max(0, (Number(tweetCountElement.textContent) || 0) - 1)
          );
        }

        // Liste boşaldıysa ve yüklenecek başka sayfa yoksa bilgi göster.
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

      } catch (error) {
        showToast(error.message, { type: 'error' });

      } finally {
        if (button.isConnected) {
          button.disabled = false;
        }
      }

      return;
    }

    // PAYLAŞ: mobilde paylaşım menüsü, diğer durumlarda panoya kopyalama
    if (button.dataset.action === 'share') {
      const tweetId = card.dataset.tweetId;

      if (!tweetId) return;

      const url = window.location.origin + window.location.pathname +
        '#tweet/' + encodeURIComponent(tweetId);

      if (canUseShareSheet()) {
        try {
          await navigator.share({ url });
          return;
        } catch (error) {
          // Kullanıcı menüyü kapattıysa bir şey yapma.
          if (error?.name === 'AbortError') return;
          // Diğer hatalarda panoya kopyalamayı dene.
        }
      }

      try {
        await navigator.clipboard.writeText(url);
        showShareFeedback(button, 'Bağlantı kopyalandı');
      } catch {
        showShareFeedback(button, 'Bağlantı kopyalanamadı', true);
      }

      return;
    }

    // GERÇEK API İLE BEĞENME / BEĞENİYİ KALDIRMA
    if (button.dataset.action === 'like') {
      const tweetId = card.dataset.tweetId;
      const liked = button.getAttribute('aria-pressed') === 'true';
      const counter = button.querySelector('.like-count');

      if (!tweetId || !counter) {
        showToast('Gönderi bilgileri bulunamadı.', { type: 'error' });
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

        const newLiked = !liked;

        // API başarılı olduktan sonra arayüzü güncelle
        button.setAttribute('aria-pressed', String(newLiked));

        counter.textContent = String(
          Math.max(0, currentCount + (newLiked ? 1 : -1))
        );

        button.classList.toggle('is-liked', newLiked);

        button.setAttribute(
          'aria-label',
          newLiked ? 'Beğeniyi kaldır' : 'Beğen'
        );

      } catch (error) {
        showToast(error.message, { type: 'error' });

      } finally {
        if (button.isConnected) {
          button.disabled = false;
        }
      }
    }

    // YANIT FORMUNU AÇ / KAPAT VE API'DEN YANITLARI GETİR
    if (button.dataset.action === 'reply') {
      const form = card.querySelector('.reply-composer');
      const repliesContainer = card.querySelector('.tweet-replies');

      if (!form || !repliesContainer) return;

      form.hidden = !form.hidden;

      if (form.hidden) return;

      form.querySelector('textarea')?.focus();

      // Yanıtlar daha önce yüklendiyse tekrar istek gönderme
      if (repliesContainer.dataset.loaded === 'true') return;

      const tweetId = card.dataset.tweetId;

      if (!tweetId) {
        repliesContainer.textContent = 'Gönderi ID bulunamadı.';
        return;
      }

      repliesContainer.textContent = 'Yanıtlar yükleniyor...';

      try {
        const page = await getTweetReplies(tweetId);

        if (!card.isConnected) return;

        renderReplies(repliesContainer, page.items);

        repliesContainer.dataset.loaded = 'true';

      } catch (error) {
        repliesContainer.textContent =
          `Yanıtlar yüklenemedi: ${error.message}`;
      }
    }
  });

  // YANIT KARAKTER SAYACI
  app.addEventListener('input', (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const textarea = target.closest('.reply-composer textarea');

    if (!textarea) return;

    const form = textarea.closest('.reply-composer');
    const counter = form.querySelector('.reply-counter');
    const button = form.querySelector('button[type="submit"]');

    const length = countCharacters(textarea.value.trim());

    counter.textContent = `${length}/280`;
    button.disabled = length === 0 || length > 280;
  });

  // GERÇEK API ÜZERİNDEN YANIT GÖNDERME
  app.addEventListener('submit', async (event) => {
    const target = event.target;

    if (!(target instanceof HTMLFormElement)) return;

    const form = target.closest('.reply-composer');

    if (!form) return;

    event.preventDefault();

    const textarea = form.querySelector('textarea');
    const content = textarea.value.trim();
    const card = form.closest('.tweet-card');
    const tweetId = card?.dataset.tweetId;
    const repliesContainer = card?.querySelector('.tweet-replies');
    const submitButton = form.querySelector('button[type="submit"]');
    const counter = form.querySelector('.reply-counter');

    if (!content || !tweetId || !repliesContainer) return;
    if (submitButton.disabled) return;

    submitButton.disabled = true;
    submitButton.textContent = 'Gönderiliyor...';

    try {
      // Yanıtı ana gönderinin ID'si ile API'ye gönder
      await createTweet(content, tweetId);

      // Formu temizle
      textarea.value = '';
      counter.textContent = '0/280';
      form.hidden = true;

      // Yanıt sayısını artır
      const replyCount = card.querySelector('.reply-count');

      if (replyCount) {
        replyCount.textContent = String(
          (Number(replyCount.textContent) || 0) + 1
        );
      }

      // Eski yanıt listesini geçersiz kıl
      delete repliesContainer.dataset.loaded;

      // Yanıtları yeniden API'den getir
      try {
        const page = await getTweetReplies(tweetId);

        if (!card.isConnected) return;

        renderReplies(repliesContainer, page.items);

        repliesContainer.dataset.loaded = 'true';

      } catch (error) {
        repliesContainer.textContent =
          `Yanıt kaydedildi ancak liste yenilenemedi: ${error.message}`;
      }

    } catch (error) {
      showToast(error.message, { type: 'error' });

    } finally {
      if (submitButton.isConnected) {
        submitButton.textContent = 'Yanıtla';
        const length = countCharacters(textarea.value.trim());
        submitButton.disabled = length === 0 || length > 280;
      }
    }
  });

}
