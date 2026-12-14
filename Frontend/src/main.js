import './style.css';
import { renderProfilePage, renderProfileShell } from './pages/ProfilePage.js';
import { renderHomePage } from './pages/HomePage.js';
import { renderLoginPage } from './pages/LoginPage.js';
import { renderRegisterPage } from './pages/RegisterPage.js';
import { renderTweetCard } from './components/TweetCard.js';
import { getHomeFeed } from './services/feedService.js';
import {
  renderMessagesPage,
  loadConversations
} from './pages/MessagesPage.js';
import {
  renderNotificationsPage,
  initNotificationsPage
} from './pages/NotificationsPage.js';
import { refreshNavBadges } from './components/NavBadges.js';
import {
  getUserProfile,
  getUserTweets,
  updateMyProfile,
  uploadAvatar,
  followUser,
  unfollowUser,
  getUserFollowers,
  getUserFollowing,
  getUserSuggestions
} from './services/profileService.js';
import {
  createTweet,
  likeTweet,
  unlikeTweet,
  getTweetReplies,
  deleteTweet
} from './services/tweetService.js';

import {
  loginUser,
  registerUser
} from './services/authService.js';

const app = document.querySelector('#app');
let homeFeedCursor = null;
let isLoadingHomeFeed = false;
let homeFeedRequestId = 0;

// Backend karakterleri "rune" olarak sayar; emoji tek karakterdir.
const countCharacters = (text) => [...text].length;

// Yanıt listesini ekrana çizer.
function renderReplies(container, items) {
  const replies = items.filter(reply =>
    !reply.isDeleted &&
    !reply.parentDeleted &&
    typeof reply.content === 'string' &&
    reply.content.trim().length > 0
  );

  container.replaceChildren();

  if (replies.length === 0) {
    container.textContent = 'Henüz yanıt bulunmuyor.';
    return;
  }

  replies.forEach(reply => {
    const item = document.createElement('div');
    item.className = 'tweet-reply';

    const author = reply.author ?? {};

    const header = document.createElement('div');
    header.className = 'tweet-reply-header';

    const authorName = document.createElement('strong');
    authorName.textContent = author.displayName || 'Kullanıcı';

    const username = document.createElement('span');
    username.textContent =
      `@${(author.username || 'kullanici').replace(/^@/, '')}`;

    header.append(authorName, username);

    const content = document.createElement('p');
    content.textContent = reply.content;

    item.append(header, content);
    container.appendChild(item);
  });
}

// Akışta ve profilde gösterilebilecek ana gönderiler.
function filterVisibleTweets(items, container) {
  const existingIds = new Set(
    [...container.querySelectorAll('.tweet-card')]
      .map(card => card.dataset.tweetId)
  );

  return items.filter(tweet =>
    tweet.parentId === null &&
    !tweet.isDeleted &&
    typeof tweet.content === 'string' &&
    tweet.content.trim().length > 0 &&
    !existingIds.has(String(tweet.id))
  );
}

// Gönderi listesini HTML'e çevirir.
function renderTweetList(tweets, fallbackAuthor = {}) {
  const currentUser = JSON.parse(
    sessionStorage.getItem('authUser') || 'null'
  );

  return tweets.map(tweet => {
    const author = tweet.author ?? {};
    const displayName =
      author.displayName || fallbackAuthor.displayName || 'Kullanıcı';
    const username =
      author.username || fallbackAuthor.username || 'kullanici';

    return renderTweetCard({
      id: tweet.id,
      displayName,
      username,
      avatar: displayName.trim().charAt(0).toUpperCase(),
      avatarUrl: author.avatarUrl || fallbackAuthor.avatarUrl,
      createdAt: tweet.createdAt,
      content: tweet.content,
      likeCount: tweet.likeCount,
      replyCount: tweet.replyCount,
      isLiked: tweet.isLiked,
      isOwner: Boolean(
        currentUser?.id &&
        author.id &&
        String(currentUser.id).toLowerCase() ===
        String(author.id).toLowerCase()
      )
    });
  }).join('');
}

// Hata mesajlarını ekranda gösterir.
function showMessage(elementId, message) {
  const element = document.getElementById(elementId);

  if (element) {
    element.textContent = message;
  }
}

