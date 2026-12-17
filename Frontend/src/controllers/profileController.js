// Profil sayfası: profili getirir, sayfayı çizer, parçaları (takip, düzenleme,
// gönderiler) sırayla bağlar ve profil yüklenemezse hatayı gösterir.
import { renderProfilePage, renderProfileShell } from '../pages/ProfilePage.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import { getUserProfile } from '../services/profileService.js';
import { clearSession, getCurrentUser } from '../services/session.js';
import { app } from '../utils/dom.js';
import { setupFollowActions } from './profile/followActions.js';
import { setupProfileEditForm } from './profile/profileEditForm.js';
import { setupProfilePosts } from './profile/profilePosts.js';

export async function loadProfile(username) {
  const currentHash = window.location.hash;

  const currentUser = getCurrentUser();

  const normalizeUsername = (value) =>
    String(value || '').trim().replace(/^@/, '').toLowerCase();

  const isOwnProfile =
    normalizeUsername(currentUser?.username) === normalizeUsername(username);

  app.innerHTML = renderProfileShell(`
    <section class="profile-page">
      <p class="feed-status">Profil yükleniyor...</p>
    </section>
  `, isOwnProfile ? 'profile' : '');

  try {
    // 1. Profil bilgilerini getir
    const profile = await getUserProfile(username);

    if (window.location.hash !== currentHash) return;

    // Profil arayüzünü oluştur
    app.innerHTML = renderProfilePage({ ...profile, isOwnProfile });
    // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
    void refreshNavBadges();

    // Parçaların ortak bilgisi; profil kaydedilince context.profile güncellenir.
    const context = {
      username,
      profile: { ...profile, isOwnProfile },
      isOwnProfile,
      currentHash
    };

    setupFollowActions(app, context);
    setupMessageButton(app, context);

    if (!isOwnProfile) {
      app.querySelector('#edit-profile-button')?.remove();
      app.querySelector('#logout-button')?.remove();
      app.querySelector('#profile-edit-form')?.remove();
    }

    setupLogoutButton(app);

    // 2. Profil düzenleme formu ve fotoğraf yükleme
    setupProfileEditForm(app, context);

    // 3. Profil gönderilerini sayfalı yükle
    await setupProfilePosts(app, context);

  } catch (error) {
    if (window.location.hash !== currentHash) return;

    showProfileError(error, isOwnProfile);
  }
}

// Mesaj yaz butonu: bu kullanıcıyla sohbeti mesajlar sayfasında açar.
function setupMessageButton(container, { username }) {
  container.querySelector('#message-user-button')?.addEventListener('click', () => {
    sessionStorage.setItem('openConversationUsername', username);
    window.location.hash = '#messages';
  });
}

// Hesaptan çıkış: oturumu temizle, giriş ekranına dön
function setupLogoutButton(container) {
  container.querySelector('#logout-button')?.addEventListener('click', () => {
    clearSession();
    window.location.hash = '#login';
  });
}

function showProfileError(error, isOwnProfile) {
  const postsContainer = app.querySelector('.profile-posts');

  if (postsContainer) {
    postsContainer.textContent =
      `Gönderiler yüklenemedi: ${error.message}`;
    return;
  }

  // Profil hiç yüklenemedi: sol menü yerinde kalır, mesaj yalnızca
  // profil alanında gösterilir.
  let profileSection = app.querySelector('.profile-page');

  if (!profileSection) {
    app.innerHTML = renderProfileShell(
      '<section class="profile-page"></section>',
      isOwnProfile ? 'profile' : ''
    );
    profileSection = app.querySelector('.profile-page');
  }

  const status = document.createElement('p');
  status.className = 'feed-status';
  status.textContent = error.status === 404
    ? 'Bu kullanıcı bulunamadı.'
    : 'Profil yüklenemedi. Lütfen daha sonra tekrar deneyin.';

  profileSection.replaceChildren(status);
}
