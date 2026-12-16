import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRequest } from '../../src/services/apiClient.js';
import { loginUser } from '../../src/services/authService.js';
import { bindLoginForm, bindRegisterForm } from '../../src/controllers/authController.js';
import { renderLoginPage } from '../../src/pages/LoginPage.js';
import { renderRegisterPage } from '../../src/pages/RegisterPage.js';
import { lastRequest, login, mockFetch, mockNetworkError } from '../helpers.js';

describe('apiRequest', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.location.hash = '#home';
  });

  describe('token ekleme', () => {
    it('auth (varsayılan) açıkken token\'ı Authorization başlığına ekler', async () => {
      login('abc');
      const fetchMock = mockFetch(200, {});

      await apiRequest('/api/x');

      const { options } = lastRequest(fetchMock);
      expect(options.headers.Authorization).toBe('Bearer abc');
      expect(options.headers.Accept).toBe('application/json');
      expect(options.method).toBe('GET');
    });

    it('token yoksa Authorization başlığı eklemez', async () => {
      const fetchMock = mockFetch(200, {});

      await apiRequest('/api/x');

      expect(lastRequest(fetchMock).options.headers).not.toHaveProperty('Authorization');
    });

    it('auth: false iken token olsa bile eklemez', async () => {
      login('abc');
      const fetchMock = mockFetch(200, {});

      await apiRequest('/api/auth/login', { auth: false });

      expect(lastRequest(fetchMock).options.headers).not.toHaveProperty('Authorization');
    });
  });

  describe('adres ve query', () => {
    it('yolu API adresine ekler', async () => {
      const fetchMock = mockFetch(200, {});

      await apiRequest('/api/tweets/t1');

      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/tweets/t1');
    });

    it('query parametrelerini ekler, null/undefined olanları atlar ve kodlar', async () => {
      const fetchMock = mockFetch(200, {});

      await apiRequest('/api/feed/home', {
        query: { cursor: 'a b&c', page: 2, empty: null, missing: undefined }
      });

      expect(lastRequest(fetchMock).url)
        .toBe('http://api.test/api/feed/home?cursor=a+b%26c&page=2');
    });

    it('bütün query değerleri boşsa soru işareti eklemez', async () => {
      const fetchMock = mockFetch(200, {});

      await apiRequest('/api/feed/home', { query: { cursor: null } });

      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/feed/home');
    });

    it('API adresi tanımlı değilse istek atmadan hata verir', async () => {
      vi.stubEnv('VITE_API_BASE_URL', '');
      vi.resetModules();
      const fetchMock = mockFetch(200, {});
      const { apiRequest: requestWithoutApi } = await import('../../src/services/apiClient.js');

      await expect(requestWithoutApi('/api/x')).rejects.toThrow('Backend API adresi tanımlanmamış.');
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('gövde', () => {
    it('body\'yi JSON olarak gönderir', async () => {
      const fetchMock = mockFetch(201, { id: 't1' });

      await apiRequest('/api/tweets', { method: 'POST', body: { content: 'Merhaba' } });

      const { options } = lastRequest(fetchMock);
      expect(options.method).toBe('POST');
      expect(options.headers['Content-Type']).toBe('application/json');
      expect(JSON.parse(options.body)).toEqual({ content: 'Merhaba' });
    });

    it('formData\'yı olduğu gibi gönderir ve Content-Type eklemez', async () => {
      const fetchMock = mockFetch(200, {});
      const formData = new FormData();
      formData.append('file', 'x');

      await apiRequest('/api/users/me/avatar', { method: 'POST', formData });

      const { options } = lastRequest(fetchMock);
      expect(options.body).toBe(formData);
      expect(options.headers).not.toHaveProperty('Content-Type');
    });
  });

  describe('401 yönlendirmesi', () => {
    it('auth açıkken 401\'de oturumu kapatır ve girişe yönlendirir', async () => {
      login('expired');
      sessionStorage.setItem('authUser', '{"id":"1"}');
      mockFetch(401, undefined);

      await expect(apiRequest('/api/x')).rejects.toThrow('Oturumunuzun süresi doldu');
      expect(sessionStorage.getItem('authToken')).toBeNull();
      expect(sessionStorage.getItem('authUser')).toBeNull();
      expect(window.location.hash).toBe('#login');
    });

    it('auth: false iken 401\'de oturumu kapatmaz, backend mesajını gösterir', async () => {
      login('abc');
      mockFetch(401, { title: 'Unauthorized' });

      await expect(apiRequest('/api/auth/login', { auth: false })).rejects.toThrow('Unauthorized');
      expect(sessionStorage.getItem('authToken')).toBe('abc');
      expect(window.location.hash).toBe('#home');
    });
  });

  describe('ağ hatası', () => {
    it('varsayılan mesajı fırlatır', async () => {
      mockNetworkError();

      await expect(apiRequest('/api/x')).rejects.toThrow('Backend sunucusuna bağlanılamadı.');
    });

    it('servise özel mesaj verilebilir', async () => {
      mockNetworkError();

      await expect(apiRequest('/api/x', { networkError: 'Mesaj sunucusuna bağlanılamadı.' }))
        .rejects.toThrow('Mesaj sunucusuna bağlanılamadı.');
    });
  });

  describe('hata mesajı önceliği', () => {
    const body = {
      errors: { content: ['İçerik boş olamaz.'], bio: ['Bio çok uzun.'] },
      detail: 'Ayrıntı',
      title: 'Başlık',
      message: 'Mesaj'
    };

    it('önce doğrulama hatalarını birleştirir', async () => {
      mockFetch(400, body);

      await expect(apiRequest('/api/x')).rejects.toThrow('İçerik boş olamaz. Bio çok uzun.');
    });

    it('doğrulama hatası yoksa detail', async () => {
      mockFetch(400, { ...body, errors: undefined });

      await expect(apiRequest('/api/x')).rejects.toThrow('Ayrıntı');
    });

    it('detail yoksa title', async () => {
      mockFetch(400, { title: 'Başlık', message: 'Mesaj' });

      await expect(apiRequest('/api/x')).rejects.toThrow('Başlık');
    });

    it('title yoksa message', async () => {
      mockFetch(400, { message: 'Mesaj' });

      await expect(apiRequest('/api/x')).rejects.toThrow('Mesaj');
    });

    it('hiçbiri yoksa önek + HTTP kodu; hata nesnesinde status bulunur', async () => {
      mockFetch(500, undefined);

      const error = await apiRequest('/api/x', { errorPrefix: 'Gönderi silinemedi.' })
        .catch(caught => caught);

      expect(error.message).toBe('Gönderi silinemedi. HTTP 500');
      expect(error.status).toBe(500);
    });

    it('varsayılan önek "İşlem başarısız."', async () => {
      mockFetch(503, undefined);

      await expect(apiRequest('/api/x')).rejects.toThrow('İşlem başarısız. HTTP 503');
    });
  });

  describe('429 (çok fazla istek)', () => {
    const message = 'Çok fazla deneme yaptınız. Lütfen biraz bekleyip tekrar deneyin.';
    const problem = { status: 429, title: 'Too Many Requests' };

    it('sunucunun mesajı yerine Türkçe uyarıyı gösterir; hata nesnesinde status 429', async () => {
      mockFetch(429, problem);

      const error = await apiRequest('/api/x').catch(e => e);

      expect(error.message).toBe(message);
      expect(error.status).toBe(429);
    });

    it('Retry-After geldiyse kaç saniye sonra deneneceğini ekler', async () => {
      mockFetch(429, problem, { 'Retry-After': '42' });

      await expect(apiRequest('/api/x')).rejects.toThrow(`${message} (42 saniye sonra)`);
    });

    it('Retry-After sayı değilse (ör. tarih) süre eklemez', async () => {
      mockFetch(429, problem, { 'Retry-After': 'Wed, 16 Dec 2026 10:00:00 GMT' });

      const error = await apiRequest('/api/x').catch(e => e);
      expect(error.message).toBe(message);
    });

    it('girişte 429 oturum açmaz ve oturumu kapatmaz', async () => {
      login('eski-token');
      mockFetch(429, problem, { 'Retry-After': '30' });

      await expect(loginUser({ login: 'ali', password: 'yanlis' }))
        .rejects.toThrow(`${message} (30 saniye sonra)`);
      expect(sessionStorage.getItem('authToken')).toBe('eski-token');
      expect(window.location.hash).toBe('#home');
    });

    it('mesaj giriş ve kayıt formlarında diğer hataların göründüğü yerde görünür', async () => {
      mockFetch(429, problem, { 'Retry-After': '30' });

      document.body.innerHTML = renderLoginPage();
      bindLoginForm();
      document.querySelector('#login-identifier').value = 'ali';
      document.querySelector('#login-password').value = 'yanlis';
      document.querySelector('#login-form').dispatchEvent(new Event('submit', { cancelable: true }));
      await vi.waitFor(() => expect(document.querySelector('#login-message').textContent)
        .toBe(`${message} (30 saniye sonra)`));

      document.body.innerHTML = renderRegisterPage();
      bindRegisterForm();
      document.querySelector('#register-username').value = 'ali_test';
      document.querySelector('#register-display-name').value = 'Ali';
      document.querySelector('#register-email').value = 'ali@example.com';
      document.querySelector('#register-password').value = 'Test12345!';
      document.querySelector('#register-form').dispatchEvent(new Event('submit', { cancelable: true }));
      await vi.waitFor(() => expect(document.querySelector('#register-message').textContent)
        .toBe(`${message} (30 saniye sonra)`));
    });
  });

  describe('başarılı cevap', () => {
    it('JSON gövdeyi döndürür', async () => {
      mockFetch(200, { count: 3 });

      await expect(apiRequest('/api/x')).resolves.toEqual({ count: 3 });
    });

    it('204 cevabında gövdeyi okumadan null döner', async () => {
      const json = vi.fn();
      vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 204, json })));

      await expect(apiRequest('/api/x', { method: 'PUT' })).resolves.toBeNull();
      expect(json).not.toHaveBeenCalled();
    });

    it('boş/JSON olmayan gövdede null döner', async () => {
      mockFetch(200, undefined);

      await expect(apiRequest('/api/x')).resolves.toBeNull();
    });
  });
});