// Login form işlemi
function bindLoginForm() {
  const form = document.querySelector('#login-form');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const button = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);

    button.disabled = true;
    button.textContent = 'Giriş yapılıyor...';

    showMessage('login-message', '');

    try {
      await loginUser({
        login: formData.get('identifier'),
        password: formData.get('password')
      });

      window.location.hash = '#home';

    } catch (error) {
      showMessage('login-message', error.message);

    } finally {
      button.disabled = false;
      button.textContent = 'Giriş Yap';
    }
  });
}

// Register form işlemi
function bindRegisterForm() {
  const form = document.querySelector('#register-form');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const button = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);

    button.disabled = true;
    button.textContent = 'Kayıt yapılıyor...';

    showMessage('register-message', '');

    try {
      await registerUser({
        username: formData.get('username'),
        displayName: formData.get('displayName'),
        email: formData.get('email'),
        password: formData.get('password')
      });

      // Kayıt cevabı token içerir; kullanıcı zaten giriş yapmış olur.
      window.location.hash = '#home';

    } catch (error) {
      showMessage('register-message', error.message);

    } finally {
      button.disabled = false;
      button.textContent = 'Kayıt Ol';
    }
  });
}

// Tweet oluşturma alanı

function bindTweetComposer() {
  const textarea = document.querySelector('#tweet-content');
  const counter = document.querySelector('#tweet-counter');
  const button = document.querySelector('#share-tweet');
  const feed = document.querySelector('.tweet-feed');

  if (!textarea || !counter || !button || !feed) return;

  let isSubmitting = false;

  // Başka sayfadan "Gönderi Oluştur" ile gelindiyse yazma alanına odaklan.
  if (sessionStorage.getItem('focusComposer')) {
    sessionStorage.removeItem('focusComposer');
    textarea.focus();
  }

  function updateComposer() {
    const length = countCharacters(textarea.value.trim());

    counter.textContent = `${length}/280`;
    button.disabled =
      isSubmitting || textarea.value.trim().length === 0 || length > 280;
  }

  textarea.addEventListener('input', updateComposer);

  // Gerçek API üzerinden gönderi oluştur
  button.addEventListener('click', async () => {
    const content = textarea.value.trim();

    if (!content || isSubmitting) return;

    isSubmitting = true;
    updateComposer();

    try {
      await createTweet(content);

      textarea.value = '';
      updateComposer();

      // Akışı veritabanından yeniden yükle
      await loadPublicFeed();

    } catch (error) {
      alert(error.message);
    } finally {
      isSubmitting = false;
      updateComposer();
    }
  });

  updateComposer();
}

