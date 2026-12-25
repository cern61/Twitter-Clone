import { apiRequest } from './apiClient.js';
import { isLoggedIn } from './session.js';

export async function getPublicFeed(cursor = null) {
  const data = await apiRequest('/api/feed/public', {
    query: { cursor: cursor || null },
    errorPrefix: 'API isteği başarısız.'
  });

  if (!Array.isArray(data?.items)) {
    throw new TypeError('Backend yanıt formatı beklenen yapıda değil.');
  }

  return data;
}

export async function getHomeFeed(cursor = null) {
  if (!isLoggedIn()) {
    throw new Error('Kişiselleştirilmiş akış için giriş yapmalısınız.');
  }

  const data = await apiRequest('/api/feed/home', {
    query: { cursor: cursor || null },
    networkError: 'Kişiselleştirilmiş akışa ulaşılamadı.',
    errorPrefix: 'API hatası.'
  });

  if (!Array.isArray(data?.items)) {
    throw new TypeError('Akış verisi beklenen formatta değil.');
  }

  return data;
}
