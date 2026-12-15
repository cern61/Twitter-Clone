import { renderSidebar } from '../components/Sidebar.js';
import { icon } from '../components/icons.js';

// Profil içeriğini sol menülü ortak yerleşime yerleştirir.
export function renderProfileShell(content, activePage = '') {
  return `
    <div class="app-layout">
      ${renderSidebar(activePage)}
      <main class="feed">
        ${content}
      </main>
    </div>
  `;
}

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };

    return entities[character];
  });
}

function getSafeURL(value) {
  if (!value) return '';

  try {
    const url = new URL(value);

    return ['http:', 'https:'].includes(url.protocol)
      ? url.href
      : '';
  } catch {
    return '';
  }
}

export function renderProfilePage(profile = {}) {
  const displayName = profile.displayName || 'Kullanıcı';
  const username = (profile.username || 'kullanici').replace(/^@/, '');
  const avatar = displayName.trim().charAt(0).toUpperCase() || 'K';

  const tweetCount = Math.max(0, Number(profile.tweetCount) || 0);
  const followerCount = Math.max(0, Number(profile.followerCount) || 0);
  const followingCount = Math.max(0, Number(profile.followingCount) || 0);

  const websiteURL = getSafeURL(profile.website);
  const avatarURL = getSafeURL(profile.avatarUrl);

  const avatarHTML = avatarURL
    ? `<img src="${escapeHTML(avatarURL)}" alt="${escapeHTML(displayName)}">`
    : escapeHTML(avatar);

  const websiteHTML = websiteURL
    ? `
      <span class="profile-meta-item profile-website">
        ${icon('link')}
        <a href="${escapeHTML(websiteURL)}"
           target="_blank"
           rel="noopener noreferrer">${escapeHTML(websiteURL.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>
      </span>
    `
    : '';

  const joinedDate = new Date(profile.createdAt);
  const joinedHTML = Number.isNaN(joinedDate.getTime())
    ? ''
    : `
      <span class="profile-meta-item">
        ${icon('calendar')}
        ${escapeHTML(joinedDate.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' }))} tarihinde katıldı
      </span>
    `;

  return renderProfileShell(`
    <section class="profile-page">

      <header class="profile-header">
        <a href="#home" class="icon-button profile-back" aria-label="Ana sayfaya dön">${icon('arrowLeft')}</a>
        <div>
          <h1>${escapeHTML(displayName)}</h1>
          <p>${tweetCount} gönderi</p>
        </div>
      </header>

      <div class="profile-cover"></div>

      <section class="profile-details">

        <div class="profile-avatar">
          ${avatarHTML}
        </div>

        <div class="profile-actions">
          ${
            profile.isOwnProfile
              ? `
                <button type="button" id="edit-profile-button" class="btn btn-outline">
                  Profili Düzenle
                </button>

                <button type="button" id="logout-button" class="btn btn-danger-outline">
                  ${icon('logout')}
                  Çıkış Yap
                </button>
              `
              : `
                <button
                  type="button"
                  id="message-user-button"
                  class="icon-button icon-button-outline"
                  aria-label="Mesaj yaz"
                  title="Mesaj yaz"
                  data-username="${escapeHTML(username)}"
                >
                  ${icon('mail')}
                </button>

                <button
                  type="button"
                  id="follow-user-button"
                  class="btn ${profile.isFollowing ? 'btn-outline' : 'btn-light'}"
                  data-following="${Boolean(profile.isFollowing)}"
                >
                  ${profile.isFollowing ? 'Takibi Bırak' : 'Takip Et'}
                </button>
              `
          }
        </div>

        <h2>${escapeHTML(displayName)}</h2>

        <p class="profile-username">
          @${escapeHTML(username)}
        </p>

        <p class="profile-bio${profile.bio ? '' : ' is-empty'}">${escapeHTML(profile.bio || 'Henüz biyografi eklenmemiş.')}</p>

        <div class="profile-meta">
          ${
            profile.location
              ? `
                <span class="profile-meta-item profile-location">
                  ${icon('pin')}
                  ${escapeHTML(profile.location)}
                </span>
              `
              : ''
          }
          ${websiteHTML}
          ${joinedHTML}
        </div>

        <div class="profile-stats">
          <span class="profile-stat">
            <strong id="profile-tweet-count">${tweetCount}</strong> Gönderi
          </span>

          <button
            type="button"
            class="profile-stat-button"
            data-profile-list="following"
          >
            <strong>${followingCount}</strong> Takip edilen
          </button>

          <button
            type="button"
            class="profile-stat-button"
            data-profile-list="followers"
          >
            <strong id="profile-follower-count">${followerCount}</strong> Takipçi
          </button>
        </div>

        <section
          id="profile-relations"
          class="profile-relations"
          hidden
          aria-live="polite"
        ></section>

      </section>

      <form id="profile-edit-form" class="profile-edit-form" hidden>

        <h2>Profili Düzenle</h2>

        <input
          type="hidden"
          name="avatarUrl"
          value="${escapeHTML(profile.avatarUrl || '')}"
        >

        <div class="form-group">
          <label for="edit-display-name">Görünen Ad</label>
          <input
            type="text"
            id="edit-display-name"
            name="displayName"
            value="${escapeHTML(displayName)}"
            maxlength="50"
            required
          >
        </div>

        <div class="form-group">
          <label for="edit-bio">Biyografi</label>
          <textarea
            id="edit-bio"
            name="bio"
            maxlength="160"
            rows="3"
          >${escapeHTML(profile.bio || '')}</textarea>
        </div>

        <div class="form-group">
          <label for="edit-location">Konum</label>
          <input
            type="text"
            id="edit-location"
            name="location"
            value="${escapeHTML(profile.location || '')}"
            maxlength="30"
          >
        </div>

        <div class="form-group">
          <label for="edit-website">Web Sitesi</label>
          <input
            type="url"
            id="edit-website"
            name="website"
            value="${escapeHTML(profile.website || '')}"
            maxlength="100"
            placeholder="https://example.com"
          >
        </div>

        <div class="form-group">
          <label for="edit-avatar-file">Profil Fotoğrafı</label>

          <input
            type="file"
            id="edit-avatar-file"
            accept="image/jpeg,image/png,image/webp"
          >

          <small>
            JPEG, PNG veya WebP. Maksimum 4 MB.
          </small>
          <p id="avatar-upload-message" aria-live="polite"></p>
        </div>

        <div class="profile-edit-actions">
          <button type="submit" id="save-profile-button" class="btn btn-primary">
            Kaydet
          </button>

          <button type="button" id="cancel-profile-edit" class="btn btn-outline">
            İptal
          </button>
        </div>

        <p id="profile-edit-message" aria-live="polite"></p>

      </form>

      <nav class="profile-tabs">
        <span class="profile-tab active">Gönderiler</span>
      </nav>

      <section class="profile-posts">
        <p class="feed-status">
          Bu kullanıcının gönderileri yükleniyor...
        </p>
      </section>

      <button
        type="button"
        id="load-more-profile-tweets"
        class="load-more-button"
        hidden
      >
        Daha Fazla Gönderi Yükle
      </button>

    </section>
  `, profile.isOwnProfile ? 'profile' : '');
}