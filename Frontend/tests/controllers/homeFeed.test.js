import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// Ana sayfa akışının sayfa sayfa yüklenmesi (loadHomeFeed ve "Daha Fazla Gönderi Yükle").
// feedService taklit edilir; kartlar gerçek TweetList ile çizilir.

vi.mock('../../src/services/feedService.js', () => ({ getHomeFeed: vi.fn(), getPublicFeed: vi.fn() }));
vi.mock('../../src/services/profileService.js', () => ({
  followUser: vi.fn(),
  getUserSuggestions: vi.fn(async () => [])
}));
vi.mock('../../src/components/NavBadges.js', () => ({ refreshNavBadges: vi.fn() }));

let getHomeFeed;
let getPublicFeed;
let initHomePage;
let loadHomeFeed;
let HOME_FEED_MODE_KEY;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  ({ getHomeFeed, getPublicFeed } = await import('../../src/services/feedService.js'));
  ({ initHomePage, loadHomeFeed, HOME_FEED_MODE_KEY } = await import('../../src/controllers/homeController.js'));
});

const author = { id: 'u1', username: 'ali', displayName: 'Ali' };
const tweet = (id, content = `Gönderi ${id}`, extra = {}) => ({
  id, parentId: null, isDeleted: false, content, createdAt: '2026-12-16T10:00:00Z',
  author, likeCount: 0, replyCount: 0, ...extra
});
const page = (items, nextCursor = null) => ({ items, nextCursor });

// Elle çözülen istek: sonucun ne zaman döneceğini test belirler.
function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const $ = selector => document.querySelector(selector);
const feed = () => $('.tweet-feed');
const more = () => $('#load-more-tweets');
const tweetIds = () => [...document.querySelectorAll('.tweet-feed .tweet-card')].map(card => card.dataset.tweetId);
const statusText = () => $('.tweet-feed .feed-status')?.textContent;

async function openHome(firstPage) {
  getHomeFeed.mockResolvedValueOnce(firstPage);
  initHomePage();
  await flush();
}

beforeEach(() => {
  sessionStorage.clear();
  login('abc');
  getHomeFeed.mockReset();
  getPublicFeed.mockReset();
});

describe('ana sayfa akışı: ilk yükleme', () => {
  it('önce "Gönderiler yükleniyor..." görünür, sonra gönderiler çizilir', async () => {
    const request = deferred();
    getHomeFeed.mockReturnValueOnce(request.promise);

    initHomePage();

    expect(feed().children).toHaveLength(1);
    expect(statusText()).toBe('Gönderiler yükleniyor...');
    expect(getHomeFeed).toHaveBeenCalledWith(null);

    request.resolve(page([tweet('t1', 'Merhaba'), tweet('t2', 'Dünya')]));
    await flush();

    expect(tweetIds()).toEqual(['t1', 't2']);
    expect(statusText()).toBeUndefined();
  });

  it('takip edilenlerde gönderi yoksa Keşfet sekmesine yönlendiren mesaj görünür', async () => {
    await openHome(page([]));

    expect(feed().children).toHaveLength(1);
    expect(statusText()).toBe(
      'Takip ettiğin kişilerin gönderisi yok. Keşfet sekmesinden yeni gönderilere göz atabilirsin.'
    );
    expect(more().hidden).toBe(true);
  });

  it('Keşfet sekmesinde gönderi yoksa "Henüz gönderi bulunmuyor." görünür', async () => {
    sessionStorage.setItem(HOME_FEED_MODE_KEY, 'public');
    getPublicFeed.mockResolvedValueOnce(page([]));
    initHomePage();
    await flush();

    expect(getPublicFeed).toHaveBeenCalledWith(null);
    expect(getHomeFeed).not.toHaveBeenCalled();
    expect(feed().children).toHaveLength(1);
    expect(statusText()).toBe('Henüz gönderi bulunmuyor.');
    expect(more().hidden).toBe(true);
  });

  it('yanıtlar, silinmişler ve boş içerikli gönderiler gösterilmez', async () => {
    await openHome(page([
      tweet('t1'),
      tweet('r1', 'Yanıt', { parentId: 't1' }),
      tweet('d1', 'Silindi', { isDeleted: true }),
      tweet('e1', '   ')
    ]));

    expect(tweetIds()).toEqual(['t1']);
  });

  it('nextCursor varsa "daha fazla" butonu görünür, yoksa gizlenir', async () => {
    await openHome(page([tweet('t1')], 'c1'));

    expect(more().hidden).toBe(false);
    expect(more().disabled).toBe(false);
    expect(more().textContent).toBe('Daha Fazla Gönderi Yükle');

    getHomeFeed.mockResolvedValueOnce(page([tweet('t9')]));
    await loadHomeFeed();

    expect(more().hidden).toBe(true);
  });

  it('ilk yükleme sırasında "daha fazla" butonu gizlenir ve kapanır', async () => {
    await openHome(page([tweet('t1')], 'c1'));
    const request = deferred();
    getHomeFeed.mockReturnValueOnce(request.promise);

    loadHomeFeed();

    expect(more().hidden).toBe(true);
    expect(more().disabled).toBe(true);
    expect(more().textContent).toBe('Yükleniyor...');
    expect(statusText()).toBe('Gönderiler yükleniyor...');
    expect(tweetIds()).toEqual([]);

    request.resolve(page([tweet('t2')], 'c2'));
    await flush();

    expect(tweetIds()).toEqual(['t2']);
    expect(more().hidden).toBe(false);
    expect(more().disabled).toBe(false);
    expect(more().textContent).toBe('Daha Fazla Gönderi Yükle');
  });

  it('hata olursa listenin yerine hata mesajı yazılır', async () => {
    getHomeFeed.mockRejectedValueOnce(new Error('Sunucu hatası'));
    initHomePage();
    await flush();

    expect(feed().children).toHaveLength(1);
    expect(statusText()).toBe('Gönderiler yüklenemedi: Sunucu hatası');
    expect(more().hidden).toBe(true);
    expect(more().disabled).toBe(false);
    expect(more().textContent).toBe('Daha Fazla Gönderi Yükle');
  });
});

