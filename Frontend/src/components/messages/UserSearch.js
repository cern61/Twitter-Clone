// Sohbet listesinin üstündeki arama kutusu: yazarken listeyi süzer, 400 ms
// gecikmeyle veritabanında kullanıcı arar. Kullanıcı seçilince onSelectUser çağrılır.
import { getUserProfile } from '../../services/profileService.js';
import { getCurrentUser } from '../../services/session.js';
import { messagesState } from '../../controllers/messagesState.js';

// Arama kutusuna bir kez dinleyici bağlar.
// onInput: her tuşta (sohbet listesini süzmek için) çağrılır.
export function bindUserSearch(searchInput, { onInput, onSelectUser }) {
  if (!searchInput || searchInput.dataset.bound === 'true') return;

  searchInput.dataset.bound = 'true';

  searchInput.addEventListener('input', () => {
    onInput?.();

    const results = document.querySelector(
      '#user-search-results'
    );

    clearTimeout(messagesState.userSearchTimeout);

    if (!searchInput.value.trim()) {
      results?.replaceChildren();
      return;
    }

    messagesState.userSearchTimeout = setTimeout(() => {
      // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
      void searchUserInDatabase(searchInput.value, onSelectUser);
    }, 400);
  });
}

// Arama kutusundaki değer hâlâ bu sorgu mu?
function isCurrentSearch(query) {
  const input = document.querySelector('#conversation-search');

  return (input?.value || '').trim().replace(/^@/, '') === query;
}

export async function searchUserInDatabase(username, onSelectUser) {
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

    const currentUser = getCurrentUser();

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
      onSelectUser?.(cleanUsername);
      results.replaceChildren();
    });

    results.appendChild(result);

  } catch {
    if (!results.isConnected || !isCurrentSearch(query)) return;

    results.textContent = 'Kullanıcı bulunamadı.';
  }
}
