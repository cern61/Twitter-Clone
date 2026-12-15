import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  NAV_BADGE_POLL_INTERVAL_MS,
  startNavBadgePolling
} from '../../src/components/NavBadges.js';
import { login } from '../helpers.js';

// Bildirim ucu sayıyı { count } olarak döndürür; her iki uç için aynı gövde yeterli.
function mockCounts(count) {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ count })
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderSidebarLinks() {
  document.body.innerHTML = `
    <nav class="sidebar">
      <a class="nav-item" href="#notifications">Bildirimler</a>
      <a class="nav-item" href="#messages">Mesajlar</a>
    </nav>
  `;
}

describe('startNavBadgePolling', () => {
  let poller;

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    window.location.hash = '#home';
    document.body.innerHTML = '';
  });

  afterEach(() => {
    poller?.stop();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('rozetleri 30 saniyede bir yeniler', async () => {
    login();
    renderSidebarLinks();
    const fetchMock = mockCounts(4);

    poller = startNavBadgePolling();

    await vi.advanceTimersByTimeAsync(NAV_BADGE_POLL_INTERVAL_MS - 1);
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(document.querySelector('[href="#messages"] .nav-badge')?.textContent).toBe('4');

    await vi.advanceTimersByTimeAsync(NAV_BADGE_POLL_INTERVAL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('ikinci çağrı yeni bir zamanlayıcı açmaz', async () => {
    login();
    renderSidebarLinks();
    const fetchMock = mockCounts(1);

    poller = startNavBadgePolling();
    expect(startNavBadgePolling()).toBe(poller);

    await vi.advanceTimersByTimeAsync(NAV_BADGE_POLL_INTERVAL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('giriş yapılmamışsa istek atmaz', async () => {
    renderSidebarLinks();
    const fetchMock = mockCounts(1);

    poller = startNavBadgePolling();
    await vi.advanceTimersByTimeAsync(NAV_BADGE_POLL_INTERVAL_MS * 2);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('menü olmayan sayfada (giriş/kayıt) istek atmaz', async () => {
    login();
    const fetchMock = mockCounts(1);

    poller = startNavBadgePolling();
    await vi.advanceTimersByTimeAsync(NAV_BADGE_POLL_INTERVAL_MS * 2);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mesajlar sayfasında atlanır (orada kendi yenilemesi var)', async () => {
    login();
    renderSidebarLinks();
    window.location.hash = '#messages';
    const fetchMock = mockCounts(1);

    poller = startNavBadgePolling();
    await vi.advanceTimersByTimeAsync(NAV_BADGE_POLL_INTERVAL_MS * 2);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