describe('ana sayfa akışı: "Daha Fazla Gönderi Yükle"', () => {
  it('doğru cursor ile istek atar ve gönderileri listenin sonuna ekler', async () => {
    await openHome(page([tweet('t1'), tweet('t2')], 'c1'));
    getHomeFeed.mockResolvedValueOnce(page([tweet('t3')], 'c2'));

    more().click();
    await flush();

    expect(getHomeFeed).toHaveBeenLastCalledWith('c1');
    expect(tweetIds()).toEqual(['t1', 't2', 't3']);
    expect(more().hidden).toBe(false);

    getHomeFeed.mockResolvedValueOnce(page([tweet('t4')]));
    more().click();
    await flush();

    expect(getHomeFeed).toHaveBeenLastCalledWith('c2');
    expect(tweetIds()).toEqual(['t1', 't2', 't3', 't4']);
    expect(more().hidden).toBe(true);
  });

  it('listede zaten olan gönderi ikinci kez eklenmez', async () => {
    await openHome(page([tweet('t1'), tweet('t2')], 'c1'));
    getHomeFeed.mockResolvedValueOnce(page([tweet('t2'), tweet('t3')]));

    more().click();
    await flush();

    expect(tweetIds()).toEqual(['t1', 't2', 't3']);
  });

  it('yükleme sürerken buton kapalıdır, tekrar tıklama yeni istek atmaz', async () => {
    await openHome(page([tweet('t1')], 'c1'));
    const request = deferred();
    getHomeFeed.mockReturnValueOnce(request.promise);

    more().click();

    expect(more().disabled).toBe(true);
    expect(more().textContent).toBe('Yükleniyor...');

    more().dispatchEvent(new MouseEvent('click'));
    loadHomeFeed(true);
    expect(getHomeFeed).toHaveBeenCalledTimes(2);

    request.resolve(page([tweet('t2')]));
    await flush();

    expect(tweetIds()).toEqual(['t1', 't2']);
    expect(more().disabled).toBe(false);
    expect(more().textContent).toBe('Daha Fazla Gönderi Yükle');
  });

  it('sonraki sayfa yoksa loadHomeFeed(true) istek atmaz', async () => {
    await openHome(page([tweet('t1')]));

    await loadHomeFeed(true);

    expect(getHomeFeed).toHaveBeenCalledTimes(1);
  });

  it('hata olursa mesaj listenin sonuna eklenir, gönderiler kalır, buton yeniden açılır', async () => {
    await openHome(page([tweet('t1')], 'c1'));
    getHomeFeed.mockRejectedValueOnce(new Error('Zaman aşımı'));

    more().click();
    await flush();

    expect(tweetIds()).toEqual(['t1']);
    expect(feed().lastElementChild.className).toBe('feed-status');
    expect(feed().lastElementChild.textContent).toBe('Gönderiler yüklenemedi: Zaman aşımı');
    expect(more().hidden).toBe(false);
    expect(more().disabled).toBe(false);
    expect(more().textContent).toBe('Daha Fazla Gönderi Yükle');

    // Yeniden deneme aynı cursor ile yapılır ve eski hata mesajı kaldırılır.
    getHomeFeed.mockResolvedValueOnce(page([tweet('t2')]));
    more().click();
    await flush();

    expect(getHomeFeed).toHaveBeenLastCalledWith('c1');
    expect(tweetIds()).toEqual(['t1', 't2']);
    expect(statusText()).toBeUndefined();
  });

  it('ikinci hata önceki hata mesajının yerine geçer', async () => {
    await openHome(page([tweet('t1')], 'c1'));
    getHomeFeed.mockRejectedValueOnce(new Error('Birinci'));
    more().click();
    await flush();
    getHomeFeed.mockRejectedValueOnce(new Error('İkinci'));
    more().click();
    await flush();

    expect([...document.querySelectorAll('.tweet-feed .feed-status')].map(p => p.textContent))
      .toEqual(['Gönderiler yüklenemedi: İkinci']);
  });
});

