import { searchUsers } from '../services/profileService.js';

export const USER_SEARCH_DELAY_MS = 300;

// Avatar: geçerli http/https fotoğraf varsa resim, yoksa görünen adın baş harfi.
function createAvatar(user, displayName) {
  const avatar = document.createElement('span');
  avatar.className = 'search-result-avatar';
  avatar.textContent = displayName.trim().charAt(0).toUpperCase();

  if (user.avatarUrl) {
    try {
      const imageUrl = new URL(user.avatarUrl);

      if (['http:', 'https:'].includes(imageUrl.protocol)) {
        const image = document.createElement('img');
        image.src = imageUrl.href;
        image.alt = '';
        avatar.replaceChildren(image);
      }
    } catch {
      // Geçersiz fotoğraf adresinde harf avatarı kalır.
    }
  }

  return avatar;
}

function createResultLink(user) {
  const username = String(user.username || '').replace(/^@/, '');
  const displayName = user.displayName || username || 'Kullanıcı';

  const link = document.createElement('a');
  link.className = 'search-result';
  link.href = `#profile/${encodeURIComponent(username)}`;
  link.setAttribute('role', 'option');

  const info = document.createElement('span');
  info.className = 'search-result-info';

  const name = document.createElement('strong');
  name.textContent = displayName;

  const handle = document.createElement('span');
  handle.textContent = `@${username}`;

  info.append(name, handle);
  link.append(createAvatar(user, displayName), info);

  return link;
}

function showStatus(results, text) {
  const status = document.createElement('p');
  status.className = 'search-status';
  status.textContent = text;
  results.replaceChildren(status);
  results.hidden = false;
}

// Sağ paneldeki arama kutusunu kullanıcı aramasına bağlar.
// - Yazmayı bıraktıktan 300 ms sonra arar (her tuşta istek atmaz).
// - Eski bir isteğin geç gelen cevabı yeni sonuçların üzerine yazılmaz.
// - Enter ilk sonucun profiline gider, Escape aramayı temizler.
export function bindUserSearch(root = document) {
  const input = root.querySelector('.search-box input');
  const results = root.querySelector('#search-results');

  if (!input || !results) return;

  let timer = null;
  let requestId = 0;

  function clearResults() {
    results.replaceChildren();
    results.hidden = true;
  }

  async function runSearch(query) {
    const currentRequest = ++requestId;
    const isStale = () => currentRequest !== requestId || !results.isConnected;

    showStatus(results, 'Aranıyor...');

    try {
      const users = await searchUsers(query);

      if (isStale()) return;

      if (users.length === 0) {
        showStatus(results, 'Kullanıcı bulunamadı.');
        return;
      }

      results.replaceChildren(...users.map(createResultLink));
      results.hidden = false;
    } catch (error) {
      if (isStale()) return;

      showStatus(results, `Arama yapılamadı: ${error.message}`);
    }
  }

  input.addEventListener('input', () => {
    clearTimeout(timer);

    const query = input.value.trim();

    if (!query || query === '@') {
      requestId++;
      clearResults();
      return;
    }

    timer = setTimeout(() => {
      void runSearch(query);
    }, USER_SEARCH_DELAY_MS);
  });

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      clearTimeout(timer);
      requestId++;
      input.value = '';
      clearResults();
      return;
    }

    if (event.key === 'Enter') {
      const firstResult = results.querySelector('.search-result');

      if (firstResult) {
        event.preventDefault();
        window.location.hash = firstResult.getAttribute('href');
      }
    }
  });
}