function bindTweetInteractions() {
  if (!app) return;

  // Beğeni ve yanıt alanını açma
  app.addEventListener('click', async (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    // "Gönderi Oluştur" kısayolu: her sayfada çalışır.
    if (target.closest('.post-button')) {
      const composer = app.querySelector('#tweet-content');

      if (composer) {
        composer.scrollIntoView({ behavior: 'smooth', block: 'center' });
        composer.focus();
      } else {
        sessionStorage.setItem('focusComposer', 'true');
        window.location.hash = '#home';
      }

      return;
    }

    const button = target.closest('button[data-action]');

    if (!button) return;

    const card = button.closest('.tweet-card');

    if (!card) return;

    // GERÇEK API ÜZERİNDEN GÖNDERİ SİLME
    if (button.dataset.action === 'delete') {
      const tweetId = card.dataset.tweetId;

      if (!tweetId) {
        alert('Gönderi ID bulunamadı.');
        return;
      }

      const confirmed = confirm(
        'Bu gönderiyi silmek istediğine emin misin?'
      );

      if (!confirmed) return;

      button.disabled = true;

      try {
        await deleteTweet(tweetId);

        const list = card.parentElement;
        card.remove();

        // Profildeki gönderi sayısını azalt.
        const tweetCountElement = app.querySelector('#profile-tweet-count');

        if (tweetCountElement) {
          tweetCountElement.textContent = String(
            Math.max(0, (Number(tweetCountElement.textContent) || 0) - 1)
          );
        }

        // Liste boşaldıysa ve yüklenecek başka sayfa yoksa bilgi göster.
        const moreButton = app.querySelector(
          '#load-more-tweets, #load-more-profile-tweets'
        );

        if (
          list?.isConnected &&
          !list.querySelector('.tweet-card') &&
          (!moreButton || moreButton.hidden)
        ) {
          list.innerHTML =
            '<p class="feed-status">Henüz gönderi bulunmuyor.</p>';
        }

      } catch (error) {
        alert(error.message);

      } finally {
        if (button.isConnected) {
          button.disabled = false;
        }
      }

      return;
    }

    // GERÇEK API İLE BEĞENME / BEĞENİYİ KALDIRMA
    if (button.dataset.action === 'like') {
      const tweetId = card.dataset.tweetId;
      const liked = button.getAttribute('aria-pressed') === 'true';
      const counter = button.querySelector('.like-count');

      if (!tweetId || !counter) {
        alert('Gönderi bilgileri bulunamadı.');
        return;
      }

      const currentCount = Number(counter.textContent) || 0;

      // Tekrarlanan istekleri engelle
      if (button.disabled) return;

      button.disabled = true;

      try {
        if (liked) {
          await unlikeTweet(tweetId);
        } else {
          await likeTweet(tweetId);
        }

        const newLiked = !liked;

        // API başarılı olduktan sonra arayüzü güncelle
        button.setAttribute('aria-pressed', String(newLiked));

        counter.textContent = String(
          Math.max(0, currentCount + (newLiked ? 1 : -1))
        );

        button.classList.toggle('is-liked', newLiked);

        button.setAttribute(
          'aria-label',
          newLiked ? 'Beğeniyi kaldır' : 'Beğen'
        );

      } catch (error) {
        alert(error.message);

      } finally {
        if (button.isConnected) {
          button.disabled = false;
        }
      }
    }

    // YANIT FORMUNU AÇ / KAPAT VE API'DEN YANITLARI GETİR
    if (button.dataset.action === 'reply') {
      const form = card.querySelector('.reply-composer');
      const repliesContainer = card.querySelector('.tweet-replies');

      if (!form || !repliesContainer) return;

      form.hidden = !form.hidden;

      if (form.hidden) return;

      form.querySelector('textarea')?.focus();

      // Yanıtlar daha önce yüklendiyse tekrar istek gönderme
      if (repliesContainer.dataset.loaded === 'true') return;

      const tweetId = card.dataset.tweetId;

      if (!tweetId) {
        repliesContainer.textContent = 'Gönderi ID bulunamadı.';
        return;
      }

      repliesContainer.textContent = 'Yanıtlar yükleniyor...';

      try {
        const page = await getTweetReplies(tweetId);

        if (!card.isConnected) return;

        renderReplies(repliesContainer, page.items);

        repliesContainer.dataset.loaded = 'true';

      } catch (error) {
        repliesContainer.textContent =
          `Yanıtlar yüklenemedi: ${error.message}`;
      }
    }
  });

  // YANIT KARAKTER SAYACI
  app.addEventListener('input', (event) => {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const textarea = target.closest('.reply-composer textarea');

    if (!textarea) return;

    const form = textarea.closest('.reply-composer');
    const counter = form.querySelector('.reply-counter');
    const button = form.querySelector('button[type="submit"]');

    const length = countCharacters(textarea.value.trim());

    counter.textContent = `${length}/280`;
    button.disabled = length === 0 || length > 280;
  });

  // GERÇEK API ÜZERİNDEN YANIT GÖNDERME
  app.addEventListener('submit', async (event) => {
    const target = event.target;

    if (!(target instanceof HTMLFormElement)) return;

    const form = target.closest('.reply-composer');

    if (!form) return;

    event.preventDefault();

    const textarea = form.querySelector('textarea');
    const content = textarea.value.trim();
    const card = form.closest('.tweet-card');
    const tweetId = card?.dataset.tweetId;
    const repliesContainer = card?.querySelector('.tweet-replies');
    const submitButton = form.querySelector('button[type="submit"]');
    const counter = form.querySelector('.reply-counter');

    if (!content || !tweetId || !repliesContainer) return;
    if (submitButton.disabled) return;

    submitButton.disabled = true;
    submitButton.textContent = 'Gönderiliyor...';

    try {
      // Yanıtı ana gönderinin ID'si ile API'ye gönder
      await createTweet(content, tweetId);

      // Formu temizle
      textarea.value = '';
      counter.textContent = '0/280';
      form.hidden = true;

      // Yanıt sayısını artır
      const replyCount = card.querySelector('.reply-count');

      if (replyCount) {
        replyCount.textContent = String(
          (Number(replyCount.textContent) || 0) + 1
        );
      }

      // Eski yanıt listesini geçersiz kıl
      delete repliesContainer.dataset.loaded;

      // Yanıtları yeniden API'den getir
      try {
        const page = await getTweetReplies(tweetId);

        if (!card.isConnected) return;

        renderReplies(repliesContainer, page.items);

        repliesContainer.dataset.loaded = 'true';

      } catch (error) {
        repliesContainer.textContent =
          `Yanıt kaydedildi ancak liste yenilenemedi: ${error.message}`;
      }

    } catch (error) {
      alert(error.message);

    } finally {
      if (submitButton.isConnected) {
        submitButton.textContent = 'Yanıtla';
        const length = countCharacters(textarea.value.trim());
        submitButton.disabled = length === 0 || length > 280;
      }
    }
  });

}

