
import { renderSidebar } from '../components/Sidebar.js';
import { icon } from '../components/icons.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import { getUserProfile } from '../services/profileService.js';
import { createPoller } from '../utils/poller.js';
import {
  getConversations,
  getConversation,
  sendMessage
} from '../services/messageService.js';

let conversationsCache = [];
let activeUsername = null;
let userSearchTimeout = null;
let conversationsLoaded = false;

// Otomatik yenileme: açık sohbet her turda (5 sn),
// sohbet listesi ve menü rozetleri her 3 turda bir (15 sn) yenilenir.
const MESSAGE_POLL_INTERVAL_MS = 5000;
const LIST_REFRESH_EVERY_TICKS = 3;

let messagesPoller = null;
let pollTickCount = 0;
// Açık sohbeti sessizce yenileyen fonksiyon (openConversation ayarlar).
let refreshActiveConversation = null;

// Kullanıcı adları backend'de harfe duyarsızdır (citext).
const isSameUsername = (a, b) =>
  String(a || '').toLowerCase() === String(b || '').toLowerCase();
// =====================================
// MESAJLAR SAYFASI
// =====================================

export function renderMessagesPage() {
  activeUsername = null;
  conversationsLoaded = false;
  refreshActiveConversation = null;

  return `
    <div class="app-layout app-layout--wide">

      ${renderSidebar('messages')}

      <main class="feed messages-page">

        <header class="feed-header">
          <h1>Mesajlar</h1>
        </header>

        <section class="messages-layout">

          <!-- SOL: SOHBET LİSTESİ -->

          <aside class="messages-list-panel">

            <div class="messages-list-header">
              <h2>Sohbetler</h2>

              <div class="conversation-search-wrapper">
                <span class="search-icon">${icon('search')}</span>

                <input
                  type="search"
                  id="conversation-search"
                  class="conversation-search"
                  placeholder="Kullanıcı veya sohbet ara..."
                  autocomplete="off"
                />
              </div>
              <div
  id="user-search-results"
  class="user-search-results"
></div>
            </div>

            <div
              id="conversations-list"
              class="conversations-list"
            >
              <p class="feed-status">
                Sohbetler yükleniyor...
              </p>
            </div>

          </aside>

          <!-- SAĞ: MESAJLAŞMA PANELİ -->

          <section
            class="conversation-panel"
            aria-label="Mesajlaşma alanı"
          >

            <div
              id="conversation-empty"
              class="conversation-empty"
            >
              <div class="messages-empty-logo">
                ${icon('mail')}
              </div>

              <h2>Mesajlarını seç</h2>
              <p>Mevcut bir sohbeti seç ya da arama kutusundan bir kullanıcı bulup yeni bir sohbet başlat.</p>
            </div>

          </section>

        </section>

      </main>

    </div>
  `;
}


// =====================================
// SOHBETLERİ LİSTELE VE ARA
// =====================================

