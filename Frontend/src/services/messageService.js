import { apiRequest } from './apiClient.js';
import { isLoggedIn } from './session.js';

// Mesaj API'sine ortak istek: giriş kontrolü ve mesaja özel hata metinleri.
function messageRequest(path = '', options = {}) {
  if (!isLoggedIn()) {
    throw new Error('Mesajlaşmak için giriş yapmalısınız.');
  }

  return apiRequest(`/api/messages${path}`, {
    ...options,
    networkError: 'Mesaj sunucusuna bağlanılamadı.',
    errorPrefix: 'Mesaj işlemi başarısız.'
  });
}

// 1. Sohbet listesini getir.
export async function getConversations() {
  const data = await messageRequest();

  if (!Array.isArray(data)) {
    throw new Error('Sohbet verisi beklenen formatta değil.');
  }

  return data;
}

// 2. Okunmamış mesaj sayısını getir.
export async function getUnreadMessageCount() {
  return messageRequest('/unread-count');
}

// 3. Kullanıcıyla olan mesaj geçmişini getir.
export async function getConversation(username, cursor = null) {
  if (!username || !username.trim()) {
    throw new Error('Kullanıcı adı belirtilmedi.');
  }

  const data = await messageRequest(
    `/${encodeURIComponent(username.trim())}`,
    { query: { cursor: cursor || null } }
  );

  if (!Array.isArray(data?.items)) {
    throw new Error('Mesaj verisi beklenen formatta değil.');
  }

  return data;
}

// 4. Mesaj gönder.
export async function sendMessage(username, content) {
  if (!username || !username.trim()) {
    throw new Error('Alıcı kullanıcı adı belirtilmedi.');
  }

  const cleanContent = String(content || '').trim();

  if (!cleanContent || [...cleanContent].length > 1000) {
    throw new Error('Mesaj 1-1000 karakter arasında olmalıdır.');
  }

  return messageRequest(`/${encodeURIComponent(username.trim())}`, {
    method: 'POST',
    body: { content: cleanContent }
  });
}
