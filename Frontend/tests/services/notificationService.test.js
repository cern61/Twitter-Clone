import { beforeEach, describe, expect, it } from 'vitest';
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead
} from '../../src/services/notificationService.js';
import { lastRequest, login, mockFetch, mockNetworkError } from '../helpers.js';

describe('notificationService', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.location.hash = '#notifications';
  });

  it('giriş yapılmamışsa istek göndermez', async () => {
    const fetchMock = mockFetch(200, { items: [], nextCursor: null });

    await expect(getNotifications()).rejects.toThrow('Bildirimleri görmek için giriş yapmalısınız.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  describe('getNotifications', () => {
    it('token ile /api/notifications adresine GET eder', async () => {
      login('abc');
      const fetchMock = mockFetch(200, { items: [], nextCursor: null });

      await getNotifications();

      const { url, options } = lastRequest(fetchMock);
      expect(url).toBe('http://api.test/api/notifications');
      expect(options.method).toBe('GET');
      expect(options.headers.Authorization).toBe('Bearer abc');
    });

    it('cursor ile sonraki sayfayı ister', async () => {
      login();
      const fetchMock = mockFetch(200, { items: [], nextCursor: null });

      await getNotifications('c1');

      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/notifications?cursor=c1');
    });

    it('cevapta items dizisi yoksa hata verir', async () => {
      login();
      mockFetch(200, { foo: 1 });

      await expect(getNotifications()).rejects.toThrow('Bildirim verisi beklenen formatta değil.');
    });

    it('bozuk cursor (400) cevabında backend mesajını gösterir', async () => {
      login();
      mockFetch(400, { title: 'One or more validation errors occurred.' });

      await expect(getNotifications('bozuk')).rejects.toThrow('One or more validation errors occurred.');
    });

    it('sunucuya ulaşılamazsa Türkçe hata verir', async () => {
      login();
      mockNetworkError();

      await expect(getNotifications()).rejects.toThrow('Bildirim sunucusuna bağlanılamadı.');
    });

    it('401 cevabında oturumu kapatır', async () => {
      login('expired');
      mockFetch(401, undefined);

      await expect(getNotifications()).rejects.toThrow('Oturumunuzun süresi doldu');
      expect(sessionStorage.getItem('authToken')).toBeNull();
      expect(window.location.hash).toBe('#login');
    });
  });

  it('getUnreadNotificationCount sayıyı döndürür', async () => {
    login();
    const fetchMock = mockFetch(200, { count: 7 });

    await expect(getUnreadNotificationCount()).resolves.toBe(7);
    expect(lastRequest(fetchMock).url).toBe('http://api.test/api/notifications/unread-count');
  });

  it('markNotificationRead tek bildirim için PUT eder (204 gövdesiz)', async () => {
    login();
    const fetchMock = mockFetch(204, undefined);

    await expect(markNotificationRead('n-1')).resolves.toBe(true);

    const { url, options } = lastRequest(fetchMock);
    expect(url).toBe('http://api.test/api/notifications/n-1/read');
    expect(options.method).toBe('PUT');
  });

  it('markNotificationRead ID olmadan istek göndermez', async () => {
    login();
    const fetchMock = mockFetch(204, undefined);

    await expect(markNotificationRead('')).rejects.toThrow('Bildirim ID bulunamadı.');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('markAllNotificationsRead /read adresine PUT eder', async () => {
    login();
    const fetchMock = mockFetch(204, undefined);

    await markAllNotificationsRead();

    const { url, options } = lastRequest(fetchMock);
    expect(url).toBe('http://api.test/api/notifications/read');
    expect(options.method).toBe('PUT');
  });
});
