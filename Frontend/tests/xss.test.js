import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderTweetList } from '../src/components/TweetList.js';
import { renderSidebar } from '../src/components/Sidebar.js';
import { renderTweetComposer } from '../src/components/TweetComposer.js';
import { showToast } from '../src/components/Toast.js';
import { renderProfilePage } from '../src/pages/ProfilePage.js';
import { createNotificationItem } from '../src/pages/NotificationsPage.js';
import { escapeHTML, getSafeImageUrl, getSafeLinkUrl } from '../src/utils/format.js';
import { login } from './helpers.js';

// Zararlı değerler kullanıcı veya sunucu verisi olarak sayfaya konur; hiçbiri
// HTML olarak çalışmamalı, ekranda düz metin olarak görünmeli.
const PAYLOADS = [
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  '"><svg onload=alert(1)>',
  'javascript:alert(1)'
];

const SAFE_VALUE = 'Güvenli metin';
const DANGEROUS_TAGS = ['img', 'script', 'svg', 'iframe', 'object', 'embed'];

function render(html) {
  const container = document.createElement('div');
  container.innerHTML = html;
  return container;
}

function countTags(root) {
  return Object.fromEntries(DANGEROUS_TAGS.map(tag => [tag, root.querySelectorAll(tag).length]));
}

