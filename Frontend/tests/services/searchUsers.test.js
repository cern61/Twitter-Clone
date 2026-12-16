import { beforeEach, describe, expect, it } from 'vitest';
import { searchUsers } from '../../src/services/profileService.js';
import { lastRequest, mockFetch, mockNetworkError } from '../helpers.js';

describe('searchUsers', () => {
  beforeEach(() => sessionStorage.clear());

  it.each(['', '   ', '@', null, undefined])('boş aramada (%s) istek atmaz', async (query) => {
    const fetchMock = mockFetch(200, []);

    await expect(searchUsers(query)).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('metni kırpar, baştaki @ işaretini atar ve q parametresiyle gönderir', async () => {
    const fetchMock = mockFetch(200, [{ username: 'ali_test' }]);

    const users = await searchUsers('  @ali test ');

    expect(users).toEqual([{ username: 'ali_test' }]);
    expect(lastRequest(fetchMock).url).toBe('http://api.test/api/users/search?q=ali+test');
  });

  it('giriş yapmadan da arama yapar', async () => {
    const fetchMock = mockFetch(200, []);

    await searchUsers('ali');

    expect(lastRequest(fetchMock).options.headers.Authorization).toBeUndefined();
  });

  it('backend doğrulama hatasını iletir', async () => {
    mockFetch(400, { errors: { q: ['Arama metni en fazla 50 karakter olabilir.'] } });

    await expect(searchUsers('a'.repeat(60))).rejects.toThrow('en fazla 50 karakter');
  });

  it('beklenmeyen yanıt formatında hata verir', async () => {
    mockFetch(200, { items: [] });

    await expect(searchUsers('ali')).rejects.toThrow('beklenen formatta değil');
  });

  it('ağ hatasında anlaşılır mesaj verir', async () => {
    mockNetworkError();

    await expect(searchUsers('ali')).rejects.toThrow('Kullanıcı aramasına ulaşılamadı.');
  });
});
