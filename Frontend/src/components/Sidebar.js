import { brandMark, icon } from './icons.js';
import { escapeHTML, getSafeImageUrl } from '../utils/format.js';
import { getCurrentUser } from '../services/session.js';

const NAV_ITEMS = [
  { page: 'home', href: '#home', label: 'Ana Sayfa', icon: 'home' },
  { page: 'notifications', href: '#notifications', label: 'Bildirimler', icon: 'bell' },
  { page: 'messages', href: '#messages', label: 'Mesajlar', icon: 'mail' },
  { page: 'profile', href: '#profile', label: 'Profil', icon: 'user' }
];

// Menünün altındaki oturum kullanıcısı kartı.
function renderUserCard() {
  const user = getCurrentUser();

  if (!user?.username) return '';

  const username = String(user.username).replace(/^@/, '');
  const displayName = user.displayName || username;
  const avatarUrl = getSafeImageUrl(user.avatarUrl);
  const avatar = avatarUrl
    ? `<img src="${escapeHTML(avatarUrl)}" alt="">`
    : escapeHTML(displayName.trim().charAt(0).toUpperCase());

  return `
      <a href="#profile" class="sidebar-user" aria-label="Profilin: ${escapeHTML(displayName)}">
        <span class="avatar avatar-sm">${avatar}</span>
        <span class="sidebar-user-info">
          <strong>${escapeHTML(displayName)}</strong>
          <span>@${escapeHTML(username)}</span>
        </span>
      </a>`;
}

// activePage: menüde vurgulanacak sayfa (home, messages, ...).
export function renderSidebar(activePage = 'home') {
  const links = NAV_ITEMS.map(item => {
    const isActive = item.page === activePage;

    return `
        <a href="${item.href}" class="nav-item${isActive ? ' active' : ''}"${isActive ? ' aria-current="page"' : ''} title="${item.label}">
          <span class="nav-icon">${icon(item.icon)}</span>
          <span class="nav-label">${item.label}</span>
        </a>`;
  }).join('\n');

  return `
    <aside class="sidebar">

      <a href="#home" class="brand" aria-label="Twitter Clone ana sayfa">
        ${brandMark()}
        <span class="brand-name">Twitter Clone</span>
      </a>

      <nav class="navigation" aria-label="Ana menü">
${links}
      </nav>

      <button class="post-button" type="button" aria-label="Gönderi oluştur">
        ${icon('plus', 'icon post-button-icon')}
        <span class="post-button-label">Gönderi Oluştur</span>
      </button>
${renderUserCard()}
    </aside>
  `;
}
