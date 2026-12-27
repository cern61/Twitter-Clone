import { apiRequest } from './apiClient.js';
import { isLoggedIn } from './session.js';

// Bildirimler yalnızca giriş yapmış kullanıcıya aittir.
function notificationRequest(path = '', options = {}) {
  if (!isLoggedIn()) {
    throw new Error('Bildirimleri görmek için giriş yapmalısınız.');
  }

  return apiRequest(`/api/notifications${path}`, {
    ...options,
    networkError: 'Bildirim sunucusuna bağlanılamadı.',
    errorPrefix: 'Bildirim işlemi başarısız.'
  });
}

// 1. Bildirimleri sayfa sayfa getir (en yeni önce).
export async function getNotifications(cursor = null) {
  const data = await notificationRequest('', {
    query: { cursor: cursor || null }
  });

  if (!Array.isArray(data?.items)) {
    throw new TypeError('Bildirim verisi beklenen formatta değil.');
  }

  return data;
}

// 2. Okunmamış bildirim sayısı.
export async function getUnreadNotificationCount() {
  const data = await notificationRequest('/unread-count');

  return Math.max(0, Number(data?.count) || 0);
}

// 3. Tek bir bildirimi okundu işaretle.
export async function markNotificationRead(notificationId) {
  if (!notificationId) {
    throw new Error('Bildirim ID bulunamadı.');
  }

  await notificationRequest(
    `/${encodeURIComponent(notificationId)}/read`,
    { method: 'PUT' }
  );

  return true;
}

// 4. Tüm bildirimleri okundu işaretle.
export async function markAllNotificationsRead() {
  await notificationRequest('/read', { method: 'PUT' });

  return true;
}
