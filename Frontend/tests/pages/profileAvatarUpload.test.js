import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

let loadProfile;

const profile = { id: '1', username: 'ben', displayName: 'Ben', avatarUrl: null };

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  ({ loadProfile } = await import('../../src/controllers/profileController.js'));
});

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

// Adrese göre cevap veren fetch taklidi; avatar isteğinin cevabı dışarıdan verilir.
function mockProfileApi(avatarResponse) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const path = new URL(String(url)).pathname;

    if (path === '/api/users/me/avatar') return avatarResponse();
    if (path === '/api/users/ben/tweets') return jsonResponse(200, { items: [], nextCursor: null });
    if (path === '/api/users/me' && options.method === 'PUT') return jsonResponse(200, profile);
    if (path === '/api/users/ben') return jsonResponse(200, profile);

    return jsonResponse(404, null);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function avatarCalls(fetchMock) {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/users/me/avatar'));
}

function selectFile(file) {
  const input = document.querySelector('#edit-avatar-file');
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  input.dispatchEvent(new Event('change'));
}

function submitForm() {
  document.querySelector('#profile-edit-form')
    .dispatchEvent(new Event('submit', { cancelable: true }));
}

const editMessage = () => document.querySelector('#profile-edit-message').textContent;
const avatarMessage = () => document.querySelector('#avatar-upload-message')?.textContent ?? '';

describe('profil fotoğrafı yükleme mesajları', () => {
  beforeEach(async () => {
    sessionStorage.clear();
    login('abc');
    sessionStorage.setItem('authUser', JSON.stringify(profile));
    window.location.hash = '#profile/ben';
  });

  it('desteklenmeyen dosyada hata görünür, yükleniyor yazısı çıkmaz', async () => {
    const fetchMock = mockProfileApi(() => jsonResponse(200, profile));
    await loadProfile('ben');

    selectFile(new File(['metin'], 'not.txt', { type: 'text/plain' }));
    submitForm();

    await vi.waitFor(() => expect(editMessage()).toContain('Yalnızca JPEG, PNG ve WebP'));
    expect(avatarMessage()).not.toContain('Fotoğraf yükleniyor...');
    expect(avatarCalls(fetchMock)).toHaveLength(0);
  });

  it('yükleme sunucuda başarısız olursa yazı kalkar ve hata gösterilir', async () => {
    mockProfileApi(() => jsonResponse(500, { title: 'Sunucu hatası' }));
    await loadProfile('ben');

    selectFile(new File(['png'], 'foto.png', { type: 'image/png' }));
    submitForm();

    await vi.waitFor(() => expect(editMessage()).toContain('Sunucu hatası'));
    expect(avatarMessage()).not.toContain('Fotoğraf yükleniyor...');
  });

  it('yükleme ağ hatasıyla başarısız olursa yazı kalkar ve hata gösterilir', async () => {
    mockProfileApi(() => {
      throw new TypeError('Failed to fetch');
    });
    await loadProfile('ben');

    selectFile(new File(['png'], 'foto.png', { type: 'image/png' }));
    submitForm();

    await vi.waitFor(() =>
      expect(editMessage()).toContain('Fotoğraf yüklenirken sunucuya bağlanılamadı.'));
    expect(avatarMessage()).not.toContain('Fotoğraf yükleniyor...');
  });

  it('hatalı dosyadan sonra geçerli dosya seçilince eski hata temizlenir ve yükleme başarılı olur', async () => {
    const fetchMock = mockProfileApi(() => jsonResponse(200, profile));
    await loadProfile('ben');

    selectFile(new File(['metin'], 'not.txt', { type: 'text/plain' }));
    submitForm();
    await vi.waitFor(() => expect(editMessage()).toContain('Yalnızca JPEG, PNG ve WebP'));

    selectFile(new File(['png'], 'foto.png', { type: 'image/png' }));
    expect(editMessage()).toBe('');

    submitForm();

    await vi.waitFor(() => expect(avatarCalls(fetchMock)).toHaveLength(1));
    // Kayıttan sonra profil yeniden yüklenir; gönderiler ikinci kez istenene kadar beklenir.
    await vi.waitFor(() => expect(fetchMock.mock.calls
      .filter(([url]) => String(url).includes('/api/users/ben/tweets'))).toHaveLength(2));
    expect(document.querySelector('#app').textContent).not.toContain('Fotoğraf yükleniyor...');
    expect(document.querySelector('#app').textContent).not.toContain('Yalnızca JPEG, PNG ve WebP');
  });
});
