import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { login, mockFetch, mockNetworkError } from '../helpers.js';

let loadProfile;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  ({ loadProfile } = await import('../../src/controllers/profileController.js'));
});

describe('profil yükleme hataları', () => {
  beforeEach(() => {
    sessionStorage.clear();
    login('abc');
    window.location.hash = '#profile/yok_boyle_biri';
  });

  it('404 olursa menü yerinde kalır ve "Bu kullanıcı bulunamadı." yazar', async () => {
    mockFetch(404, { title: 'Not Found' });

    await loadProfile('yok_boyle_biri');

    const app = document.querySelector('#app');
    expect(app.querySelector('.sidebar')).not.toBeNull();
    expect(app.querySelector('a[href="#home"]')).not.toBeNull();
    expect(app.querySelector('.profile-page').textContent)
      .toContain('Bu kullanıcı bulunamadı.');
  });

  // Bu adlar backend'de arama/öneri uçlarına denk gelir ve 200 ile liste döner.
  it.each(['search', 'Search', 'SEARCH', 'suggestions', 'Suggestions', 'SUGGESTIONS'])(
    '#profile/%s istek göndermeden "Bu kullanıcı bulunamadı." yazar, menü yerinde kalır',
    async (username) => {
      const fetchMock = mockFetch(200, []);
      window.location.hash = `#profile/${username}`;

      await loadProfile(username);

      const app = document.querySelector('#app');
      expect(app.querySelector('.sidebar')).not.toBeNull();
      expect(app.querySelector('a[href="#home"]')).not.toBeNull();
      expect(app.querySelector('.profile-page').textContent.trim())
        .toBe('Bu kullanıcı bulunamadı.');
      expect(fetchMock).not.toHaveBeenCalled();
    }
  );

  it('sunucu hatasında genel mesaj gösterilir', async () => {
    mockFetch(500, { title: 'Server Error' });

    await loadProfile('yok_boyle_biri');

    const app = document.querySelector('#app');
    expect(app.querySelector('a[href="#home"]')).not.toBeNull();
    expect(app.querySelector('.profile-page').textContent)
      .toContain('Profil yüklenemedi. Lütfen daha sonra tekrar deneyin.');
  });

  it('ağ hatasında genel mesaj gösterilir', async () => {
    mockNetworkError();

    await loadProfile('yok_boyle_biri');

    const app = document.querySelector('#app');
    expect(app.querySelector('a[href="#home"]')).not.toBeNull();
    expect(app.querySelector('.profile-page').textContent)
      .toContain('Profil yüklenemedi. Lütfen daha sonra tekrar deneyin.');
  });
});
