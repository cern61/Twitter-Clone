import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// Mesajlar sayfası: sohbet listesi, sohbet açma, mesaj gönderme, kullanıcı arama
// ve otomatik yenileme. Her testte modüller yeniden yüklenir; böylece sayfanın
// kendi durumu (açık sohbet, zamanlayıcı) testler arasında taşınmaz.

let renderMessagesPage;
let loadConversations;
let store;

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  };
}

// Adrese göre cevap veren fetch taklidi. Mesajlar store içinde tutulur:
// gönderilen mesaj, sonraki geçmiş isteğinde döner.
function mockMessagesApi() {
  store = {
    conversations: [
      {
        user: { username: 'ayse', displayName: 'Ayşe' },
        lastMessage: { content: 'Nasılsın?' },
        unreadCount: 2
      },
      {
        user: { username: 'mehmet', displayName: 'Mehmet' },
        lastMessage: { content: 'Görüşürüz' },
        unreadCount: 0
      }
    ],
    // Backend yeniden eskiye sıralı döndürür.
    messages: {
      ayse: [
        { id: 'm2', senderId: 'u-ayse', content: 'Nasılsın?', createdAt: '2026-12-16T10:01:00Z' },
        { id: 'm1', senderId: 'u-ben', content: 'Selam', createdAt: '2026-12-16T10:00:00Z' }
      ],
      zeynep: []
    },
    users: {
      zeynep: { id: 'u-zeynep', username: 'zeynep', displayName: 'Zeynep' }
    }
  };

  const fetchMock = vi.fn(async (url, options = {}) => {
    const path = new URL(String(url)).pathname;
    const method = options.method || 'GET';

    if (path.endsWith('/unread-count')) return jsonResponse(200, { count: 0 });
    if (path === '/api/messages') return jsonResponse(200, store.conversations);

    const messageMatch = path.match(/^\/api\/messages\/([^/]+)$/);

    if (messageMatch) {
      const username = decodeURIComponent(messageMatch[1]);
      const list = store.messages[username] ?? [];

      if (method === 'POST') {
        const message = {
          id: `m${Date.now()}${list.length}`,
          senderId: 'u-ben',
          content: JSON.parse(options.body).content,
          createdAt: '2026-12-16T10:05:00Z'
        };
        store.messages[username] = [message, ...list];
        return jsonResponse(201, message);
      }

      return jsonResponse(200, { items: list, nextCursor: null });
    }

    const userMatch = path.match(/^\/api\/users\/([^/]+)$/);

    if (userMatch) {
      const user = store.users[decodeURIComponent(userMatch[1])];
      return user ? jsonResponse(200, user) : jsonResponse(404, { title: 'Not Found' });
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

const item = (username) =>
  document.querySelector(`.conversation-item[data-username="${username}"]`);

const bubbles = () => [...document.querySelectorAll('.message-bubble')]
  .map(bubble => ({
    text: bubble.querySelector('p').textContent,
    sent: bubble.classList.contains('sent')
  }));

async function openPage() {
  document.body.innerHTML = renderMessagesPage();
  await loadConversations();
}

async function openChat(username) {
  item(username).click();
  await vi.waitFor(() =>
    expect(document.querySelector('.conversation-messages .message-bubble')).not.toBeNull());
}

describe('Mesajlar sayfası', () => {
  let fetchMock;

  beforeEach(async () => {
    vi.resetModules();
    vi.useFakeTimers();
    sessionStorage.clear();
    login('abc');
    sessionStorage.setItem('authUser', JSON.stringify({ id: 'u-ben', username: 'ben', displayName: 'Ben' }));
    window.location.hash = '#messages';
    fetchMock = mockMessagesApi();

    ({ renderMessagesPage, loadConversations } =
      await import('../../src/pages/MessagesPage.js'));
  });

  afterEach(() => {
    window.location.hash = '#home';
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('sohbet listesi yüklenir; kişiler son mesajla birlikte görünür', async () => {
    await openPage();

    const items = document.querySelectorAll('.conversation-item');
    expect(items).toHaveLength(2);

    expect(item('ayse').querySelector('strong').textContent).toBe('Ayşe');
    expect(item('ayse').querySelector('span').textContent).toBe('@ayse');
    expect(item('ayse').querySelector('p').textContent).toBe('Nasılsın?');
    expect(item('mehmet').querySelector('p').textContent).toBe('Görüşürüz');
    expect(item('ayse').querySelector('.conversation-avatar').textContent).toBe('A');
  });

  it('okunmamış mesaj sayısı listede görünür', async () => {
    await openPage();

    expect(item('ayse').querySelector('.conversation-unread').textContent).toBe('2');
    expect(item('mehmet').querySelector('.conversation-unread')).toBeNull();
  });

  it('sohbete tıklanınca mesaj geçmişi eskiden yeniye açılır, okunmamış sayısı silinir', async () => {
    await openPage();

    await openChat('ayse');

    expect(document.querySelector('.conversation-header').textContent).toBe('@ayse');
    expect(document.querySelector('#conversation-empty')).toBeNull();
    expect(bubbles()).toEqual([
      { text: 'Selam', sent: true },
      { text: 'Nasılsın?', sent: false }
    ]);
    expect(item('ayse').classList.contains('active')).toBe(true);
    expect(item('ayse').querySelector('.conversation-unread')).toBeNull();
  });

  it('henüz mesaj olmayan sohbette boş durum metni görünür', async () => {
    store.conversations.push({ user: { username: 'zeynep', displayName: 'Zeynep' }, lastMessage: null, unreadCount: 0 });
    await openPage();

    expect(item('zeynep').querySelector('p').textContent).toBe('Henüz mesaj yok.');

    item('zeynep').click();

    await vi.waitFor(() => expect(document.querySelector('.conversation-messages').textContent)
      .toBe('Henüz mesaj bulunmuyor. İlk mesajı gönder.'));
  });

  it('mesaj gönderilince yeni mesaj ekrana eklenir ve kutu temizlenir', async () => {
    await openPage();
    await openChat('ayse');

    const textarea = document.querySelector('.message-composer textarea');
    textarea.value = '  Merhaba Ayşe  ';
    document.querySelector('.message-composer')
      .dispatchEvent(new Event('submit', { cancelable: true }));

    await vi.waitFor(() => expect(bubbles().at(-1)).toEqual({ text: 'Merhaba Ayşe', sent: true }));

    const [[, options]] = callsTo(fetchMock, '/api/messages/ayse', 'POST');
    expect(JSON.parse(options.body)).toEqual({ content: 'Merhaba Ayşe' });

    await vi.waitFor(() => expect(document.querySelector('.message-composer button').textContent).toBe('Gönder'));
    expect(document.querySelector('.message-composer textarea').value).toBe('');
    expect(document.querySelector('.message-status').textContent).toBe('Mesaj gönderildi.');
    expect(document.querySelector('.message-composer button').disabled).toBe(false);
  });

  it('boş mesaj gönderilemez', async () => {
    await openPage();
    await openChat('ayse');

    document.querySelector('.message-composer textarea').value = '   ';
    document.querySelector('.message-composer')
      .dispatchEvent(new Event('submit', { cancelable: true }));
    await vi.advanceTimersByTimeAsync(0);

    expect(callsTo(fetchMock, '/api/messages/ayse', 'POST')).toHaveLength(0);
    expect(document.querySelector('.message-status').textContent).toBe('');
    expect(bubbles()).toHaveLength(2);
  });

  it('arama alanıyla kullanıcı bulunup sohbet başlatılabilir', async () => {
    await openPage();

    const input = document.querySelector('#conversation-search');
    input.value = 'zeynep';
    input.dispatchEvent(new Event('input'));

    // Sohbet listesi anında süzülür.
    expect(document.querySelector('.conversation-list-empty').textContent)
      .toBe('Aramanızla eşleşen sohbet bulunamadı.');

    // Arama 400 ms gecikmeyle yapılır.
    await vi.advanceTimersByTimeAsync(399);
    expect(callsTo(fetchMock, '/api/users/zeynep')).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);

    await vi.waitFor(() => expect(document.querySelector('.user-search-result')).not.toBeNull());
    expect(document.querySelector('.user-search-result strong').textContent).toBe('Zeynep');
    expect(document.querySelector('.user-search-result small').textContent).toBe('@zeynep');

    document.querySelector('.user-search-result').click();

    expect(document.querySelector('.conversation-header').textContent).toBe('@zeynep');
    expect(document.querySelector('#user-search-results').childNodes).toHaveLength(0);
    await vi.waitFor(() => expect(document.querySelector('.conversation-messages').textContent)
      .toBe('Henüz mesaj bulunmuyor. İlk mesajı gönder.'));
  });

  it('aramada kısa sorgu, bulunamayan kullanıcı ve kendi adı için uyarı gösterilir', async () => {
    await openPage();

    const input = document.querySelector('#conversation-search');
    const results = () => document.querySelector('#user-search-results').textContent;
    const search = async (value) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await vi.advanceTimersByTimeAsync(400);
    };

    await search('ab');
    expect(results()).toBe('En az 3 karakter girin.');

    await search('yok_biri');
    await vi.waitFor(() => expect(results()).toBe('Kullanıcı bulunamadı.'));

    store.users.ben = { id: 'u-ben', username: 'ben', displayName: 'Ben' };
    await search('@ben');
    await vi.waitFor(() => expect(results()).toBe('Kendinize mesaj gönderemezsiniz.'));
  });

  it('otomatik yenileme açık sohbeti 5 sn\'de bir yeniler, sayfadan çıkınca durur', async () => {
    await openPage();
    await openChat('ayse');

    const historyCalls = () => callsTo(fetchMock, '/api/messages/ayse').length;
    const before = historyCalls();

    await vi.advanceTimersByTimeAsync(5000);
    expect(historyCalls()).toBe(before + 1);

    // 3. turda sohbet listesi de yenilenir.
    const listCallsBefore = callsTo(fetchMock, '/api/messages').length;
    await vi.advanceTimersByTimeAsync(10000);
    expect(callsTo(fetchMock, '/api/messages').length).toBe(listCallsBefore + 1);

    // Sayfadan çık.
    window.location.hash = '#home';
    document.body.innerHTML = '<main class="feed"></main>';

    await vi.advanceTimersByTimeAsync(5000);
    const callsAfterLeave = fetchMock.mock.calls.length;

    await vi.advanceTimersByTimeAsync(30000);
    expect(fetchMock.mock.calls.length).toBe(callsAfterLeave);
    // Zamanlayıcı kapatıldı.
    expect(vi.getTimerCount()).toBe(0);
  });
});