function renderConversationList() {
  const container = document.querySelector(
    '#conversations-list'
  );

  const searchInput = document.querySelector(
    '#conversation-search'
  );

  if (!container) return;

  const searchTerm = (
    searchInput?.value || ''
  ).trim().toLocaleLowerCase('tr-TR').replace(/^@/, '');

  const filteredConversations = conversationsCache.filter(
    conversation => {
      const user = conversation.user ?? {};
      const lastMessage = conversation.lastMessage ?? {};

      const searchableText = [
        user.displayName,
        user.username,
        lastMessage.content
      ]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase('tr-TR');

      return searchableText.includes(searchTerm);
    }
  );

  container.replaceChildren();

  if (filteredConversations.length === 0) {
    const empty = document.createElement('p');

    empty.className = 'conversation-list-empty';

    empty.textContent = searchTerm
      ? 'Aramanızla eşleşen sohbet bulunamadı.'
      : 'Henüz sohbet bulunmuyor.';

    container.appendChild(empty);
    return;
  }

  filteredConversations.forEach(conversation => {
    const user = conversation.user ?? {};
    const lastMessage = conversation.lastMessage ?? {};

    const username = String(user.username || '')
      .trim()
      .replace(/^@/, '');

    if (!username) return;

    const item = document.createElement('article');

    item.className = 'conversation-item';
    item.dataset.username = username;
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');

    if (isSameUsername(username, activeUsername)) {
      item.classList.add('active');
    }

    // Avatar

    const avatar = document.createElement('div');

    avatar.className = 'conversation-avatar';

    if (user.avatarUrl) {
      const image = document.createElement('img');

      try {
        const imageUrl = new URL(user.avatarUrl);

        if (['http:', 'https:'].includes(imageUrl.protocol)) {
          image.src = imageUrl.href;
          image.alt = user.displayName || username;
          avatar.appendChild(image);
        }
      } catch {
        // Geçersiz avatar adresinde harf gösterilir.
      }
    }

    if (!avatar.hasChildNodes()) {
      avatar.textContent = (
        user.displayName || username
      ).charAt(0).toUpperCase();
    }

    // Kullanıcı bilgileri

    const info = document.createElement('div');

    info.className = 'conversation-info';

    const name = document.createElement('strong');

    name.textContent =
      user.displayName || username;

    const usernameText = document.createElement('span');

    usernameText.textContent = `@${username}`;

    const message = document.createElement('p');

    message.textContent =
      lastMessage.content || 'Henüz mesaj yok.';

    info.append(name, usernameText, message);

    // Okunmamış mesaj sayısı

    const unreadCount = Number(
      conversation.unreadCount
    ) || 0;

    if (unreadCount > 0) {
      const unread = document.createElement('span');

      unread.className = 'conversation-unread';
      unread.textContent = unreadCount;

      info.appendChild(unread);
    }

    item.append(avatar, info);

    const selectConversation = () => {
      activeUsername = username;

      renderConversationList();

      openConversation(username);
    };

    item.addEventListener('click', selectConversation);

    item.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        selectConversation();
      }
    });

    container.appendChild(item);
  });
}


// Arama kutusundaki değer hâlâ bu sorgu mu?
function isCurrentSearch(query) {
  const input = document.querySelector('#conversation-search');

  return (input?.value || '').trim().replace(/^@/, '') === query;
}

async function searchUserInDatabase(username) {
  const results = document.querySelector('#user-search-results');

  if (!results) return;

  const query = String(username || '')
    .trim()
    .replace(/^@/, '');

  results.replaceChildren();

  if (!query) return;

  if (query.length < 3) {
    results.textContent = 'En az 3 karakter girin.';
    return;
  }

  results.textContent = 'Kullanıcı aranıyor...';

  try {
    const user = await getUserProfile(query);

    if (!results.isConnected || !isCurrentSearch(query)) return;

    results.replaceChildren();

    const cleanUsername = String(user.username || query)
      .replace(/^@/, '');

    const currentUser = JSON.parse(
      sessionStorage.getItem('authUser') || 'null'
    );

    if (cleanUsername.toLowerCase() ===
      String(currentUser?.username || '').toLowerCase()) {
      results.textContent = 'Kendinize mesaj gönderemezsiniz.';
      return;
    }

    const result = document.createElement('button');
    result.type = 'button';
    result.className = 'user-search-result';

    const avatar = document.createElement('span');
    avatar.className = 'user-search-avatar';
    avatar.textContent = (
      user.displayName || cleanUsername
    ).charAt(0).toUpperCase();

    const info = document.createElement('span');
    info.className = 'user-search-info';

    const name = document.createElement('strong');
    name.textContent = user.displayName || cleanUsername;

    const handle = document.createElement('small');
    handle.textContent = `@${cleanUsername}`;

    info.append(name, handle);
    result.append(avatar, info);

    result.addEventListener('click', () => {
      activeUsername = cleanUsername;
      openConversation(cleanUsername);
      renderConversationList();
      results.replaceChildren();
    });

    results.appendChild(result);

  } catch {
    if (!results.isConnected || !isCurrentSearch(query)) return;

    results.textContent = 'Kullanıcı bulunamadı.';
  }
}


// =====================================
// BACKEND'DEN SOHBETLERİ GETİR
// =====================================

