// Gönderi metnine tıklayınca detay sayfasına (#tweet/<id>) gider.
// Butonlar, linkler, yanıt formu, detay sayfasının kendisi ve metin seçimi bunu tetiklemez.

// Tıklama bu işleyiciye aitse true döner (gidilmese bile); değilse diğer işleyicilere geçilir.
export function openTweetDetail(target) {
  const contentElement = target.closest('.tweet-content');

  if (
    !contentElement ||
    target.closest('a, button, form') ||
    contentElement.closest('.tweet-detail-page') ||
    window.getSelection()?.toString()
  ) return false;

  const tweetId = contentElement.closest('.tweet-card')?.dataset.tweetId;

  if (tweetId) {
    window.location.hash = `#tweet/${encodeURIComponent(tweetId)}`;
  }

  return true;
}
