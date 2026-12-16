import { getUnreadNotificationCount } from '../services/notificationService.js';
import { getUnreadMessageCount } from '../services/messageService.js';
import { createPoller } from '../utils/poller.js';
import { isLoggedIn } from '../services/session.js';

// Rozetler her sayfada bu aralıkla yenilenir.
export const NAV_BADGE_POLL_INTERVAL_MS = 30000;

let navBadgePoller = null;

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
  if (!isLoggedIn()) return;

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

// Menü rozetlerini 30 saniyede bir yeniler (uygulama açılırken bir kez başlatılır).
// - Giriş yapılmamışsa veya sayfada menü yoksa (giriş/kayıt) istek atmaz.
// - Mesajlar sayfasında atlanır; orada rozetler zaten 15 sn'de bir yenilenir.
// - Sekme gizliyken durur, sekmeye dönülünce hemen yenilenir.
export function startNavBadgePolling() {
  if (navBadgePoller?.isRunning) return navBadgePoller;

  navBadgePoller = createPoller({
    intervalMs: NAV_BADGE_POLL_INTERVAL_MS,
    task: async () => {
      if (!isLoggedIn()) return;
      if (!document.querySelector('.sidebar')) return;
      if (window.location.hash === '#messages') return;

      await refreshNavBadges();
    }
  });

  navBadgePoller.start();

  return navBadgePoller;
}