// Sohbet listesini sessizce yeniler: hata olursa ekrandaki liste kalır,
// arama filtresi ve klavye odağı korunur.
async function refreshConversationList() {
  const conversations = await getConversations();
  const container = document.querySelector('#conversations-list');

  if (!container) return;

  const focusedUsername =
    document.activeElement?.closest?.('.conversation-item')?.dataset.username;

  conversationsCache = conversations;
  conversationsLoaded = true;
  renderConversationList();

  if (focusedUsername) {
    [...container.querySelectorAll('.conversation-item')]
      .find(item => isSameUsername(item.dataset.username, focusedUsername))
      ?.focus();
  }
}

// Mesajlar sayfası açık kaldığı sürece otomatik yenilemeyi çalıştırır.
// Aynı anda yalnızca bir zamanlayıcı çalışır.
function startMessagesPolling() {
  if (messagesPoller?.isRunning) return;

  pollTickCount = 0;

  messagesPoller = createPoller({
    intervalMs: MESSAGE_POLL_INTERVAL_MS,
    isActive: () =>
      window.location.hash === '#messages' &&
      Boolean(document.querySelector('#conversations-list')),
    task: async () => {
      pollTickCount += 1;

      const jobs = [];

      if (refreshActiveConversation) {
        jobs.push(refreshActiveConversation());
      }

      if (pollTickCount % LIST_REFRESH_EVERY_TICKS === 0) {
        jobs.push(refreshConversationList(), refreshNavBadges());
      }

      await Promise.allSettled(jobs);
    }
  });

  messagesPoller.start();
}

export async function loadConversations() {
  const container = document.querySelector(
    '#conversations-list'
  );

  const searchInput = document.querySelector(
    '#conversation-search'
  );

  if (!container) return;

  startMessagesPolling();

  // Profilden gelen sohbet isteğini hemen al; hata olsa da geride kalmasın.
  const usernameToOpen = sessionStorage.getItem('openConversationUsername');
  sessionStorage.removeItem('openConversationUsername');

  if (usernameToOpen) activeUsername = usernameToOpen;

  container.textContent = 'Sohbetler yükleniyor...';

  // Arama kutusu, sohbet listesi yüklenmeden (veya yüklenemese de) çalışsın.
  if (searchInput && searchInput.dataset.bound !== 'true') {
    searchInput.dataset.bound = 'true';

    searchInput.addEventListener('input', () => {
      if (conversationsLoaded) renderConversationList();

      const results = document.querySelector(
        '#user-search-results'
      );

      clearTimeout(userSearchTimeout);

      if (!searchInput.value.trim()) {
        results?.replaceChildren();
        return;
      }

      userSearchTimeout = setTimeout(() => {
        searchUserInDatabase(searchInput.value);
      }, 400);
    });
  }

  try {
    const conversations = await getConversations();

    if (!container.isConnected) return;

    conversationsCache = conversations;
    conversationsLoaded = true;

    renderConversationList();
    // Profil sayfasından gelen sohbeti otomatik aç
    if (usernameToOpen) {
      await openConversation(usernameToOpen);
    }

  } catch (error) {
    if (!container.isConnected) return;

    container.textContent =
      `Sohbetler yüklenemedi: ${error.message}`;
  }
}


// =====================================
// MESAJ GEÇMİŞİNİ GÖSTER
// =====================================

