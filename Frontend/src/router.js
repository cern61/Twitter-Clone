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

export function renderApp() {
  if (!app) return;

  const hash = window.location.hash;

  const profileMatch = hash.match(/^#profile(?:\/(.*))?$/);

  if (profileMatch) {
    const currentUser = getCurrentUser();

    // Bozuk kodlanmış adres (ör. %E0) uygulamayı çökertmesin.
    let requestedUsername = '';

    try {
      requestedUsername = decodeURIComponent(profileMatch[1] || '').trim();
    } catch {
      requestedUsername = '';
    }

    // "#profile" veya "#profile/" kendi profilini açar.
    const username = requestedUsername || currentUser?.username;

    if (!isLoggedIn() || !username) {
      window.location.hash = '#login';
      return;
    }

    // Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.
    void loadProfile(username);
    return;
  }

  const tweetMatch = hash.match(/^#tweet\/(.*)$/);

  if (tweetMatch) {
    if (!requireAuth()) return;

    // Bozuk kodlanmış adres uygulamayı çökertmesin.
    let tweetId = '';

    try {
      tweetId = decodeURIComponent(tweetMatch[1] || '').trim();
    } catch {
      tweetId = '';
    }

    void loadTweetDetail(tweetId);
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
