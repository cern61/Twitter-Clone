import { vi } from 'vitest';

// fetch'i taklit eder: verilen durum kodu ve gövdeyle cevap döner, çağrıları kaydeder.
// headers: cevap başlıkları (ör. { 'Retry-After': '30' }).
export function mockFetch(status, body, headers = {}) {
  const fetchMock = vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(headers),
    json: async () => {
      if (body === undefined) {
        throw new SyntaxError('Boş gövde');
      }
      return body;
    }
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// Ağ hatası (sunucuya hiç ulaşılamaması) taklidi.
export function mockNetworkError() {
  const fetchMock = vi.fn(async () => {
    throw new TypeError('Failed to fetch');
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

// Son fetch çağrısının adresini ve ayarlarını döndürür.
export function lastRequest(fetchMock) {
  const [url, options] = fetchMock.mock.calls.at(-1);
  return { url: String(url), options: options ?? {} };
}

export function login(token = 'test-token') {
  sessionStorage.setItem('authToken', token);
}

// Bir render fonksiyonunun döndürdüğü HTML'i gerçek bir DOM'a yerleştirir;
// böylece testler sayfanın tarayıcıda nasıl görüneceğine bakabilir.
export function renderToDom(html) {
  const container = document.createElement('div');
  container.innerHTML = html;
  return container;
}

// Kod çalıştırmaya çalışan kötü niyetli içerikler (XSS denemeleri)
export const XSS_PAYLOADS = [
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
  '"><svg onload=alert(1)>'
];
