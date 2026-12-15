import { beforeEach, describe, expect, it } from 'vitest';
import {
  createTweet, deleteTweet, getTweet, getTweetReplies, likeTweet, unlikeTweet
} from '../../src/services/tweetService.js';
import { lastRequest, login, mockFetch, mockNetworkError } from '../helpers.js';

describe('tweetService', () => {
  beforeEach(() => sessionStorage.clear());

  describe('createTweet', () => {
    it('giriş yapılmadıysa istek atmadan hata verir', async () => {
      const fetchMock = mockFetch(201, {});

      await expect(createTweet('Merhaba')).rejects.toThrow('giriş yapmalısınız');
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('içeriği kırpıp token ile POST eder', async () => {
      login('abc');
      const fetchMock = mockFetch(201, { id: 't1', content: 'Merhaba' });

      const tweet = await createTweet('  Merhaba  ');

      const { url, options } = lastRequest(fetchMock);
      expect(url).toBe('http://api.test/api/tweets');
      expect(options.method).toBe('POST');
      expect(options.headers.Authorization).toBe('Bearer abc');
      expect(JSON.parse(options.body)).toEqual({ content: 'Merhaba' });
      expect(tweet.id).toBe('t1');
    });

    it('yanıt tweetinde parentId gönderir', async () => {
      login();
      const fetchMock = mockFetch(201, { id: 't2' });

      await createTweet('Yanıt', 'parent-1');

      expect(JSON.parse(lastRequest(fetchMock).options.body)).toEqual({ content: 'Yanıt', parentId: 'parent-1' });
    });

    it('backend doğrulama hatasını kullanıcıya gösterir', async () => {
      login();
      mockFetch(400, { errors: { content: ['Tweet içeriği 1-280 karakter olmalıdır.'] } });

      await expect(createTweet('x'.repeat(281))).rejects.toThrow('Tweet içeriği 1-280 karakter olmalıdır.');
    });

    it('sunucuya ulaşılamazsa anlaşılır hata verir', async () => {
      login();
      mockNetworkError();

      await expect(createTweet('Merhaba')).rejects.toThrow('Sunucuya bağlanılamadı.');
    });
  });

  describe('likeTweet / unlikeTweet', () => {
    it('beğenide PUT, beğeniyi geri almada DELETE kullanır', async () => {
      login();
      const fetchMock = mockFetch(204, undefined);

      await likeTweet('t1');
      const like = lastRequest(fetchMock);
      await unlikeTweet('t1');
      const unlike = lastRequest(fetchMock);

      expect(like.url).toBe('http://api.test/api/tweets/t1/like');
      expect(like.options.method).toBe('PUT');
      expect(unlike.options.method).toBe('DELETE');
    });

    it('204 (boş gövde) cevabını başarılı sayar', async () => {
      login();
      mockFetch(204, undefined);

      await expect(likeTweet('t1')).resolves.toBe(true);
    });

    it('tweet id\'sini URL için güvenli hale getirir', async () => {
      login();
      const fetchMock = mockFetch(204, undefined);

      await likeTweet('a/b?c');

      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/tweets/a%2Fb%3Fc/like');
    });

    it('giriş yapılmadıysa veya id yoksa istek atmaz', async () => {
      const fetchMock = mockFetch(204, undefined);

      await expect(likeTweet('t1')).rejects.toThrow('giriş yapmalısınız');
      login();
      await expect(likeTweet('')).rejects.toThrow("Gönderi ID'si bulunamadı.");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('404 cevabında hata verir', async () => {
      login();
      mockFetch(404, { title: 'Not Found' });

      await expect(likeTweet('olmayan')).rejects.toThrow('Not Found');
    });
  });

  describe('getTweetReplies', () => {
    it('cursor varsa sorgu parametresi olarak ekler', async () => {
      const fetchMock = mockFetch(200, { items: [], nextCursor: null });

      await getTweetReplies('t1', 'abc_123');

      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/tweets/t1/replies?cursor=abc_123');
    });

    it('giriş yapılmadan da çalışır, giriş yapılmışsa token gönderir', async () => {
      const fetchMock = mockFetch(200, { items: [], nextCursor: null });

      await getTweetReplies('t1');
      expect(lastRequest(fetchMock).options.headers.Authorization).toBeUndefined();

      login('abc');
      await getTweetReplies('t1');
      expect(lastRequest(fetchMock).options.headers.Authorization).toBe('Bearer abc');
    });

    it('cevapta items dizisi yoksa hata verir', async () => {
      mockFetch(200, { data: [] });

      await expect(getTweetReplies('t1')).rejects.toThrow('API yanıt formatı beklenen yapıda değil.');
    });
  });

  describe('deleteTweet', () => {
    it('DELETE isteği atar ve başarıda true döner', async () => {
      login();
      const fetchMock = mockFetch(204, undefined);

      await expect(deleteTweet('t1')).resolves.toBe(true);
      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/tweets/t1');
      expect(lastRequest(fetchMock).options.method).toBe('DELETE');
    });

    it('başkasının tweetinde (403) hata verir', async () => {
      login();
      mockFetch(403, undefined);

      await expect(deleteTweet('t1')).rejects.toThrow('Gönderi silinemedi. HTTP 403');
    });
  });

  describe('getTweet', () => {
    it('giriş yapılmadıysa istek atmadan hata verir', async () => {
      const fetchMock = mockFetch(200, {});

      await expect(getTweet('t1')).rejects.toThrow('giriş yapmalısınız');
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('tweet id\'si yoksa istek atmaz', async () => {
      login();
      const fetchMock = mockFetch(200, {});

      await expect(getTweet('')).rejects.toThrow("Gönderi ID'si bulunamadı.");
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('token ile GET eder ve gönderiyi döndürür', async () => {
      login('abc');
      const fetchMock = mockFetch(200, { id: 't1', content: 'Merhaba', isDeleted: false });

      const tweet = await getTweet('t1');

      const { url, options } = lastRequest(fetchMock);
      expect(url).toBe('http://api.test/api/tweets/t1');
      expect(options.method).toBe('GET');
      expect(options.headers.Authorization).toBe('Bearer abc');
      expect(tweet).toEqual({ id: 't1', content: 'Merhaba', isDeleted: false });
    });

    it('tweet id\'sini URL için güvenli hale getirir', async () => {
      login();
      const fetchMock = mockFetch(200, { id: 'a/b' });

      await getTweet('a/b');

      expect(lastRequest(fetchMock).url).toBe('http://api.test/api/tweets/a%2Fb');
    });

    it('gönderi bulunamazsa (404) null döner', async () => {
      login();
      mockFetch(404, undefined);

      await expect(getTweet('t1')).resolves.toBeNull();
    });

    it('401 cevabında oturumu kapatır', async () => {
      login('expired');
      mockFetch(401, undefined);

      await expect(getTweet('t1')).rejects.toThrow('Oturumunuzun süresi doldu');
      expect(sessionStorage.getItem('authToken')).toBeNull();
      expect(window.location.hash).toBe('#login');
    });

    it('diğer hatalarda backend mesajını gösterir', async () => {
      login();
      mockFetch(500, { title: 'Sunucu hatası' });

      await expect(getTweet('t1')).rejects.toThrow('Sunucu hatası');
    });

    it('sunucuya ulaşılamazsa anlaşılır hata verir', async () => {
      login();
      mockNetworkError();

      await expect(getTweet('t1')).rejects.toThrow('Sunucuya bağlanılamadı.');
    });
  });
});
