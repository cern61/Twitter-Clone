import { apiRequest } from './apiClient.js';

const tweetPath = (tweetId, suffix = '') =>
  `/api/tweets/${encodeURIComponent(tweetId)}${suffix}`;

export async function createTweet(content, parentId = null) {
  if (!sessionStorage.getItem('authToken')) {
    throw new Error('Gönderi paylaşmak için giriş yapmalısınız.');
  }

  const payload = { content: content.trim() };

  if (parentId) {
    payload.parentId = parentId;
  }

  return apiRequest('/api/tweets', {
    method: 'POST',
    body: payload,
    networkError: 'Sunucuya bağlanılamadı.',
    errorPrefix: 'Gönderi oluşturulamadı.'
  });
}


async function sendTweetAction(tweetId, method) {
  if (!sessionStorage.getItem('authToken')) {
    throw new Error('Bu işlem için giriş yapmalısınız.');
  }

  if (!tweetId) {
    throw new Error("Gönderi ID'si bulunamadı.");
  }

  await apiRequest(tweetPath(tweetId, '/like'), {
    method,
    networkError: 'Sunucuya bağlanılamadı.',
    errorPrefix: 'Beğeni işlemi başarısız.'
  });

  return true;
}

export function likeTweet(tweetId) {
  return sendTweetAction(tweetId, 'PUT');
}

export function unlikeTweet(tweetId) {
  return sendTweetAction(tweetId, 'DELETE');
}


export async function getTweetReplies(tweetId, cursor = null) {
  if (!tweetId) {
    throw new Error("Gönderi ID'si bulunamadı.");
  }

  const data = await apiRequest(tweetPath(tweetId, '/replies'), {
    query: { cursor: cursor || null },
    networkError: 'Yanıtlar alınırken sunucuya bağlanılamadı.',
    errorPrefix: 'Yanıtlar alınamadı.'
  });

  if (!Array.isArray(data?.items)) {
    throw new Error('API yanıt formatı beklenen yapıda değil.');
  }

  return data;
}


export async function deleteTweet(tweetId) {
  if (!sessionStorage.getItem('authToken')) {
    throw new Error('Gönderi silmek için giriş yapmalısınız.');
  }

  if (!tweetId) {
    throw new Error("Gönderi ID'si bulunamadı.");
  }

  await apiRequest(tweetPath(tweetId), {
    method: 'DELETE',
    networkError: 'Sunucuya bağlanılamadı.',
    errorPrefix: 'Gönderi silinemedi.'
  });

  return true;
}


// Tek bir gönderiyi getirir. Gönderi yoksa (404) null döner.
export async function getTweet(tweetId) {
  if (!sessionStorage.getItem('authToken')) {
    throw new Error('Gönderiyi görmek için giriş yapmalısınız.');
  }

  if (!tweetId) {
    throw new Error("Gönderi ID'si bulunamadı.");
  }

  let data;

  try {
    data = await apiRequest(tweetPath(tweetId), {
      networkError: 'Sunucuya bağlanılamadı.',
      errorPrefix: 'Gönderi alınamadı.'
    });
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }

  if (!data || typeof data !== 'object') {
    throw new Error('API yanıt formatı beklenen yapıda değil.');
  }

  return data;
}
