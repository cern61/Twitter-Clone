// Ekranın altında kısa süreli bilgi/hata mesajları (alert() yerine).
// Metin textContent ile basılır; HTML yorumlanmaz.

const MAX_TOASTS = 3;

function getToastRegion() {
  let region = document.querySelector('#toast-region');

  if (!region) {
    region = document.createElement('div');
    region.id = 'toast-region';
    region.className = 'toast-region';
    // #app dışında durur; sayfa değişince silinmez.
    document.body.appendChild(region);
  }

  return region;
}

// type: 'error' | 'success' | 'info'
export function showToast(message, { type = 'info', duration = 4000 } = {}) {
  const region = getToastRegion();

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  // Hatalar ekran okuyucuda hemen, diğerleri sırası gelince okunur.
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const text = document.createElement('span');
  text.className = 'toast-message';
  text.textContent = String(message ?? '');

  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'toast-close';
  closeButton.setAttribute('aria-label', 'Kapat');
  closeButton.textContent = '×';

  let timerId = null;

  const close = () => {
    clearTimeout(timerId);
    toast.remove();
  };

  closeButton.addEventListener('click', close);
  toast.append(text, closeButton);
  region.appendChild(toast);

  // En fazla 3 toast: en eskisini kaldır.
  while (region.children.length > MAX_TOASTS) {
    region.firstElementChild.remove();
  }

  if (duration > 0) {
    timerId = setTimeout(close, duration);
  }

  return close;
}
