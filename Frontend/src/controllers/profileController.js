import { renderProfilePage, renderProfileShell } from '../pages/ProfilePage.js';
import { refreshNavBadges } from '../components/NavBadges.js';
import {
  getUserProfile,
  getUserTweets,
  updateMyProfile,
  uploadAvatar,
  validateAvatarFile,
  followUser,
  unfollowUser,
  getUserFollowers,
  getUserFollowing
} from '../services/profileService.js';
import { clearSession } from '../services/session.js';
import { renderTweetList, filterVisibleTweets } from '../components/TweetList.js';
import { app } from '../utils/dom.js';
import { showToast } from '../components/Toast.js';

export async function loadProfile(username) {
  const currentHash = window.location.hash;

  const currentUser = JSON.parse(
    sessionStorage.getItem('authUser') || 'null'
  );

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
    refreshNavBadges();

    const followButton = app.querySelector('#follow-user-button');

    followButton?.addEventListener('click', async () => {
      const isFollowing =
        followButton.dataset.following === 'true';

      followButton.disabled = true;
      followButton.textContent = 'İşlem yapılıyor...';

      try {
        if (isFollowing) {
          await unfollowUser(username);
        } else {
          await followUser(username);
        }

        const newFollowing = !isFollowing;

        followButton.dataset.following = String(newFollowing);
        followButton.classList.toggle('btn-outline', newFollowing);
        followButton.classList.toggle('btn-light', !newFollowing);
        followButton.textContent = newFollowing
          ? 'Takibi Bırak'
          : 'Takip Et';

        const followerCountElement =
          app.querySelector('#profile-follower-count');

        if (followerCountElement) {
          const count = Number(followerCountElement.textContent) || 0;

          followerCountElement.textContent = String(
            Math.max(0, count + (newFollowing ? 1 : -1))
          );
        }

      } catch (error) {
        showToast(error.message, { type: 'error' });

        followButton.textContent = isFollowing
          ? 'Takibi Bırak'
          : 'Takip Et';

      } finally {
        if (followButton.isConnected) {
          followButton.disabled = false;
        }
      }
    });
    // Mesaj yaz butonu
    const messageButton = app.querySelector('#message-user-button');

    messageButton?.addEventListener('click', () => {
      sessionStorage.setItem('openConversationUsername', username);
      window.location.hash = '#messages';
    });
    // Takipçi ve takip edilen listeleri
    const relationsContainer = app.querySelector('#profile-relations');
    const relationButtons = app.querySelectorAll('[data-profile-list]');

    relationButtons.forEach((button) => {
      button.addEventListener('click', async () => {
        if (!relationsContainer) return;

        const listType = button.dataset.profileList;
        const isFollowers = listType === 'followers';

        const title = isFollowers
          ? 'Takipçiler'
          : 'Takip edilenler';

        relationsContainer.hidden = false;
        relationsContainer.replaceChildren();

        const heading = document.createElement('h3');
        heading.textContent = title;

        const status = document.createElement('p');
        status.textContent = 'Liste yükleniyor...';

        relationsContainer.append(heading, status);

        relationButtons.forEach((item) => {
          item.disabled = true;
        });

        try {
          const users = isFollowers
            ? await getUserFollowers(username)
            : await getUserFollowing(username);

          if (!relationsContainer.isConnected ||
            window.location.hash !== currentHash) return;

          relationsContainer.replaceChildren();
          relationsContainer.appendChild(heading);

          if (users.length === 0) {
            const emptyMessage = document.createElement('p');
            emptyMessage.textContent = 'Henüz kullanıcı bulunmuyor.';
            relationsContainer.appendChild(emptyMessage);
            return;
          }

          const list = document.createElement('ul');
          list.className = 'profile-relation-list';

          users.forEach((user) => {
            const item = document.createElement('li');

            const link = document.createElement('a');

            const cleanUsername = String(user.username || '')
              .trim()
              .replace(/^@/, '');

            link.href = `#profile/${encodeURIComponent(cleanUsername)}`;
            link.textContent =
              `${user.displayName || 'Kullanıcı'} @${cleanUsername}`;

            item.appendChild(link);
            list.appendChild(item);
          });

          relationsContainer.appendChild(list);

        } catch (error) {
          status.textContent = `Liste yüklenemedi: ${error.message}`;

        } finally {
          relationButtons.forEach((item) => {
            item.disabled = false;
          });
        }
      });
    });

    if (!isOwnProfile) {
      app.querySelector('#edit-profile-button')?.remove();
      app.querySelector('#logout-button')?.remove();
      app.querySelector('#profile-edit-form')?.remove();
    }

    // Hesaptan çıkış: oturumu temizle, giriş ekranına dön
    app.querySelector('#logout-button')?.addEventListener('click', () => {
      clearSession();
      window.location.hash = '#login';
    });
    // 2. Profil düzenleme elemanları
    const editButton = app.querySelector('#edit-profile-button');
    const editForm = app.querySelector('#profile-edit-form');
    const cancelButton = app.querySelector('#cancel-profile-edit');
    const message = app.querySelector('#profile-edit-message');
    // Profil fotoğrafı elemanları
    const avatarInput = app.querySelector('#edit-avatar-file');
    const avatarMessage = app.querySelector('#avatar-upload-message');
    // Yeni dosya seçilince önceki hata ve fotoğraf mesajları temizlenir
    avatarInput?.addEventListener('change', () => {
      message.textContent = '';
      message.style.color = '';

      if (avatarMessage) {
        avatarMessage.textContent = '';
      }
    });
    // Düzenleme formunu aç
    editButton?.addEventListener('click', () => {
      editForm.hidden = false;
      editForm.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });
      editForm.querySelector('[name="displayName"]')?.focus();
    });
    // Düzenlemeyi iptal et
    cancelButton?.addEventListener('click', () => {
      editForm.reset();
      editForm.hidden = true;
      message.textContent = '';

      if (avatarMessage) {
        avatarMessage.textContent = '';
      }
    });
    // Profil bilgilerini ve fotoğrafını Kaydet butonuyla güncelle
    editForm?.addEventListener('submit', async (event) => {
      event.preventDefault();

      const formData = new FormData(editForm);
      const saveButton = app.querySelector('#save-profile-button');
      const avatarFile = avatarInput?.files?.[0] || null;

      saveButton.disabled = true;
      message.style.color = '';
      message.textContent = 'Profil güncelleniyor...';

      try {
        let avatarUrl = formData.get('avatarUrl') || null;

        // Yeni fotoğraf seçilmişse önce Storage'a yükle
        if (avatarFile) {
          // Geçersiz dosyada yükleniyor yazısı hiç gösterilmez.
          // Input sıfırlanır ki aynı dosya yeniden seçilebilsin.
          try {
            validateAvatarFile(avatarFile);
          } catch (error) {
            avatarInput.value = '';
            throw error;
          }

          if (avatarMessage) {
            avatarMessage.textContent = 'Fotoğraf yükleniyor...';
          }

          let isAvatarSaved = false;

          try {
            await uploadAvatar(avatarFile);

            // Backend'den kaydedilmiş yeni fotoğraf URL'sini al
            const updatedProfile = await getUserProfile(username);

            avatarUrl = updatedProfile.avatarUrl;
            isAvatarSaved = true;
          } finally {
            // Başarılı da olsa başarısız da olsa yükleniyor yazısı kalkar
            if (avatarMessage) {
              avatarMessage.textContent = isAvatarSaved
                ? 'Fotoğraf başarıyla kaydedildi.'
                : '';
            }
          }
        }

        // Profil bilgilerini güncelle
        await updateMyProfile({
          displayName: formData.get('displayName'),
          bio: formData.get('bio'),
          location: formData.get('location'),
          website: formData.get('website'),
          avatarUrl: avatarUrl
        });

        if (window.location.hash !== currentHash) return;

        message.textContent = 'Profil başarıyla güncellendi.';

        // Güncellenmiş profili yeniden yükle
        await loadProfile(username);

      } catch (error) {
        if (window.location.hash !== currentHash) return;

        message.textContent = error.message;
        message.style.color = '#f4212e';

      } finally {
        if (saveButton.isConnected) {
          saveButton.disabled = false;
        }
      }
    });

    // 3. Profil gönderilerini sayfalı yükle
    const postsContainer = app.querySelector('.profile-posts');
    const moreProfileButton = app.querySelector(
      '#load-more-profile-tweets'
    );

    if (!postsContainer) return;

    let profileCursor = null;
    let profileHasMore = true;
    let isLoadingProfileTweets = false;

    async function loadProfileTweets(loadMore = false) {
      if (isLoadingProfileTweets) return;

      if (loadMore && (!profileHasMore || !profileCursor)) return;

      isLoadingProfileTweets = true;

      if (!loadMore) {
        postsContainer.innerHTML =
          '<p class="feed-status">Gönderiler yükleniyor...</p>';
      }

      if (moreProfileButton) {
        moreProfileButton.disabled = true;
        moreProfileButton.textContent = 'Yükleniyor...';
      }

      try {
        let cursor = loadMore ? profileCursor : null;
        let page;
        let tweets;

        // Bir sayfanın tamamı yanıtsa sonraki sayfaya geç.
        do {
          page = await getUserTweets(username, cursor);

          if (
            window.location.hash !== currentHash ||
            !postsContainer.isConnected
          ) return;

          tweets = filterVisibleTweets(page.items, postsContainer);
          cursor = page.nextCursor ?? null;
        } while (tweets.length === 0 && cursor);

        const tweetHTML = renderTweetList(tweets, profile);

        if (loadMore) {
          postsContainer.querySelector('.feed-status')?.remove();
          postsContainer.insertAdjacentHTML('beforeend', tweetHTML);
        } else {
          postsContainer.innerHTML = tweetHTML ||
            '<p class="feed-status">Henüz gönderi bulunmuyor.</p>';
        }

        profileCursor = page.nextCursor ?? null;
        profileHasMore = Boolean(profileCursor);

        if (moreProfileButton) {
          moreProfileButton.hidden = !profileHasMore;
        }

      } catch (error) {
        const message = document.createElement('p');
        message.className = 'feed-status';
        message.textContent =
          `Gönderiler yüklenemedi: ${error.message}`;

        postsContainer.querySelector('.feed-status')?.remove();

        if (loadMore) {
          postsContainer.appendChild(message);
        } else {
          postsContainer.replaceChildren(message);
        }

      } finally {
        isLoadingProfileTweets = false;

        if (moreProfileButton?.isConnected) {
          moreProfileButton.disabled = false;
          moreProfileButton.textContent =
            'Daha Fazla Gönderi Yükle';
        }
      }
    }

    moreProfileButton?.addEventListener('click', () => {
      loadProfileTweets(true);
    });

    await loadProfileTweets();

  } catch (error) {
    if (window.location.hash !== currentHash) return;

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
}
