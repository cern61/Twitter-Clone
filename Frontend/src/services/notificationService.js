import { handleUnauthorized } from './session.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

// Bildirim API adresini oluşturur.
function getNotificationUrl(path = '') {
  if (!API_BASE_URL) {
    throw new Error('Backend API adresi tanımlanmamış.');
  }

  return new URL(`/api/notifications${path}`, API_BASE_URL);
}

// Bildirimler yalnızca giriş yapmış kullanıcıya aittir.
function getAuthHeaders() {
  const token = sessionStorage.getItem('authToken');

  if (!token) {
    throw new Error('Bildirimleri görmek için giriş yapmalısınız.');
  }

  return {
    Accept: 'application/json',
    Authorization: `Bearer ${token}`
  };
}

// Ortak istek: ağ hatası, 401 ve backend hata mesajlarını tek yerde ele alır.
async function sendNotificationRequest(url, method = 'GET') {
  const headers = getAuthHeaders();

  let response;

  try {
    response = await fetch(url, { method, headers });
  } catch {
    throw new Error('Bildirim sunucusuna bağlanılamadı.');
  }

  handleUnauthorized(response);

  // 204 No Content cevabında gövde yoktur.
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ||
      data?.title ||
      data?.message ||
      `Bildirim işlemi başarısız. HTTP ${response.status}`
    );
  }

  return data;
}

// 1. Bildirimleri sayfa sayfa getir (en yeni önce).
export async function getNotifications(cursor = null) {
  const url = getNotificationUrl();

  if (cursor) {
    url.searchParams.set('cursor', cursor);
  }

  const data = await sendNotificationRequest(url);

  if (!Array.isArray(data?.items)) {
    throw new Error('Bildirim verisi beklenen formatta değil.');
  }

  return data;
}

// 2. Okunmamış bildirim sayısı.
export async function getUnreadNotificationCount() {
  const data = await sendNotificationRequest(
    getNotificationUrl('/unread-count')
  );

  return Math.max(0, Number(data?.count) || 0);
}

// 3. Tek bir bildirimi okundu işaretle.
export async function markNotificationRead(notificationId) {
  if (!notificationId) {
    throw new Error('Bildirim ID bulunamadı.');
  }

  await sendNotificationRequest(
    getNotificationUrl(`/${encodeURIComponent(notificationId)}/read`),
    'PUT'
  );

  return true;
}

// 4. Tüm bildirimleri okundu işaretle.
export async function markAllNotificationsRead() {
  await sendNotificationRequest(getNotificationUrl('/read'), 'PUT');

  return true;
}
