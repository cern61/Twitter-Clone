import { renderSidebar } from '../components/Sidebar.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/Toast.js';
import { formatRelativeTime, getSafeImageUrl } from '../utils/format.js';
import { createPaginatedList } from '../utils/paginatedList.js';

export { formatRelativeTime };
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '../services/notificationService.js';

// Bildirimlerin sayfa sayfa yükleme durumu (bkz. getNotificationsList).
let notificationsList = null;

// Bildirim türüne göre simge ve açıklama.
const NOTIFICATION_TYPES = {
  like: { icon: 'heart', text: 'gönderini beğendi' },
  reply: { icon: 'reply', text: 'gönderine yanıt verdi' },
  follow: { icon: 'userPlus', text: 'seni takip etmeye başladı' }
};

// =====================================
// YARDIMCI FONKSİYONLAR
// =====================================

export function describeNotification(type) {
  return NOTIFICATION_TYPES[type] ?? { icon: 'bell', text: 'yeni bir etkileşimde bulundu' };
}

// Bildirime tıklanınca gidilecek adres.
// Takip -> takip edenin profili; beğeni/yanıt -> gönderinin bulunduğu kendi profilin.
export function getNotificationTarget(notification) {
  const actorUsername = String(notification?.actor?.username || '').replace(/^@/, '');

  if (notification?.type === 'follow' && actorUsername) {
    return `#profile/${encodeURIComponent(actorUsername)}`;
  }

  return '#profile';
}

function createAvatar(user) {
  const avatar = document.createElement('div');
  avatar.className = 'notification-avatar';

  const name = user?.displayName || user?.username || 'K';

  // Geçersiz veya http(s) olmayan adreste harf avatarı gösterilir.
  const imageUrl = getSafeImageUrl(user?.avatarUrl);

  if (imageUrl) {
    const image = document.createElement('img');
    image.src = imageUrl;
    image.alt = name;
    avatar.appendChild(image);
  }

  if (!avatar.hasChildNodes()) {
    avatar.textContent = name.trim().charAt(0).toUpperCase();
  }

  return avatar;
}

// Tek bir bildirimin DOM elemanı (XSS'e karşı yalnızca textContent kullanılır).
export function createNotificationItem(notification) {
  const { icon: iconName, text } = describeNotification(notification.type);
  const actor = notification.actor ?? {};
  const actorUsername = String(actor.username || '').replace(/^@/, '');
  const isUnread = !notification.readAt;

  const item = document.createElement('article');
  // Tür sınıf adına yalnızca bilinen bir değerse eklenir (sunucu verisi sınıf ekleyemesin).
  item.className = Object.hasOwn(NOTIFICATION_TYPES, notification.type)
    ? `notification-item notification-${notification.type}`
    : 'notification-item';
  item.dataset.notificationId = notification.id;
  item.dataset.target = getNotificationTarget(notification);
  item.setAttribute('role', 'link');
  item.setAttribute('tabindex', '0');

  if (isUnread) {
    item.classList.add('is-unread');
  }

  // Sol: tür simgesi
  const iconElement = document.createElement('div');
  iconElement.className = 'notification-icon';
  iconElement.setAttribute('aria-hidden', 'true');
  // Sabit SVG metni (kullanıcı verisi içermez).
  iconElement.innerHTML = icon(iconName);

  // Sağ: avatar, metin, gönderi özeti
  const body = document.createElement('div');
  body.className = 'notification-body';

  const header = document.createElement('div');
  header.className = 'notification-header';

  const time = document.createElement('time');
  time.className = 'notification-time';
  time.dateTime = notification.createdAt || '';
  time.textContent = formatRelativeTime(notification.createdAt);

  if (notification.createdAt) {
    const fullDate = new Date(notification.createdAt);

    if (!Number.isNaN(fullDate.getTime())) {
      time.title = fullDate.toLocaleString('tr-TR');
    }
  }

  header.append(createAvatar(actor), time);

  const message = document.createElement('p');
  message.className = 'notification-text';

  const actorLink = document.createElement('a');
  actorLink.className = 'notification-actor';
  actorLink.href = `#profile/${encodeURIComponent(actorUsername)}`;
  actorLink.textContent = actor.displayName || actorUsername || 'Kullanıcı';

  message.append(actorLink, ` ${text}`);

  body.append(header, message);

  // Beğeni ve yanıtta ilgili gönderinin özeti
  if (notification.tweetId && notification.type !== 'follow') {
    const snippet = document.createElement('p');
    snippet.className = 'notification-snippet';

    if (notification.tweetDeleted) {
      snippet.classList.add('is-deleted');
      snippet.textContent = 'Bu gönderi silindi.';
    } else {
      snippet.textContent = notification.tweetContent || '';
    }

    if (snippet.textContent) {
      body.appendChild(snippet);
    }
  }

  if (isUnread) {
    const dot = document.createElement('span');
    dot.className = 'notification-unread-dot';
    dot.setAttribute('aria-label', 'Okunmadı');
    item.appendChild(dot);
  }

  item.prepend(iconElement);
  item.appendChild(body);

  return item;
}

// =====================================
// SAYFA
// =====================================

