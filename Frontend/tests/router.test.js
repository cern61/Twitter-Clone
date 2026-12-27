import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from './helpers.js';

// Adres (hash) → sayfa eşleşmesi. Sayfaları yükleyen fonksiyonlar taklit edilir;
// giriş ve kayıt sayfaları gerçek HTML ile çizilir.

vi.mock('../src/controllers/profileController.js', () => ({ loadProfile: vi.fn() }));
vi.mock('../src/controllers/tweetDetailController.js', () => ({ loadTweetDetail: vi.fn() }));
vi.mock('../src/controllers/homeController.js', () => ({ initHomePage: vi.fn() }));
vi.mock('../src/controllers/authController.js', () => ({ bindLoginForm: vi.fn(), bindRegisterForm: vi.fn() }));
vi.mock('../src/components/NavBadges.js', () => ({ refreshNavBadges: vi.fn() }));
vi.mock('../src/pages/MessagesPage.js', () => ({
  renderMessagesPage: () => '<p>Mesajlar sayfası</p>',
  loadConversations: vi.fn()
}));
vi.mock('../src/pages/NotificationsPage.js', () => ({
  renderNotificationsPage: () => '<p>Bildirimler sayfası</p>',
  initNotificationsPage: vi.fn()
}));

let app;
let renderApp;
let loadProfile;
let loadTweetDetail;
let initHomePage;
let bindLoginForm;
let bindRegisterForm;
let loadConversations;
let initNotificationsPage;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  app = document.querySelector('#app');
  ({ renderApp } = await import('../src/router.js'));
  ({ loadProfile } = await import('../src/controllers/profileController.js'));
  ({ loadTweetDetail } = await import('../src/controllers/tweetDetailController.js'));
  ({ initHomePage } = await import('../src/controllers/homeController.js'));
  ({ bindLoginForm, bindRegisterForm } = await import('../src/controllers/authController.js'));
  ({ loadConversations } = await import('../src/pages/MessagesPage.js'));
  ({ initNotificationsPage } = await import('../src/pages/NotificationsPage.js'));
});

function open(hash) {
  window.location.hash = hash;
  renderApp();
}

function loginAs(username) {
  login('abc');
  sessionStorage.setItem('authUser', JSON.stringify({ id: 'u1', username }));
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  app.innerHTML = '';
});

describe('girişsiz kullanıcı', () => {
  it.each(['#home', '#messages', '#notifications', '#profile', '#profile/ali', '#tweet/t1', '#olmayan-sayfa', ''])(
    '"%s" adresinden giriş sayfasına yönlendirilir, sayfa yüklenmez',
    (hash) => {
      open(hash);

      expect(window.location.hash).toBe('#login');
      [initHomePage, loadConversations, initNotificationsPage, loadProfile, loadTweetDetail]
        .forEach(load => expect(load).not.toHaveBeenCalled());
    }
  );

  it('#login ve #register formları çizilir ve bağlanır', () => {
    open('#login');
    expect(app.querySelector('form')).not.toBeNull();
    expect(bindLoginForm).toHaveBeenCalledOnce();

    open('#register');
    expect(app.querySelector('form')).not.toBeNull();
    expect(bindRegisterForm).toHaveBeenCalledOnce();
  });
});

describe('giriş yapmış kullanıcı', () => {
  beforeEach(() => loginAs('ayse'));

  it('#home ana sayfayı açar', () => {
    open('#home');
    expect(initHomePage).toHaveBeenCalledOnce();
  });

  it('#messages ve #notifications sayfalarını çizip verilerini yükler', () => {
    open('#messages');
    expect(app.textContent).toContain('Mesajlar sayfası');
    expect(loadConversations).toHaveBeenCalledOnce();

    open('#notifications');
    expect(app.textContent).toContain('Bildirimler sayfası');
    expect(initNotificationsPage).toHaveBeenCalledOnce();
  });

  it('bilinmeyen adreste ana sayfaya yönlendirilir', () => {
    open('#olmayan-sayfa');
    expect(window.location.hash).toBe('#home');
  });

  it.each([
    ['#profile/ali', 'ali'],
    ['#profile/%20ali%20', 'ali'],
    ['#profile/%C3%A7a%C4%9Fla', 'çağla'],
    ['#profile', 'ayse'],
    ['#profile/', 'ayse'],
    ['#profile/%E0', 'ayse']
  ])('"%s" adresi "%s" profilini açar', (hash, username) => {
    open(hash);
    expect(loadProfile).toHaveBeenCalledExactlyOnceWith(username);
  });

  it('oturumda kullanıcı bilgisi yoksa #profile giriş sayfasına yönlendirir', () => {
    sessionStorage.removeItem('authUser');
    open('#profile');

    expect(window.location.hash).toBe('#login');
    expect(loadProfile).not.toHaveBeenCalled();
  });

  it.each([
    ['#tweet/t1', 't1'],
    ['#tweet/a%2Fb', 'a/b'],
    ['#tweet/', ''],
    ['#tweet/%E0', '']
  ])('"%s" adresi gönderi detayını "%s" id\'siyle açar', (hash, tweetId) => {
    open(hash);
    expect(loadTweetDetail).toHaveBeenCalledExactlyOnceWith(tweetId);
  });
});
