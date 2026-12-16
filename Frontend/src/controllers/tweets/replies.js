// Yanıtlar: yanıt alanını açma/kapama, yanıtları yükleme, karakter sayacı ve yanıt gönderme.
import { createTweet, getTweetReplies } from '../../services/tweetService.js';
import { renderReplies } from '../../components/TweetList.js';
import { countCharacters } from '../../utils/dom.js';
import { showErrorToast } from './notify.js';

const MAX_REPLY_LENGTH = 280;

// Yanıtları API'den getirip kartın yanıt alanına çizer; hata olursa fırlatır.
async function loadReplies(card, repliesContainer, tweetId) {
  const page = await getTweetReplies(tweetId);

  if (!card.isConnected) return;

  renderReplies(repliesContainer, page.items);
  repliesContainer.dataset.loaded = 'true';
}

// Yanıt formunu aç / kapat; ilk açılışta yanıtları getir.
export async function handleReplyToggle({ card }) {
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
    await loadReplies(card, repliesContainer, tweetId);
  } catch (error) {
    repliesContainer.textContent =
      `Yanıtlar yüklenemedi: ${error.message}`;
  }
}

// Yanıt kutusunun gönder butonu: boşsa veya sınır aşıldıysa kapalı.
function updateSubmitState(textarea, submitButton) {
  const length = countCharacters(textarea.value.trim());
  submitButton.disabled = length === 0 || length > MAX_REPLY_LENGTH;

  return length;
}

// Yanıt karakter sayacı
export function handleReplyInput(textarea) {
  const form = textarea.closest('.reply-composer');
  const length = updateSubmitState(textarea, form.querySelector('button[type="submit"]'));

  form.querySelector('.reply-counter').textContent = `${length}/${MAX_REPLY_LENGTH}`;
}

// Yanıtı ana gönderinin ID'si ile API'ye gönderir.
export async function handleReplySubmit(form) {
  const textarea = form.querySelector('textarea');
  const content = textarea.value.trim();
  const card = form.closest('.tweet-card');
  const tweetId = card?.dataset.tweetId;
  const repliesContainer = card?.querySelector('.tweet-replies');
  const submitButton = form.querySelector('button[type="submit"]');

  if (!content || !tweetId || !repliesContainer || submitButton.disabled) return;

  submitButton.disabled = true;
  submitButton.textContent = 'Gönderiliyor...';

  try {
    await createTweet(content, tweetId);
    resetReplyForm(form, card);
    await refreshReplies(card, repliesContainer, tweetId);

  } catch (error) {
    showErrorToast(error.message);

  } finally {
    if (submitButton.isConnected) {
      submitButton.textContent = 'Yanıtla';
      updateSubmitState(textarea, submitButton);
    }
  }
}

// Formu temizleyip kapatır ve kartın yanıt sayısını artırır.
function resetReplyForm(form, card) {
  form.querySelector('textarea').value = '';
  form.querySelector('.reply-counter').textContent = `0/${MAX_REPLY_LENGTH}`;
  form.hidden = true;

  const replyCount = card.querySelector('.reply-count');

  if (replyCount) {
    replyCount.textContent = String((Number(replyCount.textContent) || 0) + 1);
  }
}

// Eski listeyi geçersiz kılıp yeniden getirir; yanıt kaydedildiği için hatada yalnızca bilgi yazılır.
async function refreshReplies(card, repliesContainer, tweetId) {
  delete repliesContainer.dataset.loaded;

  try {
    await loadReplies(card, repliesContainer, tweetId);
  } catch (error) {
    repliesContainer.textContent =
      `Yanıt kaydedildi ancak liste yenilenemedi: ${error.message}`;
  }
}
