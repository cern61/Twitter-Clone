import { getToken, handleUnauthorized } from './session.js';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const TOO_MANY_REQUESTS_MESSAGE =
  'Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.';

// 429 (istek sınırı aşıldı) mesajı; sunucu Retry-After gönderdiyse süre eklenir.
function getTooManyRequestsMessage(response) {
  const seconds = Number.parseInt(response.headers?.get?.('Retry-After') ?? '', 10);

  return seconds > 0
    ? `${TOO_MANY_REQUESTS_MESSAGE} (${seconds} saniye sonra)`
    : TOO_MANY_REQUESTS_MESSAGE;
}

// Backend hata cevabından kullanıcıya gösterilecek mesajı çıkarır.
// Öncelik: doğrulama hataları > detail > title > message > HTTP kodu.
function getErrorMessage(data, status, errorPrefix) {
  const validationErrors = data?.errors && typeof data.errors === 'object'
    ? Object.values(data.errors).flat().join(' ')
    : '';

  return (
    validationErrors ||
    data?.detail ||
    data?.title ||
    data?.message ||
    `${errorPrefix} HTTP ${status}`
  );
}

// Tüm API istekleri için ortak fonksiyon.
// - path: '/api/...' biçiminde yol
// - query: URL parametreleri (null/undefined olanlar atlanır)
// - auth: true ise token eklenir ve 401'de oturum kapatılır
// - body: JSON olarak gönderilir; formData: olduğu gibi gönderilir
// - networkError / errorPrefix: servise özel hata metinleri
// 204 veya boş cevapta null döner. Hata nesnesinde HTTP kodu (status) bulunur.
export async function apiRequest(path, {
  method = 'GET',
  body,
  query,
  auth = true,
  formData,
  networkError = 'Backend sunucusuna bağlanılamadı.',
  errorPrefix = 'İşlem başarısız.'
} = {}) {
  if (!API_BASE_URL) {
    throw new Error('Backend API adresi tanımlanmamış.');
  }

  let url = `${API_BASE_URL.replace(/\/$/, '')}${path}`;

  if (query) {
    const params = new URLSearchParams();

    Object.entries(query).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        params.set(key, String(value));
      }
    });

    const queryString = params.toString();

    if (queryString) {
      url += `?${queryString}`;
    }
  }

  const headers = { Accept: 'application/json' };

  if (auth) {
    const token = getToken();

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const options = { method, headers };

  if (formData) {
    // Content-Type (multipart sınırıyla birlikte) tarayıcı tarafından eklenir.
    options.body = formData;
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;

  try {
    response = await fetch(url, options);
  } catch {
    throw new Error(networkError);
  }

  if (auth) {
    handleUnauthorized(response);
  }

  // 204 No Content veya JSON olmayan gövde: null.
  const data = response.status === 204
    ? null
    : await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(response.status === 429
      ? getTooManyRequestsMessage(response)
      : getErrorMessage(data, response.status, errorPrefix));
    // Servisler duruma göre karar verebilsin (ör. 404 → null).
    error.status = response.status;
    throw error;
  }

  return data;
}
