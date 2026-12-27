import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// Ana sayfadaki gönderi yazma alanı ve önerilen kullanıcılar.

vi.mock('../../src/services/feedService.js', () => ({
  getHomeFeed: vi.fn(async () => ({ items: [], nextCursor: null })),
  getPublicFeed: vi.fn()
}));
vi.mock('../../src/services/tweetService.js', () => ({ createTweet: vi.fn() }));
vi.mock('../../src/services/profileService.js', () => ({ followUser: vi.fn(), getUserSuggestions: vi.fn() }));
vi.mock('../../src/components/NavBadges.js', () => ({ refreshNavBadges: vi.fn() }));
vi.mock('../../src/components/Toast.js', () => ({ showToast: vi.fn() }));

let getHomeFeed;
let createTweet;
let followUser;
let getUserSuggestions;
let showToast;
let initHomePage;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  ({ getHomeFeed } = await import('../../src/services/feedService.js'));
  ({ createTweet } = await import('../../src/services/tweetService.js'));
  ({ followUser, getUserSuggestions } = await import('../../src/services/profileService.js'));
  ({ showToast } = await import('../../src/components/Toast.js'));
  ({ initHomePage } = await import('../../src/controllers/homeController.js'));
});

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const $ = selector => document.querySelector(selector);
const textarea = () => $('#tweet-content');
const shareButton = () => $('#share-tweet');

function type(text) {
  textarea().value = text;
  textarea().dispatchEvent(new Event('input'));
}

async function openHome(suggestions = []) {
  getUserSuggestions.mockResolvedValueOnce(suggestions);
  initHomePage();
  await flush();
}

beforeEach(() => {
  vi.clearAllMocks();
  createTweet.mockReset();
  followUser.mockReset();
  getUserSuggestions.mockReset();
  sessionStorage.clear();
  login('abc');
});

describe('gönderi yazma alanı', () => {
  it('boş veya 280 karakteri aşan metinde paylaşılamaz; emoji tek karakter sayılır', async () => {
    await openHome();
    expect(shareButton().disabled).toBe(true);

    type('   ');
    expect(shareButton().disabled).toBe(true);

    type('😀'.repeat(280));
    expect($('#tweet-counter').textContent).toBe('280/280');
    expect(shareButton().disabled).toBe(false);

    type('a'.repeat(281));
    expect($('#tweet-counter').textContent).toBe('281/280');
    expect(shareButton().disabled).toBe(true);
  });

  it('gönderiyi kırpılmış metinle paylaşır, alanı temizler ve akışı yeniler', async () => {
    await openHome();
    createTweet.mockResolvedValueOnce({ id: 't1' });
    getHomeFeed.mockClear();

    type('  Merhaba  ');
    shareButton().click();
    await flush();

    expect(createTweet).toHaveBeenCalledExactlyOnceWith('Merhaba');
    expect(textarea().value).toBe('');
    expect($('#tweet-counter').textContent).toBe('0/280');
    expect(getHomeFeed).toHaveBeenCalledOnce();
  });

  it('gönderilirken buton kapalıdır; hatada metin silinmez ve yeniden denenebilir', async () => {
    await openHome();
    let reject;
    createTweet.mockReturnValueOnce(new Promise((_, rej) => { reject = rej; }));

    type('Merhaba');
    shareButton().click();
    expect(shareButton().disabled).toBe(true);

    reject(new Error('Sunucuya bağlanılamadı.'));
    await flush();

    expect(showToast).toHaveBeenCalledWith('Sunucuya bağlanılamadı.', { type: 'error' });
    expect(textarea().value).toBe('Merhaba');
    expect(shareButton().disabled).toBe(false);
  });

  it('başka sayfadan "Gönderi Oluştur" ile gelindiyse yazma alanına bir kez odaklanır', async () => {
    sessionStorage.setItem('focusComposer', '1');
    await openHome();

    expect(document.activeElement).toBe(textarea());
    expect(sessionStorage.getItem('focusComposer')).toBeNull();
  });
});

describe('önerilen kullanıcılar', () => {
  const cards = () => [...document.querySelectorAll('.suggested-user')];
  const followButton = () => $('.suggested-follow-button');

  it('ad, kullanıcı adı ve profil bağlantısını düz metin olarak gösterir', async () => {
    await openHome([
      { username: '@ali', displayName: '<b>Ali</b>', avatarUrl: 'https://example.org/a.png' },
      { username: 'veli', displayName: 'Veli', avatarUrl: 'javascript:alert(1)' }
    ]);

    expect($('.suggestions h2').textContent).toBe('Önerilen Kullanıcılar');
    expect(cards()).toHaveLength(2);
    expect(cards()[0].querySelector('.suggested-user-info strong').textContent).toBe('<b>Ali</b>');
    expect(cards()[0].querySelector('span').textContent).toBe('@ali');
    expect(cards()[0].querySelector('a').getAttribute('href')).toBe('#profile/ali');
    expect(cards()[0].querySelector('img').getAttribute('src')).toBe('https://example.org/a.png');
    expect(cards()[1].querySelector('img')).toBeNull();
    expect(cards()[1].querySelector('.suggested-user-avatar').textContent).toBe('V');
  });

  it('öneri yoksa ve istek başarısızsa durumu yazar', async () => {
    await openHome([]);
    expect($('.suggestions').textContent).toContain('Şu anda önerilecek kullanıcı yok.');

    getUserSuggestions.mockRejectedValueOnce(new Error('Bağlantı yok'));
    initHomePage();
    await flush();
    expect($('.suggestions').textContent).toBe('Öneriler yüklenemedi: Bağlantı yok');
  });

  it('takip edilen kullanıcı listeden kalkar', async () => {
    await openHome([{ username: '@ali', displayName: 'Ali' }]);
    followUser.mockResolvedValueOnce(true);

    followButton().click();
    expect(followButton().disabled).toBe(true);
    await flush();

    expect(followUser).toHaveBeenCalledExactlyOnceWith('ali');
    expect(cards()).toHaveLength(0);
  });

  it('takip başarısızsa hata gösterilir ve buton eski haline döner', async () => {
    await openHome([{ username: 'ali', displayName: 'Ali' }]);
    followUser.mockRejectedValueOnce(new Error('Takip edilemedi.'));

    followButton().click();
    await flush();

    expect(showToast).toHaveBeenCalledWith('Takip edilemedi.', { type: 'error' });
    expect(cards()).toHaveLength(1);
    expect(followButton().disabled).toBe(false);
    expect(followButton().textContent).toBe('Takip Et');
  });
});