export function renderNotificationsPage() {
  return `
    <div class="app-layout">

      ${renderSidebar('notifications')}

      <main class="feed notifications-page">

        <header class="feed-header notifications-header">
          <div>
            <h1>Bildirimler</h1>
            <p class="feed-subtitle">Beğeniler, yanıtlar ve yeni takipçiler</p>
          </div>

          <button
            type="button"
            id="mark-all-notifications"
            class="btn btn-outline btn-sm mark-all-button"
            hidden
          >
            Tümünü okundu işaretle
          </button>
        </header>

        <section
          id="notifications-list"
          class="notifications-list"
          aria-live="polite"
        >
          <p class="feed-status">Bildirimler yükleniyor...</p>
        </section>

        <button
          type="button"
          id="load-more-notifications"
          class="load-more-button"
          hidden
        >
          Daha Fazla Bildirim Yükle
        </button>

      </main>

    </div>
  `;
}

function updateMarkAllButton() {
  const button = document.querySelector('#mark-all-notifications');

  if (!button) return;

  button.hidden = !document.querySelector('.notification-item.is-unread');
}

function markItemAsRead(item) {
  item.classList.remove('is-unread');
  item.querySelector('.notification-unread-dot')?.remove();
}

// Listede zaten olan bildirimleri çıkarır (aynı bildirim iki kez eklenmesin).
function filterNewNotifications(items, list) {
  const existingIds = new Set(
    [...list.querySelectorAll('.notification-item')]
      .map(item => item.dataset.notificationId)
  );

  return items.filter(notification => !existingIds.has(String(notification.id)));
}

function showNotificationsEmpty(list) {
  const empty = document.createElement('div');
  empty.className = 'feed-status notifications-empty';

  const title = document.createElement('strong');
  title.textContent = 'Henüz bildirim yok';

  const description = document.createElement('p');
  description.textContent =
    'Biri seni takip ettiğinde, gönderini beğendiğinde veya yanıtladığında burada göreceksin.';

  empty.append(title, description);
  list.appendChild(empty);
}

// Bildirim listesi. Sayfa yeniden çizildiyse (yeni #notifications-list) yeni bir liste
// oluşturulur; böylece cursor baştan başlar ve eski istekler yok sayılır.
function getNotificationsList(list) {
  if (notificationsList?.container !== list) {
    notificationsList = createPaginatedList({
      container: list,
      moreButton: document.querySelector('#load-more-notifications'),
      fetchPage: getNotifications,
      filterItems: filterNewNotifications,
      renderItems: items => items.forEach(notification => {
        list.appendChild(createNotificationItem(notification));
      }),
      itemSelector: '.notification-item',
      renderEmpty: showNotificationsEmpty,
      renderLoading: target => { target.textContent = 'Bildirimler yükleniyor...'; },
      errorPrefix: 'Bildirimler yüklenemedi',
      moreButtonText: 'Daha Fazla Bildirim Yükle',
      onLoaded: updateMarkAllButton
    });
  }

  return notificationsList;
}

// Bildirimleri backend'den yükler.
export async function loadNotifications(loadMore = false) {
  const list = document.querySelector('#notifications-list');

  if (!list) return;

  await getNotificationsList(list).load(loadMore);
}

// Sayfa olaylarını bağlar ve ilk yüklemeyi yapar.
export function initNotificationsPage() {
  const list = document.querySelector('#notifications-list');
  const moreButton = document.querySelector('#load-more-notifications');
  const markAllButton = document.querySelector('#mark-all-notifications');

  if (!list) return;

  moreButton?.addEventListener('click', () => {
    // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
    void loadNotifications(true);
  });

  markAllButton?.addEventListener('click', async () => {
    markAllButton.disabled = true;

    try {
      await markAllNotificationsRead();

      list.querySelectorAll('.notification-item.is-unread')
        .forEach(markItemAsRead);

      updateMarkAllButton();
      void refreshNavBadges();

    } catch (error) {
      showToast(error.message, { type: 'error' });

    } finally {
      if (markAllButton.isConnected) {
        markAllButton.disabled = false;
      }
    }
  });

  // Bildirime tıklayınca okundu işaretle ve ilgili sayfaya git.
  const openNotification = async (item, event) => {
    // Kullanıcı adına tıklanırsa bağlantı kendi işini yapsın.
    const clickedActorLink = event?.target instanceof Element &&
      event.target.closest('.notification-actor');

    if (item.classList.contains('is-unread')) {
      markItemAsRead(item);
      updateMarkAllButton();

      try {
        await markNotificationRead(item.dataset.notificationId);
        void refreshNavBadges();
      } catch {
        // Okundu işareti başarısız olsa da gezinme engellenmez.
      }
    }

    if (!clickedActorLink && item.dataset.target) {
      window.location.hash = item.dataset.target;
    }
  };

  list.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;

    const item = event.target.closest('.notification-item');

    if (item) void openNotification(item, event);
  });

  list.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (!(event.target instanceof Element)) return;

    const item = event.target.closest('.notification-item');

    if (item && event.target === item) {
      event.preventDefault();
      void openNotification(item, event);
    }
  });

  void loadNotifications();
}