// Backend üzerinden gerçek gönderileri yükle

async function loadPublicFeed(loadMore = false) {
  const feed = document.querySelector('.tweet-feed');
  const moreButton = document.querySelector('#load-more-tweets');

  if (!feed) return;

  if (loadMore && (isLoadingHomeFeed || !homeFeedCursor)) return;

  // Yeni istek, devam eden eski isteğin sonucunu geçersiz kılar.
  const requestId = ++homeFeedRequestId;
  const isStale = () =>
    requestId !== homeFeedRequestId || !feed.isConnected;

  if (!loadMore) {
    homeFeedCursor = null;
    feed.innerHTML = '<p class="feed-status">Gönderiler yükleniyor...</p>';

    if (moreButton) moreButton.hidden = true;
  }

  isLoadingHomeFeed = true;

  if (moreButton) {
    moreButton.disabled = true;
    moreButton.textContent = 'Yükleniyor...';
  }

  try {
    const page = await getHomeFeed(loadMore ? homeFeedCursor : null);

    if (isStale()) return;

    feed.querySelector('.feed-status')?.remove();

    const tweetHTML = renderTweetList(
      filterVisibleTweets(page.items, feed)
    );

    if (loadMore) {
      feed.insertAdjacentHTML('beforeend', tweetHTML);
    } else {
      feed.innerHTML = tweetHTML ||
        '<p class="feed-status">Henüz gönderi bulunmuyor.</p>';
    }

    homeFeedCursor = page.nextCursor ?? null;

    if (moreButton) {
      moreButton.hidden = !homeFeedCursor;
    }

  } catch (error) {
    if (isStale()) return;

    const message = document.createElement('p');
    message.className = 'feed-status';
    message.textContent = `Gönderiler yüklenemedi: ${error.message}`;

    feed.querySelector('.feed-status')?.remove();

    if (loadMore) {
      feed.appendChild(message);
    } else {
      feed.replaceChildren(message);
    }

  } finally {
    if (requestId === homeFeedRequestId) {
      isLoadingHomeFeed = false;

      if (moreButton?.isConnected) {
        moreButton.disabled = false;
        moreButton.textContent = 'Daha Fazla Gönderi Yükle';
      }
    }
  }
}

async function loadUserSuggestions() {
  const container = app.querySelector('.suggestions');

  if (!container) return;

  const heading = container.querySelector('h2');

  container.textContent = 'Öneriler yükleniyor...';

  try {
    const users = await getUserSuggestions();

    if (!container.isConnected) return;

    container.replaceChildren();

    if (heading) {
      container.appendChild(heading);
    } else {
      const title = document.createElement('h2');
      title.textContent = 'Önerilen Kullanıcılar';
      container.appendChild(title);
    }

    if (users.length === 0) {
      const empty = document.createElement('p');
      empty.textContent = 'Şu anda önerilecek kullanıcı yok.';
      container.appendChild(empty);
      return;
    }

    users.forEach(user => {
      const card = document.createElement('div');
      card.className = 'suggested-user';

      const avatar = document.createElement('div');
      avatar.className = 'suggested-user-avatar';

      const displayName = user.displayName || 'Kullanıcı';
      avatar.textContent = displayName.trim().charAt(0).toUpperCase();

      if (user.avatarUrl) {
        const image = document.createElement('img');

        try {
          const imageUrl = new URL(user.avatarUrl);

          if (['http:', 'https:'].includes(imageUrl.protocol)) {
            image.src = imageUrl.href;
            image.alt = displayName;
            avatar.replaceChildren(image);
          }
        } catch {
          // Geçersiz fotoğraf adresinde harf avatarı gösterilir.
        }
      }

      const info = document.createElement('div');
      info.className = 'suggested-user-info';

      const name = document.createElement('strong');
      name.textContent = displayName;

      const username = String(user.username || '')
        .replace(/^@/, '');

      const usernameText = document.createElement('span');
      usernameText.textContent = `@${username}`;

      info.append(name, usernameText);

      const followButton = document.createElement('button');
      followButton.type = 'button';
      followButton.className = 'suggested-follow-button';
      followButton.textContent = 'Takip Et';

      followButton.addEventListener('click', async () => {
        followButton.disabled = true;
        followButton.textContent = 'İşleniyor...';

        try {
          await followUser(username);

          card.remove();

        } catch (error) {
          alert(error.message);
          followButton.disabled = false;
          followButton.textContent = 'Takip Et';
        }
      });

      // Kullanıcı profiline yönlendiren bağlantı
      const profileLink = document.createElement('a');

      profileLink.className = 'suggested-user-link';
      profileLink.href = `#profile/${encodeURIComponent(username)}`;

      profileLink.append(avatar, info);

      // Profil bağlantısı ve takip butonu
      card.append(profileLink, followButton);

      container.appendChild(card);
    });

  } catch (error) {
    container.textContent =
      `Öneriler yüklenemedi: ${error.message}`;
  }
}

