import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// Profil sayfasındaki etkileşimler: takip, mesaj yaz, takipçi listeleri,
// düzenleme formu ve gönderilerin sayfa sayfa yüklenmesi.

let loadProfile;
let store;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  ({ loadProfile } = await import('../../src/controllers/profileController.js'));
});

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => {
      if (body === undefined) throw new SyntaxError('Boş gövde');
      return body;
    }
  };
}

const tweet = (id, content, author) => ({
  id,
  parentId: null,
  isDeleted: false,
  content,
  createdAt: '2026-12-16T10:00:00Z',
  author,
  likeCount: 0,
  replyCount: 0
});

function mockProfileApi() {
  const ali = { username: 'ali', displayName: 'Ali' };

  store = {
    users: {
      ben: {
        id: 'u-ben', username: 'ben', displayName: 'Ben', bio: null, location: null,
        website: null, avatarUrl: null, tweetCount: 0, followerCount: 3, followingCount: 1
      },
      ali: {
        id: 'u-ali', username: 'ali', displayName: 'Ali', bio: 'Merhaba', location: 'İzmir',
        website: null, avatarUrl: null, tweetCount: 3, followerCount: 5, followingCount: 2,
        isFollowing: false
      }
    },
    followers: { ali: [{ username: 'veli', displayName: 'Veli' }, { username: '@ayse', displayName: '' }] },
    following: { ali: [] },
    tweetPages: {
      ali: {
        '': { items: [tweet('t1', 'Birinci gönderi', ali), tweet('t2', 'İkinci gönderi', ali)], nextCursor: 'c1' },
        c1: { items: [tweet('t3', 'Üçüncü gönderi', ali)], nextCursor: null }
      },
      ben: { '': { items: [], nextCursor: null } }
    }
  };

  const fetchMock = vi.fn(async (url, options = {}) => {
    const { pathname: path, searchParams } = new URL(String(url));
    const method = options.method || 'GET';

    if (path.endsWith('/unread-count')) return jsonResponse(200, { count: 0 });

    if (path === '/api/users/me' && method === 'PUT') {
      const body = JSON.parse(options.body);
      store.users.ben = { ...store.users.ben, ...body };
      return jsonResponse(200, store.users.ben);
    }

    const match = path.match(/^\/api\/users\/([^/]+)(?:\/([a-z]+))?$/);

    if (match) {
      const [, username, action] = match;

      if (!action) {
        const user = store.users[username];
        return user ? jsonResponse(200, user) : jsonResponse(404, { title: 'Not Found' });
      }
      if (action === 'follow') return jsonResponse(204, undefined);
      if (action === 'followers') return jsonResponse(200, store.followers[username] ?? []);
      if (action === 'following') return jsonResponse(200, store.following[username] ?? []);
      if (action === 'tweets') {
        const page = store.tweetPages[username]?.[searchParams.get('cursor') ?? ''];
        return jsonResponse(200, page ?? { items: [], nextCursor: null });
      }
    }

    return jsonResponse(404, null);
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function callsTo(fetchMock, path, method = 'GET') {
  return fetchMock.mock.calls.filter(([url, options = {}]) =>
    new URL(String(url)).pathname === path && (options.method || 'GET') === method);
}

const $ = (selector) => document.querySelector(selector);
const postTexts = () => [...document.querySelectorAll('.profile-posts .tweet-content')]
  .map(element => element.textContent);

async function openProfile(username) {
  window.location.hash = `#profile/${username}`;
  await loadProfile(username);
}

describe('profil sayfası etkileşimleri', () => {
  let fetchMock;

  beforeEach(() => {
    sessionStorage.clear();
    login('abc');
    sessionStorage.setItem('authUser', JSON.stringify({ id: 'u-ben', username: 'ben', displayName: 'Ben' }));
    fetchMock = mockProfileApi();
    Element.prototype.scrollIntoView ??= () => {};
  });

  describe('takip butonu', () => {
    it('takip et: followUser çağrılır, buton "Takibi Bırak" olur, takipçi sayısı artar', async () => {
      await openProfile('ali');

      const button = $('#follow-user-button');
      expect(button.textContent.trim()).toBe('Takip Et');
      expect($('#profile-follower-count').textContent).toBe('5');

      button.click();
      expect(button.disabled).toBe(true);
      expect(button.textContent).toBe('İşlem yapılıyor...');

      await vi.waitFor(() => expect(button.disabled).toBe(false));

      expect(callsTo(fetchMock, '/api/users/ali/follow', 'POST')).toHaveLength(1);
      expect(button.textContent).toBe('Takibi Bırak');
      expect(button.dataset.following).toBe('true');
      expect(button.classList.contains('btn-outline')).toBe(true);
      expect(button.classList.contains('btn-light')).toBe(false);
      expect($('#profile-follower-count').textContent).toBe('6');
    });

    it('takibi bırak: unfollowUser çağrılır, buton "Takip Et" olur, takipçi sayısı azalır', async () => {
      store.users.ali.isFollowing = true;
      await openProfile('ali');

      const button = $('#follow-user-button');
      expect(button.textContent.trim()).toBe('Takibi Bırak');

      button.click();
      await vi.waitFor(() => expect(button.disabled).toBe(false));

      expect(callsTo(fetchMock, '/api/users/ali/follow', 'DELETE')).toHaveLength(1);
      expect(callsTo(fetchMock, '/api/users/ali/follow', 'POST')).toHaveLength(0);
      expect(button.textContent).toBe('Takip Et');
      expect(button.dataset.following).toBe('false');
      expect(button.classList.contains('btn-light')).toBe(true);
      expect($('#profile-follower-count').textContent).toBe('4');
    });
  });

  it('mesaj yaz butonu bu kullanıcıyla mesajlar sayfasını açar', async () => {
    await openProfile('ali');

    $('#message-user-button').click();

    expect(sessionStorage.getItem('openConversationUsername')).toBe('ali');
    expect(window.location.hash).toBe('#messages');
  });

  it('takipçi ve takip edilen listeleri açılır ve kişileri gösterir', async () => {
    await openProfile('ali');

    const relations = $('#profile-relations');
    expect(relations.hidden).toBe(true);

    $('[data-profile-list="followers"]').click();
    await vi.waitFor(() => expect(relations.querySelector('ul')).not.toBeNull());

    expect(relations.hidden).toBe(false);
    expect(relations.querySelector('h3').textContent).toBe('Takipçiler');
    const links = [...relations.querySelectorAll('.profile-relation-list a')];
    expect(links.map(link => link.textContent)).toEqual(['Veli @veli', 'Kullanıcı @ayse']);
    expect(links.map(link => link.getAttribute('href'))).toEqual(['#profile/veli', '#profile/ayse']);

    $('[data-profile-list="following"]').click();
    await vi.waitFor(() => expect(relations.textContent).toContain('Henüz kullanıcı bulunmuyor.'));
    expect(relations.querySelector('h3').textContent).toBe('Takip edilenler');
    expect(document.querySelector('[data-profile-list="following"]').disabled).toBe(false);
  });

  it('başkasının profilinde düzenleme ve çıkış elemanları yoktur', async () => {
    await openProfile('ali');

    expect($('#edit-profile-button')).toBeNull();
    expect($('#logout-button')).toBeNull();
    expect($('#profile-edit-form')).toBeNull();
  });

  describe('düzenleme formu', () => {
    it('açılır, iptal edilince kapanır ve değişiklikler geri alınır', async () => {
      await openProfile('ben');

      const form = $('#profile-edit-form');
      expect(form.hidden).toBe(true);

      $('#edit-profile-button').click();
      expect(form.hidden).toBe(false);

      form.querySelector('[name="displayName"]').value = 'Vazgeçilen Ad';
      $('#cancel-profile-edit').click();

      expect(form.hidden).toBe(true);
      expect(form.querySelector('[name="displayName"]').value).toBe('Ben');
      expect($('#profile-edit-message').textContent).toBe('');
      expect(callsTo(fetchMock, '/api/users/me', 'PUT')).toHaveLength(0);
    });

    it('kaydedilince updateMyProfile formdaki verilerle çağrılır', async () => {
      await openProfile('ben');

      $('#edit-profile-button').click();
      const form = $('#profile-edit-form');
      form.querySelector('[name="displayName"]').value = 'Yeni Ad';
      form.querySelector('[name="bio"]').value = 'Yeni biyografi';
      form.querySelector('[name="location"]').value = 'Ankara';
      form.querySelector('[name="website"]').value = 'https://ornek.test';
      form.dispatchEvent(new Event('submit', { cancelable: true }));

      await vi.waitFor(() => expect(callsTo(fetchMock, '/api/users/me', 'PUT')).toHaveLength(1));

      const [[, options]] = callsTo(fetchMock, '/api/users/me', 'PUT');
      expect(JSON.parse(options.body)).toEqual({
        displayName: 'Yeni Ad',
        bio: 'Yeni biyografi',
        location: 'Ankara',
        website: 'https://ornek.test',
        avatarUrl: null
      });

      await vi.waitFor(() => expect($('.profile-details h2').textContent).toBe('Yeni Ad'));
      expect($('.profile-bio').textContent).toBe('Yeni biyografi');
      expect($('#save-profile-button').disabled).toBe(false);
    });
  });

  describe('gönderiler', () => {
    it('ilk sayfa yüklenir, "daha fazla" butonu sonraki sayfayı getirir ve sonra gizlenir', async () => {
      await openProfile('ali');

      expect(postTexts()).toEqual(['Birinci gönderi', 'İkinci gönderi']);

      const more = $('#load-more-profile-tweets');
      expect(more.hidden).toBe(false);

      more.click();
      await vi.waitFor(() => expect(postTexts()).toHaveLength(3));

      expect(postTexts()).toEqual(['Birinci gönderi', 'İkinci gönderi', 'Üçüncü gönderi']);
      const tweetCalls = callsTo(fetchMock, '/api/users/ali/tweets');
      expect(tweetCalls).toHaveLength(2);
      expect(new URL(String(tweetCalls[1][0])).searchParams.get('cursor')).toBe('c1');
      expect(more.hidden).toBe(true);
      expect(more.disabled).toBe(false);
      expect(more.textContent).toBe('Daha Fazla Gönderi Yükle');
    });

    it('gönderi yoksa boş durum metni görünür, "daha fazla" butonu gizli kalır', async () => {
      await openProfile('ben');

      expect($('.profile-posts').textContent.trim()).toBe('Henüz gönderi bulunmuyor.');
      expect($('#load-more-profile-tweets').hidden).toBe(true);
    });

    it('gönderiler yüklenemezse profil yerinde kalır ve hata gösterilir', async () => {
      const original = fetchMock.getMockImplementation();
      fetchMock.mockImplementation(async (url, options) =>
        String(url).includes('/tweets') ? jsonResponse(500, { title: 'Sunucu hatası' }) : original(url, options));

      await openProfile('ali');

      expect($('.profile-details h2').textContent).toBe('Ali');
      expect($('.profile-posts').textContent).toBe('Gönderiler yüklenemedi: Sunucu hatası');
    });

    it('süzülünce boş kalan sayfalar atlanır, bir sonraki sayfa istenir', async () => {
      const ali = store.users.ali;
      store.tweetPages.ali = {
        '': { items: [{ ...tweet('r1', 'Yanıt', ali), parentId: 'x' }], nextCursor: 'c0' },
        c0: { items: [{ ...tweet('d1', 'Silinmiş', ali), isDeleted: true }], nextCursor: 'c1' },
        c1: { items: [tweet('t3', 'Üçüncü gönderi', ali)], nextCursor: 'c2' },
        c2: { items: [{ ...tweet('r2', 'Yanıt', ali), parentId: 'x' }], nextCursor: null }
      };

      await openProfile('ali');

      expect(postTexts()).toEqual(['Üçüncü gönderi']);
      const cursors = () => callsTo(fetchMock, '/api/users/ali/tweets')
        .map(([url]) => new URL(String(url)).searchParams.get('cursor'));
      expect(cursors()).toEqual([null, 'c0', 'c1']);
      expect($('#load-more-profile-tweets').hidden).toBe(false);

      // Son sayfanın tamamı süzülürse liste aynen kalır ve buton gizlenir.
      $('#load-more-profile-tweets').click();
      await vi.waitFor(() => expect(cursors()).toHaveLength(4));
      await vi.waitFor(() => expect($('#load-more-profile-tweets').hidden).toBe(true));

      expect(cursors().at(-1)).toBe('c2');
      expect(postTexts()).toEqual(['Üçüncü gönderi']);
    });

    it('bütün sayfalar süzülürse boş durum metni görünür', async () => {
      const ali = store.users.ali;
      store.tweetPages.ali = {
        '': { items: [{ ...tweet('r1', 'Yanıt', ali), parentId: 'x' }], nextCursor: 'c0' },
        c0: { items: [{ ...tweet('r2', 'Yanıt', ali), parentId: 'x' }], nextCursor: null }
      };

      await openProfile('ali');

      expect($('.profile-posts').textContent.trim()).toBe('Henüz gönderi bulunmuyor.');
      expect($('#load-more-profile-tweets').hidden).toBe(true);
    });

    it('sonraki sayfa yüklenirken buton kapanır, tekrar tıklama yeni istek atmaz', async () => {
      await openProfile('ali');
      const original = fetchMock.getMockImplementation();
      let release;
      fetchMock.mockImplementation((url, options) => String(url).includes('/tweets')
        ? new Promise(resolve => { release = () => resolve(original(url, options)); })
        : original(url, options));

      const more = $('#load-more-profile-tweets');
      more.click();

      expect(more.disabled).toBe(true);
      expect(more.textContent).toBe('Yükleniyor...');

      more.dispatchEvent(new MouseEvent('click'));
      expect(callsTo(fetchMock, '/api/users/ali/tweets')).toHaveLength(2);

      release();
      await vi.waitFor(() => expect(postTexts()).toHaveLength(3));
      expect(more.disabled).toBe(false);
      expect(more.textContent).toBe('Daha Fazla Gönderi Yükle');
    });

    it('sonraki sayfa yüklenemezse hata listenin sonuna eklenir, gönderiler kalır', async () => {
      await openProfile('ali');
      const original = fetchMock.getMockImplementation();
      fetchMock.mockImplementation(async (url, options) =>
        String(url).includes('/tweets') ? jsonResponse(500, { title: 'Sunucu hatası' }) : original(url, options));

      const more = $('#load-more-profile-tweets');
      more.click();
      await vi.waitFor(() => expect($('.profile-posts .feed-status')).not.toBeNull());

      expect(postTexts()).toEqual(['Birinci gönderi', 'İkinci gönderi']);
      expect($('.profile-posts').lastElementChild.textContent).toBe('Gönderiler yüklenemedi: Sunucu hatası');
      expect(more.hidden).toBe(false);
      expect(more.disabled).toBe(false);
    });

    it('yükleme sırasında başka sayfaya geçilirse sonuç yazılmaz', async () => {
      const original = fetchMock.getMockImplementation();
      let release;
      fetchMock.mockImplementation((url, options) => String(url).includes('/tweets')
        ? new Promise(resolve => { release = () => resolve(original(url, options)); })
        : original(url, options));

      const opening = openProfile('ali');
      await vi.waitFor(() => expect(release).toBeTypeOf('function'));
      const posts = $('.profile-posts');

      window.location.hash = '#home';
      release();
      await opening;

      expect(posts.querySelector('.tweet-card')).toBeNull();
      expect(posts.textContent).toBe('Gönderiler yükleniyor...');
    });
  });

  describe('kayıttan sonra sayfa baştan çizilmez', () => {
    it('başlık ve sol menü kartı yeni bilgileri gösterir, gönderiler yeniden istenmez', async () => {
      const ben = { username: 'ben', displayName: 'Ben' };
      store.tweetPages.ben[''] = {
        items: [tweet('b1', 'Benim gönderim', ben), tweet('b2', 'İkinci gönderim', ben)],
        nextCursor: 'b-c1'
      };
      store.tweetPages.ben['b-c1'] = { items: [tweet('b3', 'Eski gönderim', ben)], nextCursor: null };

      await openProfile('ben');
      $('#load-more-profile-tweets').click();
      await vi.waitFor(() => expect(postTexts()).toHaveLength(3));

      const tweetCallsBefore = callsTo(fetchMock, '/api/users/ben/tweets').length;
      const profileCallsBefore = callsTo(fetchMock, '/api/users/ben').length;
      const firstPost = $('.profile-posts .tweet-card');
      expect($('.sidebar-user').textContent).toContain('Ben');

      $('#edit-profile-button').click();
      const form = $('#profile-edit-form');
      form.querySelector('[name="displayName"]').value = 'Yeni Ad';
      form.querySelector('[name="bio"]').value = 'Yeni biyografi';
      form.querySelector('[name="location"]').value = 'Ankara';
      form.querySelector('[name="website"]').value = 'https://ornek.test/';
      form.dispatchEvent(new Event('submit', { cancelable: true }));

      await vi.waitFor(() => expect(form.hidden).toBe(true));

      // Başlık
      expect($('.profile-header h1').textContent).toBe('Yeni Ad');
      expect($('.profile-details > h2').textContent).toBe('Yeni Ad');
      expect($('.profile-bio').textContent).toBe('Yeni biyografi');
      expect($('.profile-bio').classList.contains('is-empty')).toBe(false);
      expect($('.profile-location').textContent.trim()).toBe('Ankara');
      expect($('.profile-website a').textContent).toBe('ornek.test');
      expect($('.profile-avatar').textContent.trim()).toBe('Y');

      // Sol menü kartı
      expect($('.sidebar-user').textContent).toContain('Yeni Ad');
      expect($('.sidebar-user').textContent).toContain('@ben');

      // Mesaj ve form
      expect(document.body.textContent).toContain('Profil başarıyla güncellendi.');
      expect($('#profile-edit-message').textContent).toBe('');
      expect($('#save-profile-button').disabled).toBe(false);

      // Gönderiler yerinde, yeniden istenmedi; profil de yeniden getirilmedi.
      expect(postTexts()).toEqual(['Benim gönderim', 'İkinci gönderim', 'Eski gönderim']);
      expect($('.profile-posts .tweet-card')).toBe(firstPost);
      expect(callsTo(fetchMock, '/api/users/ben/tweets')).toHaveLength(tweetCallsBefore);
      expect(callsTo(fetchMock, '/api/users/ben')).toHaveLength(profileCallsBefore);
    });

    it('kayıttan sonra açılıp iptal edilen form yeni değerlerde kalır', async () => {
      await openProfile('ben');

      $('#edit-profile-button').click();
      const form = $('#profile-edit-form');
      form.querySelector('[name="displayName"]').value = 'Yeni Ad';
      form.dispatchEvent(new Event('submit', { cancelable: true }));
      await vi.waitFor(() => expect(form.hidden).toBe(true));

      $('#edit-profile-button').click();
      form.querySelector('[name="displayName"]').value = 'Yarım kalan';
      $('#cancel-profile-edit').click();

      expect(form.querySelector('[name="displayName"]').value).toBe('Yeni Ad');
    });

    it('kayıt başarısız olursa başlık değişmez, form açık kalır ve hata görünür', async () => {
      await openProfile('ben');
      const original = fetchMock.getMockImplementation();
      fetchMock.mockImplementation(async (url, options = {}) =>
        options.method === 'PUT'
          ? jsonResponse(400, { errors: { displayName: ['Görünen ad 1-50 karakter olmalıdır.'] } })
          : original(url, options));

      $('#edit-profile-button').click();
      const form = $('#profile-edit-form');
      form.querySelector('[name="displayName"]').value = 'Yeni Ad';
      form.dispatchEvent(new Event('submit', { cancelable: true }));

      await vi.waitFor(() => expect($('#profile-edit-message').textContent)
        .toBe('Görünen ad 1-50 karakter olmalıdır.'));
      expect(form.hidden).toBe(false);
      expect($('.profile-details > h2').textContent).toBe('Ben');
      expect($('.sidebar-user').textContent).not.toContain('Yeni Ad');
    });
  });
});
