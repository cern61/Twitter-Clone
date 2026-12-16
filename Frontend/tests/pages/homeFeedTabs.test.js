import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// homeController, #app elemanını yüklendiği anda seçer; bu yüzden önce #app oluşturulur,
// sonra modül dinamik olarak içe aktarılır.
let initHomePage;
let HOME_FEED_MODE_KEY;

const tweet = {
  id: 't1',
  content: 'Keşfet gönderisi',
  isDeleted: false,
  parentId: null,
  createdAt: '2026-12-15T10:00:00Z',
  author: { id: 'u1', username: 'ayse_test', displayName: 'Ayşe', avatarUrl: null },
  likeCount: 0,
  replyCount: 0,
  isLiked: false
};

// Adrese göre cevap veren sahte fetch: ana akış boş, keşfet akışında bir gönderi var.
function mockApi() {
  const fetchMock = vi.fn(async (url) => {
    const path = new URL(String(url)).pathname;
    const body = {
      '/api/feed/home': { items: [], nextCursor: null },
      '/api/feed/public': { items: [tweet], nextCursor: null },
      '/api/users/suggestions': [],
      '/api/notifications/unread-count': { count: 0 },
      '/api/messages/unread-count': { count: 0 }
    }[path];
    return { ok: true, status: 200, json: async () => body };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const requestedPaths = (fetchMock) =>
  fetchMock.mock.calls.map(([url]) => new URL(String(url)).pathname);

async function flush() {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
  }
  await new Promise(resolve => setTimeout(resolve, 0));
}

describe('ana sayfa akış sekmeleri', () => {
  beforeAll(async () => {
    document.body.innerHTML = '<div id="app"></div>';
    ({ initHomePage, HOME_FEED_MODE_KEY } = await import('../../src/controllers/homeController.js'));
  });

  beforeEach(() => {
    sessionStorage.clear();
    login();
  });

  it('varsayılan olarak takip edilenlerin akışını yükler ve boşsa Keşfet önerir', async () => {
    const fetchMock = mockApi();

    initHomePage();
    await flush();

    expect(requestedPaths(fetchMock)).toContain('/api/feed/home');
    expect(requestedPaths(fetchMock)).not.toContain('/api/feed/public');
    expect(document.querySelector('.feed-tab.active').dataset.feed).toBe('home');
    expect(document.querySelector('.tweet-feed').textContent).toContain('Keşfet sekmesinden');
  });

  it('Keşfet sekmesine tıklanınca genel akışı yükler ve seçimi hatırlar', async () => {
    const fetchMock = mockApi();

    initHomePage();
    await flush();
    document.querySelector('.feed-tab[data-feed="public"]').click();
    await flush();

    expect(requestedPaths(fetchMock)).toContain('/api/feed/public');
    expect(sessionStorage.getItem(HOME_FEED_MODE_KEY)).toBe('public');
    const active = document.querySelector('.feed-tab.active');
    expect(active.dataset.feed).toBe('public');
    expect(active.getAttribute('aria-selected')).toBe('true');
    expect(document.querySelector('.tweet-feed').textContent).toContain('Keşfet gönderisi');
  });

  it('sayfa yeniden açıldığında son seçilen sekmeyle başlar', async () => {
    sessionStorage.setItem(HOME_FEED_MODE_KEY, 'public');
    const fetchMock = mockApi();

    initHomePage();
    await flush();

    expect(requestedPaths(fetchMock)).toContain('/api/feed/public');
    expect(requestedPaths(fetchMock)).not.toContain('/api/feed/home');
    expect(document.querySelector('.feed-tab.active').dataset.feed).toBe('public');
  });
});