async function loadProfile(username) {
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
        alert(error.message);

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
      app.querySelector('#profile-edit-form')?.remove();
    }
    // 2. Profil düzenleme elemanları
    const editButton = app.querySelector('#edit-profile-button');
    const editForm = app.querySelector('#profile-edit-form');
    const cancelButton = app.querySelector('#cancel-profile-edit');
    const message = app.querySelector('#profile-edit-message');
    // Profil fotoğrafı elemanları
    const avatarInput = app.querySelector('#edit-avatar-file');
    const avatarMessage = app.querySelector('#avatar-upload-message');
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
          if (avatarMessage) {
            avatarMessage.textContent = 'Fotoğraf yükleniyor...';
          }
          await uploadAvatar(avatarFile);

          // Backend'den kaydedilmiş yeni fotoğraf URL'sini al
          const updatedProfile = await getUserProfile(username);

          avatarUrl = updatedProfile.avatarUrl;

          if (avatarMessage) {
            avatarMessage.textContent = 'Fotoğraf başarıyla kaydedildi.';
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
    } else {
      app.textContent = `Profil yüklenemedi: ${error.message}`;
    }
  }
}

function renderApp() {
  if (!app) return;

  const hash = window.location.hash;

  const profileMatch = hash.match(/^#profile(?:\/(.*))?$/);

  if (profileMatch) {
    const currentUser = JSON.parse(
      sessionStorage.getItem('authUser') || 'null'
    );

    const token = sessionStorage.getItem('authToken');

    // Bozuk kodlanmış adres (ör. %E0) uygulamayı çökertmesin.
    let requestedUsername = '';

    try {
      requestedUsername = decodeURIComponent(profileMatch[1] || '').trim();
    } catch {
      requestedUsername = '';
    }

    // "#profile" veya "#profile/" kendi profilini açar.
    const username = requestedUsername || currentUser?.username;

    if (!token || !username) {
      window.location.hash = '#login';
      return;
    }

    loadProfile(username);
    return;
  }

  switch (hash) {
    case '#login':
      app.innerHTML = renderLoginPage();
      bindLoginForm();
      break;

    case '#register':
      app.innerHTML = renderRegisterPage();
      bindRegisterForm();
      break;

    case '#messages':
      if (!sessionStorage.getItem('authToken')) {
        window.location.hash = '#login';
        return;
      }

      app.innerHTML = renderMessagesPage();
      refreshNavBadges();
      loadConversations();
      break;

    case '#notifications':
      if (!sessionStorage.getItem('authToken')) {
        window.location.hash = '#login';
        return;
      }

      app.innerHTML = renderNotificationsPage();
      refreshNavBadges();
      initNotificationsPage();
      break;

    case '#home': {
      if (!sessionStorage.getItem('authToken')) {
        window.location.hash = '#login';
        return;
      }

      app.innerHTML = renderHomePage();
      refreshNavBadges();
      loadUserSuggestions();
      bindTweetComposer();

      const moreButton = app.querySelector('#load-more-tweets');

      moreButton?.addEventListener('click', () => {
        loadPublicFeed(true);
      });

      loadPublicFeed();
      break;
    }

    default:
      // Giriş yapmış kullanıcıyı giriş ekranına atma.
      window.location.hash =
        sessionStorage.getItem('authToken') ? '#home' : '#login';
      break;
  }
}

bindTweetInteractions();

window.addEventListener('hashchange', renderApp);

renderApp();