export async function openConversation(username) {
  const panel = document.querySelector(
    '.conversation-panel'
  );

  if (!panel || !username) return;

  panel.replaceChildren();

  panel.dataset.username = username;

  // Sohbet başlığı

  const heading = document.createElement('h2');

  heading.className = 'conversation-header';
  heading.textContent = `@${username}`;

  // Mesaj geçmişi

  const messagesContainer = document.createElement('div');

  messagesContainer.className = 'conversation-messages';

  // Mesaj yazma formu

  const form = document.createElement('form');

  form.className = 'message-composer';

  const textarea = document.createElement('textarea');

  textarea.placeholder = 'Mesajını yaz...';
  textarea.maxLength = 2000; // UTF-16 birimi; asıl 1000 sınırı sunucuda
  textarea.required = true;

  const submitButton = document.createElement('button');

  submitButton.type = 'submit';
  submitButton.className = 'btn btn-primary';
  submitButton.textContent = 'Gönder';

  const status = document.createElement('p');

  status.className = 'message-status';
  status.setAttribute('role', 'status');

  form.append(textarea, submitButton, status);

  panel.append(
    heading,
    messagesContainer,
    form
  );

  // Mesaj geçmişini yükleme

  // silent: otomatik yenileme. "Yükleniyor" yazısı çıkmaz, mesajlar
  // değişmediyse ekran yeniden çizilmez, hata olursa eski mesajlar kalır.
  async function loadMessages({ silent = false } = {}) {
    if (!silent) {
      messagesContainer.textContent =
        'Mesajlar yükleniyor...';
    }

    try {
      const page = await getConversation(username);

      if (
        !panel.isConnected ||
        panel.dataset.username !== username
      ) return;

      const signature = Array.isArray(page?.items)
        ? page.items.map(message => message.id).join(',')
        : '';

      if (silent && messagesContainer.dataset.signature === signature) {
        return;
      }

      messagesContainer.dataset.signature = signature;

      // Kullanıcı en alttaysa yeni mesajla birlikte aşağı kaydır;
      // yukarıda eski mesajları okuyorsa yerini koru.
      const previousScrollTop = messagesContainer.scrollTop;
      const wasAtBottom =
        messagesContainer.scrollHeight -
        messagesContainer.scrollTop -
        messagesContainer.clientHeight < 40;

      conversationsCache
        .filter(item => isSameUsername(item.user?.username, username))
        .forEach(item => { item.unreadCount = 0; });
      renderConversationList();
      refreshNavBadges();

      messagesContainer.replaceChildren();

      const items = Array.isArray(page?.items)
        ? page.items
        : [];

      if (items.length === 0) {
        messagesContainer.textContent =
          'Henüz mesaj bulunmuyor. İlk mesajı gönder.';
        return;
      }

      const currentUser = JSON.parse(
        sessionStorage.getItem('authUser') || 'null'
      );

      // Eskiden yeniye sıralama.

      [...items].reverse().forEach(message => {
        const isMine =
          String(message.senderId) ===
          String(currentUser?.id);

        const bubble = document.createElement('div');

        bubble.className = isMine
          ? 'message-bubble sent'
          : 'message-bubble received';

        const content = document.createElement('p');

        content.textContent = message.content || '';

        const time = document.createElement('time');

        if (message.createdAt) {
          const date = new Date(message.createdAt);

          if (!Number.isNaN(date.getTime())) {
            time.textContent = date.toLocaleString('tr-TR');
          }
        }

        bubble.append(content, time);

        messagesContainer.appendChild(bubble);
      });

      messagesContainer.scrollTop = !silent || wasAtBottom
        ? messagesContainer.scrollHeight
        : previousScrollTop;

    } catch (error) {
      if (!panel.isConnected || silent) return;

      messagesContainer.textContent =
        `Mesajlar yüklenemedi: ${error.message}`;
    }
  }

  // Mesaj gönderme işlemi

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const content = textarea.value.trim();

    if (!content || submitButton.disabled) return;

    submitButton.disabled = true;
    submitButton.textContent = 'Gönderiliyor...';

    status.textContent = '';

    try {
      await sendMessage(username, content);

      if (
        !panel.isConnected ||
        panel.dataset.username !== username
      ) return;

      textarea.value = '';

      status.textContent = 'Mesaj gönderildi.';

      await loadMessages();

      // Son mesajı ve sohbet sırasını güncelle.

      await loadConversations();

    } catch (error) {
      status.textContent =
        `Hata: ${error.message}`;

    } finally {
      if (submitButton.isConnected) {
        submitButton.disabled = false;
        submitButton.textContent = 'Gönder';
      }
    }
  });

  refreshActiveConversation = () => {
    if (
      !panel.isConnected ||
      panel.dataset.username !== username
    ) return Promise.resolve();

    return loadMessages({ silent: true });
  };

  await loadMessages();
}
