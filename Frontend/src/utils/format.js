// "şimdi", "5 dk", "3 sa", "2 g" ya da "12 Ara" biçiminde kısa zaman.
export function formatRelativeTime(value, now = new Date()) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  const seconds = Math.max(0, Math.floor((now - date) / 1000));

  if (seconds < 60) return 'şimdi';

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} dk`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} g`;

  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' })
  });
}

// Tam tarih (üzerine gelince gösterilir).
export function formatFullDate(value) {
  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('tr-TR');
}

// Yalnızca tam http(s) adreslerine izin verir; "javascript:", "data:" gibi
// adreslerde ve geçersiz değerlerde boş döner.
function getSafeHttpUrl(value) {
  if (!value) return '';

  try {
    const url = new URL(String(value));

    return ['http:', 'https:'].includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

// Resim adresleri (img src) için.
export function getSafeImageUrl(value) {
  return getSafeHttpUrl(value);
}

// Bağlantı adresleri (a href) için; boş dönerse bağlantı hiç gösterilmemeli.
export function getSafeLinkUrl(value) {
  return getSafeHttpUrl(value);
}

// HTML şablonlarına girecek metni güvenli hâle getirir.
export function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
}

// Kullanıcı adları backend'de harfe duyarsızdır (citext).
export const isSameUsername = (a, b) =>
  String(a || '').toLowerCase() === String(b || '').toLowerCase();