describe('ana sayfa akışı: eski istekler', () => {
  it('ilk yükleme bitmeden yeni ilk yükleme başlarsa eski sonuç yazılmaz', async () => {
    const first = deferred();
    const second = deferred();
    getHomeFeed.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    initHomePage();
    loadHomeFeed();

    second.resolve(page([tweet('yeni')], 'c-yeni'));
    await flush();
    first.resolve(page([tweet('eski')], 'c-eski'));
    await flush();

    expect(tweetIds()).toEqual(['yeni']);

    // Cursor da yeni isteğinkidir.
    getHomeFeed.mockResolvedValueOnce(page([]));
    more().click();
    await flush();
    expect(getHomeFeed).toHaveBeenLastCalledWith('c-yeni');
  });

  it('eski isteğin hatası yeni sonucun üzerine yazılmaz', async () => {
    const first = deferred();
    getHomeFeed.mockReturnValueOnce(first.promise).mockResolvedValueOnce(page([tweet('yeni')]));

    initHomePage();
    loadHomeFeed();
    await flush();
    first.reject(new Error('Eski hata'));
    await flush();

    expect(tweetIds()).toEqual(['yeni']);
    expect(statusText()).toBeUndefined();
  });

  it('eski istek bitince buton yeni yüklemenin durumunu bozmaz', async () => {
    await openHome(page([tweet('t1')], 'c1'));
    const oldMore = deferred();
    const fresh = deferred();
    getHomeFeed.mockReturnValueOnce(oldMore.promise).mockReturnValueOnce(fresh.promise);

    more().click();
    loadHomeFeed();
    oldMore.resolve(page([tweet('eski')]));
    await flush();

    expect(more().disabled).toBe(true);
    expect(more().textContent).toBe('Yükleniyor...');
    expect(tweetIds()).toEqual([]);

    fresh.resolve(page([tweet('t5')]));
    await flush();

    expect(tweetIds()).toEqual(['t5']);
    expect(more().disabled).toBe(false);
  });

  it('sayfadan çıkıldıysa sonuç eski listeye yazılmaz', async () => {
    const request = deferred();
    getHomeFeed.mockReturnValueOnce(request.promise);
    initHomePage();
    const oldFeed = feed();

    document.querySelector('#app').innerHTML = '<p>başka sayfa</p>';
    request.resolve(page([tweet('t1')]));
    await flush();

    expect(oldFeed.querySelector('.tweet-card')).toBeNull();
    expect(oldFeed.textContent).toBe('Gönderiler yükleniyor...');
  });

  it('ana sayfa yeniden açılınca akış baştan (cursor olmadan) yüklenir', async () => {
    await openHome(page([tweet('t1')], 'c1'));
    getHomeFeed.mockResolvedValueOnce(page([tweet('t2')]));

    initHomePage();
    await flush();

    expect(getHomeFeed).toHaveBeenLastCalledWith(null);
    expect(tweetIds()).toEqual(['t2']);
  });

  it('akış kapsayıcısı yoksa istek atılmaz', async () => {
    document.querySelector('#app').innerHTML = '';

    await loadHomeFeed();

    expect(getHomeFeed).not.toHaveBeenCalled();
  });
});
