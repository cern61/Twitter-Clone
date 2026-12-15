import { beforeEach, describe, expect, it } from 'vitest';
import { getUserSuggestions, updateMyProfile } from '../../src/services/profileService.js';
import { login, mockNetworkError } from '../helpers.js';

describe('profileService ağ hataları', () => {
  beforeEach(() => {
    sessionStorage.clear();
    login('abc');
  });

  it('updateMyProfile sunucuya ulaşılamazsa Türkçe hata verir', async () => {
    mockNetworkError();

    await expect(updateMyProfile({ displayName: 'Ali' }))
      .rejects.toThrow('Profil güncellenirken sunucuya bağlanılamadı.');
  });

  it('getUserSuggestions sunucuya ulaşılamazsa Türkçe hata verir', async () => {
    mockNetworkError();

    await expect(getUserSuggestions())
      .rejects.toThrow('Önerilen kullanıcılara ulaşılamadı.');
  });
});
