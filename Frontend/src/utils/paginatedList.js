// Cursor ile sayfa sayfa yüklenen listeler ("Daha fazla" butonlu akış, profil, bildirimler) için ortak yardımcı.
// Her liste kendi durumunu (cursor, yükleniyor bayrağı, istek numarası) kendi içinde tutar.

const BUTTON_LOADING_TEXT = 'Yükleniyor...';

// Listede gösterilen bilgi/hata satırı: <p class="feed-status">.
export function createStatus(text) {
  const status = document.createElement('p');
  status.className = 'feed-status';
  status.textContent = text;
  return status;
}

function setButtonHidden(button, hidden) {
  if (button) button.hidden = hidden;
}

// Yüklenirken buton kapanır ve "Yükleniyor..." yazar; bitince (sayfada duruyorsa) eski haline döner.
function setButtonLoading(button, loading, idleText) {
  if (!button || (!loading && !button.isConnected)) return;

  button.disabled = loading;
  button.textContent = loading ? BUTTON_LOADING_TEXT : idleText;
}

// Sayfayı getirip süzer; skipEmptyPages açıksa süzülünce boş kalan sayfaları atlar.
// Sonuç bu arada geçersiz olduysa null döner.
async function fetchVisibleItems(options, startCursor, stale) {
  let nextCursor = startCursor;
  let items;

  do {
    const page = await options.fetchPage(nextCursor);

    if (stale()) return null;

    items = options.filterItems(page.items, options.container);
    nextCursor = page.nextCursor ?? null;
  } while (options.skipEmptyPages && items.length === 0 && nextCursor);

  return { items, nextCursor };
}

// İlk sayfa listenin yerine geçer, sonraki sayfalar sona eklenir.
function showItems(options, items, loadMore) {
  const { container } = options;

  if (loadMore) {
    container.querySelector('.feed-status')?.remove();
  } else {
    container.replaceChildren();
  }

  options.renderItems(items, { loadMore, container });

  if (!container.querySelector(options.itemSelector)) options.renderEmpty(container);
}

// İlk yüklemede hata listenin yerine, sonraki sayfalarda listenin sonuna yazılır.
function showError(options, error, loadMore) {
  const { container } = options;
  const message = createStatus(`${options.errorPrefix}: ${error.message}`);

  container.querySelector('.feed-status')?.remove();

  if (loadMore) {
    container.appendChild(message);
  } else {
    container.replaceChildren(message);
  }
}

const DEFAULTS = {
  moreButton: null,
  filterItems: items => items,
  skipEmptyPages: false,
  loadingText: '',
  renderEmpty: () => {},
  isStale: () => false,
  onLoaded: () => {}
};

export function createPaginatedList(userOptions) {
  const options = { ...DEFAULTS, ...userOptions };
  const { container, moreButton } = options;
  const renderLoading = options.renderLoading ??
    (target => target.replaceChildren(createStatus(options.loadingText)));

  let cursor = null;
  let isLoading = false;
  let requestId = 0;

  // İlk yüklemede liste "yükleniyor" görünümüne geçer, cursor sıfırlanır, buton gizlenir.
  function startLoading(loadMore) {
    if (!loadMore) {
      cursor = null;
      renderLoading(container);
      setButtonHidden(moreButton, true);
    }

    isLoading = true;
    setButtonLoading(moreButton, true);
  }

  function finishLoading() {
    isLoading = false;
    setButtonLoading(moreButton, false, options.moreButtonText);
  }

  // loadMore=false: listeyi baştan yükler (devam eden isteği geçersiz kılar).
  // loadMore=true: sonraki sayfayı ekler; yükleme sürüyorsa veya sayfa kalmadıysa bir şey yapmaz.
  async function load(loadMore = false) {
    if (loadMore && (isLoading || !cursor)) return;

    const id = ++requestId;
    const stale = () => id !== requestId || !container.isConnected || options.isStale();

    startLoading(loadMore);

    try {
      const result = await fetchVisibleItems(options, loadMore ? cursor : null, stale);

      if (!result) return;

      showItems(options, result.items, loadMore);
      cursor = result.nextCursor;
      setButtonHidden(moreButton, !cursor);
      options.onLoaded();

    } catch (error) {
      if (!stale()) showError(options, error, loadMore);

    } finally {
      // Yeni bir istek başladıysa bayrak ve buton onundur.
      if (id === requestId) finishLoading();
    }
  }

  // Durumu sıfırlar ve devam eden isteğin sonucunu geçersiz kılar.
  function reset() {
    requestId++;
    cursor = null;
    finishLoading();
  }

  return { container, load, reset };
}
