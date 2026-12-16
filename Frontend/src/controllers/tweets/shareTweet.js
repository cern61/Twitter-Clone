// Gönderi paylaşma: dokunmatik cihazda paylaşım menüsü, diğer durumlarda bağlantıyı
// panoya kopyalama ve butonun yanında 2 saniyelik geri bildirim.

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

// Paylaşım menüsünü açar. Paylaşıldıysa veya kullanıcı menüyü kapattıysa true;
// menü yoksa ya da başka bir hata olduysa false döner (panoya kopyalanır).
async function tryShareSheet(url) {
  if (!canUseShareSheet()) return false;

  try {
    await navigator.share({ url });
    return true;
  } catch (error) {
    // Kullanıcı menüyü kapattıysa bir şey yapma; diğer hatalarda panoya kopyala.
    return error?.name === 'AbortError';
  }
}

export async function handleShare({ button, card }) {
  const tweetId = card.dataset.tweetId;

  if (!tweetId) return;

  const url = window.location.origin + window.location.pathname +
    '#tweet/' + encodeURIComponent(tweetId);

  if (await tryShareSheet(url)) return;

  try {
    await navigator.clipboard.writeText(url);
    showShareFeedback(button, 'Bağlantı kopyalandı');
  } catch {
    showShareFeedback(button, 'Bağlantı kopyalanamadı', true);
  }
}
