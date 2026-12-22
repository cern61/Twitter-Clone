// Mesajlar sayfasının parçalarını (sohbet listesi, arama, sohbet görünümü) birbirine
// bağlar; sohbetleri yükler ve sayfa açıkken otomatik yenilemeyi çalıştırır.
import { refreshNavBadges } from '../components/NavBadges.js';
import { renderConversationList } from '../components/messages/ConversationList.js';
import { bindUserSearch } from '../components/messages/UserSearch.js';
import { openConversation } from '../components/messages/ChatView.js';
import { getConversations } from '../services/messageService.js';
import { createPoller } from '../utils/poller.js';
import { isSameUsername } from '../utils/format.js';
import { messagesState } from './messagesState.js';

// Otomatik yenileme: açık sohbet her turda (5 sn),
// sohbet listesi ve menü rozetleri her 3 turda bir (15 sn) yenilenir.
const MESSAGE_POLL_INTERVAL_MS = 5000;
const LIST_REFRESH_EVERY_TICKS = 3;

// Sohbet listesini, seçim davranışıyla birlikte yeniden çizer.
function renderList() {
  renderConversationList({ onSelect: selectConversation });
}

// Listeden sohbet seçildi: önce vurguyu güncelle, sonra sohbeti aç.
function selectConversation(username) {
  messagesState.activeUsername = username;

  renderList();

  // openConversation hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
  void openChat(username);
}

// Aramadan kullanıcı seçildi: sohbeti aç, sonra listeyi güncelle.
function selectSearchedUser(username) {
  messagesState.activeUsername = username;
  // openConversation hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
  void openChat(username);
  renderList();
}

function openChat(username) {
  return openConversation(username, {
    onMessagesLoaded: markConversationRead,
    // Son mesajı ve sohbet sırasını güncelle.
    onMessageSent: loadConversations
  });
}

// Açılan sohbetin okunmamış sayısını sıfırlar; listeyi ve rozetleri günceller.
function markConversationRead(username) {
  messagesState.conversations
    .filter(item => isSameUsername(item.user?.username, username))
    .forEach(item => { item.unreadCount = 0; });
  renderList();
  // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
  void refreshNavBadges();
}

// Sohbet listesini sessizce yeniler: hata olursa ekrandaki liste kalır,
// arama filtresi ve klavye odağı korunur.
async function refreshConversationList() {
  const conversations = await getConversations();
  const container = document.querySelector('#conversations-list');

  if (!container) return;

  const focusedUsername =
    document.activeElement?.closest?.('.conversation-item')?.dataset.username;

  messagesState.conversations = conversations;
  messagesState.conversationsLoaded = true;
  renderList();

  if (focusedUsername) {
    [...container.querySelectorAll('.conversation-item')]
      .find(item => isSameUsername(item.dataset.username, focusedUsername))
      ?.focus();
  }
}

// Mesajlar sayfası açık kaldığı sürece otomatik yenilemeyi çalıştırır.
// Aynı anda yalnızca bir zamanlayıcı çalışır.
function startMessagesPolling() {
  if (messagesState.poller?.isRunning) return;

  messagesState.pollTickCount = 0;

  messagesState.poller = createPoller({
    intervalMs: MESSAGE_POLL_INTERVAL_MS,
    isActive: () =>
      window.location.hash === '#messages' &&
      Boolean(document.querySelector('#conversations-list')),
    task: async () => {
      messagesState.pollTickCount += 1;

      const jobs = [];

      if (messagesState.refreshActiveConversation) {
        jobs.push(messagesState.refreshActiveConversation());
      }

      if (messagesState.pollTickCount % LIST_REFRESH_EVERY_TICKS === 0) {
        jobs.push(refreshConversationList(), refreshNavBadges());
      }

      await Promise.allSettled(jobs);
    }
  });

  messagesState.poller.start();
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

  if (usernameToOpen) messagesState.activeUsername = usernameToOpen;

  container.textContent = 'Sohbetler yükleniyor...';

  // Arama kutusu, sohbet listesi yüklenmeden (veya yüklenemese de) çalışsın.
  bindUserSearch(searchInput, {
    onInput: () => {
      if (messagesState.conversationsLoaded) renderList();
    },
    onSelectUser: selectSearchedUser
  });

  try {
    const conversations = await getConversations();

    if (!container.isConnected) return;

    messagesState.conversations = conversations;
    messagesState.conversationsLoaded = true;

    renderList();
    // Profil sayfasından gelen sohbeti otomatik aç
    if (usernameToOpen) {
      await openChat(usernameToOpen);
    }

  } catch (error) {
    if (!container.isConnected) return;

    container.textContent =
      `Sohbetler yüklenemedi: ${error.message}`;
  }
}