// Ortak doğrulama:
// - script/iframe/object/embed hiç yok; her svg uygulamanın kendi ikonu (icons.js),
//   her img'nin adresi http(s). baselineRoot verilirse eleman sayıları, aynı bileşenin
//   güvenli değerle çizilmiş hâliyle de aynı olmalı (yeni eleman oluşmamış).
// - Hiçbir elemanda on... (onerror, onload) attribute'u yok.
// - javascript: ile başlayan href/src yok.
function expectNoInjection(root, baselineRoot) {
  if (baselineRoot) {
    expect(countTags(root)).toEqual(countTags(baselineRoot));
  }

  for (const tag of ['script', 'iframe', 'object', 'embed']) {
    expect(root.querySelectorAll(tag), tag).toHaveLength(0);
  }

  for (const svg of root.querySelectorAll('svg')) {
    expect(svg.getAttribute('viewBox'), 'ikon olmayan svg').toBe('0 0 24 24');
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  }

  for (const img of root.querySelectorAll('img')) {
    expect(img.getAttribute('src')).toMatch(/^https?:\/\//);
  }

  for (const element of root.querySelectorAll('*')) {
    for (const attribute of element.attributes) {
      expect(attribute.name.startsWith('on'), `${element.tagName} ${attribute.name}`).toBe(false);
    }

    for (const name of ['href', 'src', 'action', 'formaction']) {
      const value = element.getAttribute(name);

      if (value !== null) {
        expect(value.trim().toLowerCase().startsWith('javascript:'), `${name}=${value}`).toBe(false);
      }
    }
  }
}

function jsonResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

beforeEach(() => {
  sessionStorage.clear();
  document.body.innerHTML = '';
});

describe.each(PAYLOADS)('XSS: %s', (payload) => {
  it('tweet içeriği, görünen ad ve kullanıcı adı düz metin olarak çizilir', () => {
    const tweet = (value) => ({
      id: value,
      parentId: null,
      content: value,
      createdAt: '2026-12-16T10:00:00Z',
      author: { id: 'u1', username: value, displayName: value, avatarUrl: value }
    });

    const root = render(renderTweetList([tweet(payload)]));
    const baseline = render(renderTweetList([tweet(SAFE_VALUE)]));

    expectNoInjection(root, baseline);
    expect(root.querySelector('.tweet-content').textContent).toBe(payload);
    expect(root.querySelector('.tweet-author').textContent).toBe(payload);
    expect(root.querySelector('.tweet-profile-link').textContent).toBe(`@${payload}`);
    expect(root.querySelector('.tweet-card').dataset.tweetId).toBe(payload);
    expect(root.querySelector('.tweet-author').getAttribute('href'))
      .toBe(`#profile/${encodeURIComponent(payload)}`);
  });

  it('profil sayfası: görünen ad, kullanıcı adı, bio, konum, web sitesi ve avatar', () => {
    const profile = (value) => ({
      username: value,
      displayName: value,
      bio: value,
      location: value,
      website: value,
      avatarUrl: value,
      isOwnProfile: false
    });

    const root = render(renderProfilePage(profile(payload)));
    const baseline = render(renderProfilePage(profile(SAFE_VALUE)));

    expectNoInjection(root, baseline);
    expect(root.querySelector('.profile-header h1').textContent).toBe(payload);
    expect(root.querySelector('.profile-details > h2').textContent).toBe(payload);
    expect(root.querySelector('.profile-username').textContent.trim()).toBe(`@${payload}`);
    expect(root.querySelector('.profile-bio').textContent).toBe(payload);
    expect(root.querySelector('.profile-location').textContent.trim()).toBe(payload);
    expect(root.querySelector('#message-user-button').dataset.username).toBe(payload);
    // Güvenli olmayan web sitesi bağlantı olarak hiç gösterilmez.
    expect(root.querySelector('.profile-website')).toBeNull();
  });

  it('kendi profilindeki düzenleme formu değerleri düz metin olarak taşır', () => {
    const profile = (value) => ({
      username: 'ben', displayName: value, bio: value, location: value,
      website: value, avatarUrl: value, isOwnProfile: true
    });

    const root = render(renderProfilePage(profile(payload)));
    const baseline = render(renderProfilePage(profile(SAFE_VALUE)));

    expectNoInjection(root, baseline);
    const form = root.querySelector('#profile-edit-form');
    expect(form.querySelector('[name="displayName"]').value).toBe(payload);
    expect(form.querySelector('[name="bio"]').value).toBe(payload);
    expect(form.querySelector('[name="location"]').value).toBe(payload);
    expect(form.querySelector('[name="website"]').value).toBe(payload);
    expect(form.querySelector('[name="avatarUrl"]').value).toBe(payload);
  });

  it('sol menü kartı ve gönderi yazma alanı oturumdaki kullanıcıyı düz metin olarak çizer', () => {
    const renderWithUser = (value) => {
      sessionStorage.setItem('authUser', JSON.stringify({
        username: value, displayName: value, avatarUrl: value
      }));
      return render(renderSidebar('home') + renderTweetComposer());
    };

    const baseline = renderWithUser(SAFE_VALUE);
    const root = renderWithUser(payload);

    expectNoInjection(root, baseline);
    expect(root.querySelector('.sidebar-user strong').textContent).toBe(payload);
    expect(root.querySelector('.sidebar-user-info span').textContent).toBe(`@${payload}`);
    expect(root.querySelector('.sidebar-user').getAttribute('aria-label')).toBe(`Profilin: ${payload}`);
  });

  it('bildirim: kişi adı, gönderi özeti ve tür düz metin olarak çizilir', () => {
    const notification = (value) => ({
      id: value,
      type: value,
      actor: { username: value, displayName: value, avatarUrl: value },
      tweetId: 't1',
      tweetContent: value,
      createdAt: '2026-12-16T10:00:00Z'
    });

    const root = document.createElement('div');
    root.appendChild(createNotificationItem(notification(payload)));
    const baseline = document.createElement('div');
    baseline.appendChild(createNotificationItem(notification(SAFE_VALUE)));

    expectNoInjection(root, baseline);
    expect(root.querySelector('.notification-actor').textContent).toBe(payload);
    expect(root.querySelector('.notification-snippet').textContent).toBe(payload);
    // Bilinmeyen tür sınıf adına girmez.
    expect(root.querySelector('.notification-item').className).toBe('notification-item is-unread');
  });

  it('hata mesajı (toast) düz metin olarak gösterilir', () => {
    showToast(payload, { type: 'error' });
    const root = document.body;
    const baseline = render('<div class="toast-region"><div class="toast"><span></span><button></button></div></div>');

    expectNoInjection(root, baseline);
    expect(root.querySelector('.toast-message').textContent).toBe(payload);
  });
});

describe.each(PAYLOADS)('XSS (sayfa akışları): %s', (payload) => {
  afterEach(() => {
    window.location.hash = '#home';
    vi.useRealTimers();
  });

  it('mesajlar: kişi listesi, mesaj içeriği, arama sonucu ve sunucu hata mesajı', async () => {
    vi.resetModules();
    login('abc');
    sessionStorage.setItem('authUser', JSON.stringify({ id: 'u-ben', username: 'ben' }));
    window.location.hash = '#messages';

    const user = { username: 'zararli', displayName: payload, avatarUrl: payload };
    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const path = new URL(String(url)).pathname;

      if (path.endsWith('/unread-count')) return jsonResponse(200, { count: 0 });
      if (path === '/api/messages') {
        return jsonResponse(200, [{ user, lastMessage: { content: payload }, unreadCount: 1 }]);
      }
      if (path === '/api/messages/zararli') {
        return jsonResponse(200, { items: [{ id: 'm1', senderId: 'u-x', content: payload }], nextCursor: null });
      }
      if (path === '/api/users/zararli') return jsonResponse(200, { id: 'u-x', ...user });

      return jsonResponse(500, { title: payload });
    }));

    const { renderMessagesPage, loadConversations } = await import('../src/pages/MessagesPage.js');
    document.body.innerHTML = renderMessagesPage();
    await loadConversations();

    // Liste
    const item = document.querySelector('.conversation-item');
    expect(item.querySelector('strong').textContent).toBe(payload);
    expect(item.querySelector('p').textContent).toBe(payload);

    // Mesaj geçmişi
    item.click();
    await vi.waitFor(() => expect(document.querySelector('.message-bubble p')?.textContent).toBe(payload));

    // Arama sonucu
    const input = document.querySelector('#conversation-search');
    input.value = 'zararli';
    input.dispatchEvent(new Event('input'));
    await vi.waitFor(() => expect(document.querySelector('.user-search-result strong')?.textContent)
      .toBe(payload), { timeout: 2000 });

    // Avatar adresi geçersiz olduğu için hiç resim yok.
    expect(document.querySelectorAll('img')).toHaveLength(0);
    expectNoInjection(document.body);

    // Sunucudan gelen hata metni
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(500, { title: payload })));
    await loadConversations();
    expect(document.querySelector('#conversations-list').textContent)
      .toBe(`Sohbetler yüklenemedi: ${payload}`);
    expectNoInjection(document.body);
  });

  it('profil: sunucudan gelen gönderi hata mesajı düz metin olarak gösterilir', async () => {
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    login('abc');
    window.location.hash = '#profile/ali';

    vi.stubGlobal('fetch', vi.fn(async (url) => {
      const path = new URL(String(url)).pathname;

      if (path === '/api/users/ali') return jsonResponse(200, { username: 'ali', displayName: 'Ali' });
      if (path.endsWith('/unread-count')) return jsonResponse(200, { count: 0 });

      return jsonResponse(500, { title: payload });
    }));

    const { loadProfile } = await import('../src/controllers/profileController.js');
    await loadProfile('ali');

    const baseline = render(renderProfilePage({ username: 'ali', displayName: 'Ali' }));
    expectNoInjection(document.body, baseline);
    expect(document.querySelector('.profile-posts').textContent)
      .toBe(`Gönderiler yüklenemedi: ${payload}`);
  });
});

describe('güvenli adres yardımcıları', () => {
  it.each([
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    '"><svg onload=alert(1)>',
    '//kotu-site.example',
    'ornek.com',
    '',
    null
  ])('%s reddedilir', (value) => {
    expect(getSafeLinkUrl(value)).toBe('');
    expect(getSafeImageUrl(value)).toBe('');
  });

  it('http ve https adreslerine izin verilir', () => {
    expect(getSafeLinkUrl('https://ornek.com/a?b=1')).toBe('https://ornek.com/a?b=1');
    expect(getSafeLinkUrl('http://ornek.com')).toBe('http://ornek.com/');
  });

  it('escapeHTML bütün özel karakterleri kaçırır', () => {
    expect(escapeHTML('<a href="x" onclick=\'y\'>&</a>'))
      .toBe('&lt;a href=&quot;x&quot; onclick=&#39;y&#39;&gt;&amp;&lt;/a&gt;');
  });
});
