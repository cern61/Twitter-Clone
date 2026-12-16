import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createNotificationItem,
  formatRelativeTime,
  getNotificationTarget,
  initNotificationsPage,
  renderNotificationsPage
} from '../../src/pages/NotificationsPage.js';
import { setNavBadge } from '../../src/components/NavBadges.js';
import { login } from '../helpers.js';

const actor = { id: 'u2', username: 'veli_test', displayName: 'Veli Test', avatarUrl: null };

function notification(overrides = {}) {
  return {
    id: 'n1',
    type: 'like',
    actor,
    tweetId: 't1',
    tweetContent: 'Merhaba dünya',
    tweetDeleted: false,
    createdAt: new Date().toISOString(),
    readAt: null,
    ...overrides
  };
}

// fetch'i adrese göre cevaplayan taklit.
function mockApi(routes) {
  const fetchMock = vi.fn(async (url, options = {}) => {
    const key = `${options.method || 'GET'} ${new URL(String(url)).pathname}`;
    const [status, body] = routes[key] ?? [404, null];
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => {
        if (body === undefined) throw new SyntaxError('Boş gövde');
        return body;
      }
    };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('formatRelativeTime', () => {
  const now = new Date('2026-12-14T12:00:00Z');

  it.each([
    ['2026-12-14T11:59:30Z', 'şimdi'],
    ['2026-12-14T11:55:00Z', '5 dk'],
    ['2026-12-14T09:00:00Z', '3 sa'],
    ['2026-12-12T12:00:00Z', '2 g']
  ])('%s -> %s', (value, expected) => {
    expect(formatRelativeTime(value, now)).toBe(expected);
  });

  it('bir haftadan eskiyse tarih gösterir', () => {
    expect(formatRelativeTime('2026-11-01T12:00:00Z', now)).toMatch(/1/);
  });

  it('geçersiz tarihte boş döner', () => {
    expect(formatRelativeTime('bozuk', now)).toBe('');
  });
});

describe('getNotificationTarget', () => {
  it('takip bildirimi takip edenin profiline gider', () => {
    expect(getNotificationTarget(notification({ type: 'follow', tweetId: null })))
      .toBe('#profile/veli_test');
  });

  it('beğeni ve yanıt kendi profiline gider', () => {
    expect(getNotificationTarget(notification({ type: 'like' }))).toBe('#profile');
    expect(getNotificationTarget(notification({ type: 'reply' }))).toBe('#profile');
  });
});

describe('createNotificationItem', () => {
  it('beğeni bildirimini metin ve gönderi özetiyle oluşturur', () => {
    const item = createNotificationItem(notification());

    expect(item.classList.contains('is-unread')).toBe(true);
    expect(item.querySelector('.notification-text').textContent).toBe('Veli Test gönderini beğendi');
    expect(item.querySelector('.notification-snippet').textContent).toBe('Merhaba dünya');
    expect(item.querySelector('.notification-actor').getAttribute('href')).toBe('#profile/veli_test');
  });

  it('okunmuş bildirimde vurgu ve nokta yoktur', () => {
    const item = createNotificationItem(notification({ readAt: new Date().toISOString() }));

    expect(item.classList.contains('is-unread')).toBe(false);
    expect(item.querySelector('.notification-unread-dot')).toBeNull();
  });

  it('silinmiş gönderide özet yerine bilgi gösterir', () => {
    const item = createNotificationItem(notification({ tweetDeleted: true, tweetContent: null }));

    expect(item.querySelector('.notification-snippet').textContent).toBe('Bu gönderi silindi.');
  });

  it('takip bildiriminde gönderi özeti yoktur', () => {
    const item = createNotificationItem(notification({ type: 'follow', tweetId: null, tweetContent: null }));

    expect(item.querySelector('.notification-text').textContent).toBe('Veli Test seni takip etmeye başladı');
    expect(item.querySelector('.notification-snippet')).toBeNull();
  });

  it('HTML içeriğini metin olarak gösterir (XSS yok)', () => {
    const item = createNotificationItem(notification({
      actor: { ...actor, displayName: '<img src=x onerror=alert(1)>' },
      tweetContent: '<script>alert(1)</script>'
    }));

    expect(item.querySelector('img[src="x"]')).toBeNull();
    expect(item.querySelector('script')).toBeNull();
    expect(item.querySelector('.notification-snippet').textContent).toBe('<script>alert(1)</script>');
  });

  it('javascript: avatar adresini kullanmaz', () => {
    const item = createNotificationItem(notification({
      actor: { ...actor, avatarUrl: 'javascript:alert(1)' }
    }));

    expect(item.querySelector('.notification-avatar img')).toBeNull();
    expect(item.querySelector('.notification-avatar').textContent).toBe('V');
  });
});

describe('Bildirimler sayfası', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    sessionStorage.clear();
  });

  async function openPage(routes) {
    login('abc');
    window.location.hash = '#notifications';
    const fetchMock = mockApi(routes);
    document.body.innerHTML = renderNotificationsPage();
    initNotificationsPage();
    await flush();
    await flush();
    return fetchMock;
  }

  it('menüde Bildirimler aktiftir', () => {
    document.body.innerHTML = renderNotificationsPage();

    expect(document.querySelector('.nav-item.active').getAttribute('href')).toBe('#notifications');
  });

  it('bildirimleri listeler ve okunmamış varsa "Tümünü okundu" butonunu gösterir', async () => {
    await openPage({
      'GET /api/notifications': [200, {
        items: [
          notification({ id: 'n1' }),
          notification({ id: 'n2', type: 'follow', tweetId: null, readAt: new Date().toISOString() })
        ],
        nextCursor: null
      }]
    });

    expect(document.querySelectorAll('.notification-item')).toHaveLength(2);
    expect(document.querySelectorAll('.notification-item.is-unread')).toHaveLength(1);
    expect(document.querySelector('#mark-all-notifications').hidden).toBe(false);
    expect(document.querySelector('#load-more-notifications').hidden).toBe(true);
  });

  it('bildirim yoksa boş durum mesajı gösterir', async () => {
    await openPage({ 'GET /api/notifications': [200, { items: [], nextCursor: null }] });

    expect(document.querySelector('.notifications-empty strong').textContent).toBe('Henüz bildirim yok');
    expect(document.querySelector('#mark-all-notifications').hidden).toBe(true);
  });

  it('yükleme hatasını gösterir', async () => {
    await openPage({ 'GET /api/notifications': [500, { title: 'Sunucu hatası' }] });

    expect(document.querySelector('#notifications-list').textContent)
      .toContain('Bildirimler yüklenemedi: Sunucu hatası');
  });

  it('sonraki sayfa varsa "Daha Fazla" ile yükler', async () => {
    const fetchMock = await openPage({
      'GET /api/notifications': [200, { items: [notification({ id: 'n1' })], nextCursor: 'c1' }]
    });

    const more = document.querySelector('#load-more-notifications');
    expect(more.hidden).toBe(false);

    fetchMock.mockImplementation(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ items: [notification({ id: 'n2' })], nextCursor: null })
    }));

    more.click();
    await flush();

    expect(String(fetchMock.mock.calls.at(-1)[0])).toContain('cursor=c1');
    expect(document.querySelectorAll('.notification-item')).toHaveLength(2);
    expect(more.hidden).toBe(true);
  });

  it('ilk yüklemede "Bildirimler yükleniyor..." düz metin olarak görünür', () => {
    login('abc');
    mockApi({});
    vi.mocked(fetch).mockReturnValue(new Promise(() => {}));
    document.body.innerHTML = renderNotificationsPage();
    initNotificationsPage();

    const list = document.querySelector('#notifications-list');
    expect(list.textContent).toBe('Bildirimler yükleniyor...');
    expect(list.children).toHaveLength(0);
  });

  it('boş durum özel başlık ve açıklamayla gösterilir', async () => {
    await openPage({ 'GET /api/notifications': [200, { items: [], nextCursor: null }] });

    const list = document.querySelector('#notifications-list');
    expect(list.children).toHaveLength(1);
    const empty = list.firstElementChild;
    expect(empty.tagName).toBe('DIV');
    expect(empty.className).toBe('feed-status notifications-empty');
    expect(empty.querySelector('strong').textContent).toBe('Henüz bildirim yok');
    expect(empty.querySelector('p').textContent).toBe(
      'Biri seni takip ettiğinde, gönderini beğendiğinde veya yanıtladığında burada göreceksin.'
    );
    expect(document.querySelector('#load-more-notifications').hidden).toBe(true);
  });

  it('sonraki sayfada listede zaten olan bildirim ikinci kez eklenmez', async () => {
    const fetchMock = await openPage({
      'GET /api/notifications': [200, { items: [notification({ id: 'n1' }), notification({ id: 'n2' })], nextCursor: 'c1' }]
    });
    fetchMock.mockImplementation(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ items: [notification({ id: 'n2' }), notification({ id: 'n3' })], nextCursor: null })
    }));

    document.querySelector('#load-more-notifications').click();
    await flush();

    expect([...document.querySelectorAll('.notification-item')].map(item => item.dataset.notificationId))
      .toEqual(['n1', 'n2', 'n3']);
  });

  it('sonraki sayfa yüklenirken buton kapanır, tekrar tıklama yeni istek atmaz', async () => {
    const fetchMock = await openPage({
      'GET /api/notifications': [200, { items: [notification({ id: 'n1', readAt: new Date().toISOString() })], nextCursor: 'c1' }]
    });
    let release;
    fetchMock.mockImplementation(() => new Promise(resolve => {
      release = () => resolve({
        ok: true,
        status: 200,
        json: async () => ({ items: [notification({ id: 'n2' })], nextCursor: null })
      });
    }));
    const more = document.querySelector('#load-more-notifications');
    const callsBefore = fetchMock.mock.calls.length;

    more.click();

    expect(more.disabled).toBe(true);
    expect(more.textContent).toBe('Yükleniyor...');

    more.click();
    expect(fetchMock.mock.calls.length).toBe(callsBefore + 1);

    release();
    await flush();
    await flush();

    expect(document.querySelectorAll('.notification-item')).toHaveLength(2);
    expect(more.disabled).toBe(false);
    expect(more.textContent).toBe('Daha Fazla Bildirim Yükle');
    expect(more.hidden).toBe(true);
    // Yeni sayfadaki okunmamış bildirim "Tümünü okundu" butonunu gösterir.
    expect(document.querySelector('#mark-all-notifications').hidden).toBe(false);
  });

  it('sonraki sayfa yüklenemezse hata listenin sonuna eklenir', async () => {
    const fetchMock = await openPage({
      'GET /api/notifications': [200, { items: [notification({ id: 'n1' })], nextCursor: 'c1' }]
    });
    fetchMock.mockImplementation(async () => ({
      ok: false,
      status: 500,
      json: async () => ({ title: 'Sunucu hatası' })
    }));

    const more = document.querySelector('#load-more-notifications');
    more.click();
    await flush();
    await flush();

    const list = document.querySelector('#notifications-list');
    expect(list.querySelectorAll('.notification-item')).toHaveLength(1);
    expect(list.lastElementChild.className).toBe('feed-status');
    expect(list.lastElementChild.textContent).toBe('Bildirimler yüklenemedi: Sunucu hatası');
    expect(more.hidden).toBe(false);
    expect(more.disabled).toBe(false);
  });

  it('sayfa yeniden açılınca bildirimler baştan (cursor olmadan) yüklenir', async () => {
    await openPage({
      'GET /api/notifications': [200, { items: [notification({ id: 'n1' })], nextCursor: 'c1' }]
    });
    const fetchMock = await openPage({
      'GET /api/notifications': [200, { items: [notification({ id: 'n9' })], nextCursor: null }]
    });

    const url = new URL(String(fetchMock.mock.calls.find(([u]) =>
      new URL(String(u)).pathname === '/api/notifications')[0]));
    expect(url.searchParams.has('cursor')).toBe(false);
    expect([...document.querySelectorAll('.notification-item')].map(item => item.dataset.notificationId))
      .toEqual(['n9']);
  });

  it('bildirime tıklanınca okundu işaretler ve hedefe gider', async () => {
    const fetchMock = await openPage({
      'GET /api/notifications': [200, {
        items: [notification({ id: 'n1', type: 'follow', tweetId: null })],
        nextCursor: null
      }],
      'PUT /api/notifications/n1/read': [204, undefined],
      'GET /api/notifications/unread-count': [200, { count: 0 }],
      'GET /api/messages/unread-count': [200, { count: 0 }]
    });

    document.querySelector('.notification-item .notification-text').click();
    await flush();

    const item = document.querySelector('.notification-item');
    expect(item.classList.contains('is-unread')).toBe(false);
    expect(fetchMock.mock.calls.some(([url, options]) =>
      String(url).endsWith('/api/notifications/n1/read') && options.method === 'PUT')).toBe(true);
    expect(window.location.hash).toBe('#profile/veli_test');
  });

  it('"Tümünü okundu işaretle" tüm vurguları kaldırır', async () => {
    const fetchMock = await openPage({
      'GET /api/notifications': [200, {
        items: [notification({ id: 'n1' }), notification({ id: 'n2' })],
        nextCursor: null
      }],
      'PUT /api/notifications/read': [204, undefined],
      'GET /api/notifications/unread-count': [200, { count: 0 }],
      'GET /api/messages/unread-count': [200, { count: 0 }]
    });

    document.querySelector('#mark-all-notifications').click();
    await flush();

    expect(document.querySelectorAll('.notification-item.is-unread')).toHaveLength(0);
    expect(document.querySelector('#mark-all-notifications').hidden).toBe(true);
    expect(fetchMock.mock.calls.some(([url, options]) =>
      String(url).endsWith('/api/notifications/read') && options.method === 'PUT')).toBe(true);
  });
});

describe('setNavBadge', () => {
  afterEach(() => { document.body.innerHTML = ''; });

  it('sayıyı gösterir, 99 üstünü kısaltır, 0 olunca kaldırır', () => {
    document.body.innerHTML = renderNotificationsPage();

    setNavBadge('#notifications', 3);
    const badge = () => document.querySelector('.nav-item[href="#notifications"] .nav-badge');
    expect(badge().textContent).toBe('3');

    setNavBadge('#notifications', 150);
    expect(badge().textContent).toBe('99+');

    setNavBadge('#notifications', 0);
    expect(badge()).toBeNull();
  });
});
