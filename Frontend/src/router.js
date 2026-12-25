import { renderLoginPage } from './pages/LoginPage.js';
import { renderRegisterPage } from './pages/RegisterPage.js';
import {
  renderMessagesPage,
  loadConversations
} from './pages/MessagesPage.js';
import {
  renderNotificationsPage,
  initNotificationsPage
} from './pages/NotificationsPage.js';
import { refreshNavBadges } from './components/NavBadges.js';
import { bindLoginForm, bindRegisterForm } from './controllers/authController.js';
import { initHomePage } from './controllers/homeController.js';
import { loadProfile } from './controllers/profileController.js';
import { loadTweetDetail } from './controllers/tweetDetailController.js';
import { app } from './utils/dom.js';
import { getCurrentUser, isLoggedIn } from './services/session.js';

// Oturum yoksa giriş ekranına yönlendirir ve false döner.
export function requireAuth() {
  if (isLoggedIn()) return true;

  window.location.hash = '#login';
  return false;
}

// Adresteki "#profile/..." veya "#tweet/..." parametresini çözer.
// Bozuk kodlanmış adres (ör. %E0) uygulamayı çökertmesin; boş sayılır.
function decodeHashParam(value = '') {
  try {
    return decodeURIComponent(value).trim();
  } catch {
    return '';
  }
}

// "#profile" veya "#profile/" kendi profilini açar.
function openProfile(param) {
  const username = decodeHashParam(param) || getCurrentUser()?.username;

  if (!isLoggedIn() || !username) {
    window.location.hash = '#login';
    return;
  }

  // Bu fonksiyon hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
  void loadProfile(username);
}

function openTweet(param) {
  if (!requireAuth()) return;

  void loadTweetDetail(decodeHashParam(param));
}

export function renderApp() {
  if (!app) return;

  const hash = window.location.hash;
  const profileMatch = /^#profile(?:\/(.*))?$/.exec(hash);

  if (profileMatch) {
    openProfile(profileMatch[1]);
    return;
  }

  const tweetMatch = /^#tweet\/(.*)$/.exec(hash);

  if (tweetMatch) {
    openTweet(tweetMatch[1]);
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
      if (!requireAuth()) return;

      app.innerHTML = renderMessagesPage();
      void refreshNavBadges();
      void loadConversations();
      break;

    case '#notifications':
      if (!requireAuth()) return;

      app.innerHTML = renderNotificationsPage();
      void refreshNavBadges();
      initNotificationsPage();
      break;

    case '#home': {
      if (!requireAuth()) return;

      initHomePage();
      break;
    }

    default:
      // Giriş yapmış kullanıcıyı giriş ekranına atma.
      window.location.hash =
        isLoggedIn() ? '#home' : '#login';
      break;
  }
}
