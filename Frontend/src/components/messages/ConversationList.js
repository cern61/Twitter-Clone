// Mesajlar sayfasındaki sohbet listesini çizer; arama kutusundaki metne göre süzer.
// Bir sohbet seçilince onSelect(username) çağrılır.
import { messagesState } from '../../controllers/messagesState.js';
import { isSameUsername } from '../../utils/format.js';

export function renderConversationList({ onSelect } = {}) {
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

  const filteredConversations = messagesState.conversations.filter(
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
    const item = renderConversationItem(conversation, onSelect);

    if (item) container.appendChild(item);
  });
}

// Listedeki tek bir sohbet satırı (kullanıcı adı yoksa null).
function renderConversationItem(conversation, onSelect) {
  const user = conversation.user ?? {};
  const lastMessage = conversation.lastMessage ?? {};

  const username = String(user.username || '')
    .trim()
    .replace(/^@/, '');

  if (!username) return null;

  const item = document.createElement('article');

  item.className = 'conversation-item';
  item.dataset.username = username;
  item.setAttribute('role', 'button');
  item.setAttribute('tabindex', '0');

  if (isSameUsername(username, messagesState.activeUsername)) {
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

  const selectConversation = () => onSelect?.(username);

  item.addEventListener('click', selectConversation);

  item.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      selectConversation();
    }
  });

  return item;
}
