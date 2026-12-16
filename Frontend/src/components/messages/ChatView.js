// Seçilen sohbeti sağ panelde açar: başlık, mesaj geçmişi ve yazma formu.
// Mesajlar yüklenince onMessagesLoaded(username), mesaj gönderilince onMessageSent() çağrılır.
import { getConversation } from '../../services/messageService.js';
import { getCurrentUser } from '../../services/session.js';
import { messagesState } from '../../controllers/messagesState.js';
import { createMessageComposer } from './MessageComposer.js';

export async function openConversation(username, { onMessagesLoaded, onMessageSent } = {}) {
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

  // Mesaj yazma formu: gönderince geçmişi, sonra son mesajı ve sohbet sırasını güncelle.

  const form = createMessageComposer({
    username,
    panel,
    onSent: async () => {
      await loadMessages();
      await onMessageSent?.();
    }
  });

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

      onMessagesLoaded?.(username);

      messagesContainer.replaceChildren();

      const items = Array.isArray(page?.items)
        ? page.items
        : [];

      if (items.length === 0) {
        messagesContainer.textContent =
          'Henüz mesaj bulunmuyor. İlk mesajı gönder.';
        return;
      }

      const currentUser = getCurrentUser();

      // Eskiden yeniye sıralama.

      [...items].reverse().forEach(message => {
        messagesContainer.appendChild(renderMessageBubble(message, currentUser));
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

  messagesState.refreshActiveConversation = () => {
    if (
      !panel.isConnected ||
      panel.dataset.username !== username
    ) return Promise.resolve();

    return loadMessages({ silent: true });
  };

  await loadMessages();
}

// Tek bir mesaj balonu: kendi mesajın sağda (sent), karşı tarafınki solda (received).
function renderMessageBubble(message, currentUser) {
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

  return bubble;
}
