import { getUnreadNotificationCount } from '../services/notificationService.js';
import { getUnreadMessageCount } from '../services/messageService.js';

// Menüdeki bir bağlantıya okunmamış sayısı rozeti koyar (0 ise kaldırır).
export function setNavBadge(href, count) {
  const link = document.querySelector(`.sidebar .nav-item[href="${href}"]`);

  if (!link) return;

  let badge = link.querySelector('.nav-badge');
  const safeCount = Math.max(0, Number(count) || 0);

  if (safeCount === 0) {
    badge?.remove();
    return;
  }

  if (!badge) {
    badge = document.createElement('span');
    badge.className = 'nav-badge';
    link.appendChild(badge);
  }

  badge.textContent = safeCount > 99 ? '99+' : String(safeCount);
  badge.setAttribute('aria-label', `${safeCount} okunmamış`);
}

// Bildirim ve mesaj rozetlerini backend'den günceller.
// Rozet yüklenemese de sayfa çalışmaya devam eder.
export async function refreshNavBadges() {
  if (!sessionStorage.getItem('authToken')) return;

  const [notifications, messages] = await Promise.allSettled([
    getUnreadNotificationCount(),
    getUnreadMessageCount()
  ]);

  if (notifications.status === 'fulfilled') {
    setNavBadge('#notifications', notifications.value);
  }

  if (messages.status === 'fulfilled') {
    setNavBadge('#messages', messages.value?.count);
  }
}
