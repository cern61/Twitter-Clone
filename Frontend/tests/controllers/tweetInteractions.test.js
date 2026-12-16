import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// Tweet etkileşimleri (event delegation): Gönderi Oluştur, detaya gitme, beğeni,
// silme, paylaşma, yanıt alanı, yanıt sayacı ve yanıt gönderme.
// Kartlar gerçek TweetList/TweetCard ile çizilir; servisler, Toast ve onay penceresi taklit edilir.

vi.mock('../../src/services/tweetService.js', () => ({
  createTweet: vi.fn(),
  likeTweet: vi.fn(),
  unlikeTweet: vi.fn(),
  getTweetReplies: vi.fn(),
  deleteTweet: vi.fn()
}));
vi.mock('../../src/components/Toast.js', () => ({ showToast: vi.fn() }));
vi.mock('../../src/components/ConfirmDialog.js', () => ({ showConfirm: vi.fn() }));

let app;
let renderTweetList;
let tweetService;
let showToast;
let showConfirm;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
// Dinleyiciler uygulamadaki gibi bir kez bağlanır.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  app = document.querySelector('#app');

  ({ renderTweetList } = await import('../../src/components/TweetList.js'));
  tweetService = await import('../../src/services/tweetService.js');
  ({ showToast } = await import('../../src/components/Toast.js'));
  ({ showConfirm } = await import('../../src/components/ConfirmDialog.js'));

  const { bindTweetInteractions } = await import('../../src/controllers/tweetInteractions.js');
  bindTweetInteractions();
});

const ME = { id: 'u-ben', username: 'ben', displayName: 'Ben' };

function tweet(overrides = {}) {
  return {
    id: 't1',
    parentId: null,
    content: 'Merhaba dünya',
    createdAt: '2026-12-16T10:00:00Z',
    author: ME,
    likeCount: 3,
    replyCount: 1,
    isLiked: false,
    ...overrides
  };
}

// Kartları app içine çizer; wrapper ile sayfa yapısı (liste, detay sayfası) verilebilir.
function renderCards(tweets = [tweet()], { wrapper = '<section class="tweet-feed">{cards}</section>', extra = '' } = {}) {
  app.innerHTML = wrapper.replace('{cards}', renderTweetList(tweets)) + extra;
  return app.querySelector('.tweet-card');
}

const $ = (selector, root = app) => root.querySelector(selector);
const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
  sessionStorage.clear();
  login('abc');
  sessionStorage.setItem('authUser', JSON.stringify(ME));
  window.location.hash = '#home';

  tweetService.likeTweet.mockResolvedValue(null);
  tweetService.unlikeTweet.mockResolvedValue(null);
  tweetService.deleteTweet.mockResolvedValue(null);
  tweetService.createTweet.mockResolvedValue({ id: 'r-yeni' });
  tweetService.getTweetReplies.mockResolvedValue({ items: [], nextCursor: null });
  showConfirm.mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('Gönderi Oluştur kısayolu', () => {
  it('yazma kutusu varsa ona kaydırır ve odaklanır', () => {
    app.innerHTML = '<button class="post-button"><span>Gönderi Oluştur</span></button><textarea id="tweet-content"></textarea>';
    const composer = $('#tweet-content');
    composer.scrollIntoView = vi.fn();

    $('.post-button span').click();

    expect(composer.scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' });
    expect(document.activeElement).toBe(composer);
    expect(sessionStorage.getItem('focusComposer')).toBeNull();
  });

  it('yazma kutusu yoksa isteği kaydeder ve ana sayfaya gider', () => {
    window.location.hash = '#profile/ali';
    app.innerHTML = '<button class="post-button">Gönderi Oluştur</button>';

    $('.post-button').click();

    expect(sessionStorage.getItem('focusComposer')).toBe('true');
    expect(window.location.hash).toBe('#home');
  });
});

describe('gönderi metnine tıklama', () => {
  it('detay sayfasına gider; kimlik adrese kodlanarak yazılır', () => {
    renderCards([tweet({ id: 't 1/2' })]);

    $('.tweet-content').click();

    expect(window.location.hash).toBe(`#tweet/${encodeURIComponent('t 1/2')}`);
  });

  it.each([
    ['buton', '<button type="button" class="ic">x</button>'],
    ['bağlantı', '<a class="ic">x</a>'],
    ['form', '<form class="ic"><span>x</span></form>']
  ])('metin içindeki %s tıklaması detaya gitmez', (_name, html) => {
    renderCards();
    $('.tweet-content').insertAdjacentHTML('beforeend', html);

    $('.tweet-content .ic').click();

    expect(window.location.hash).toBe('#home');
  });

  it('detay sayfasındayken gitmez', () => {
    renderCards([tweet()], { wrapper: '<main class="tweet-detail-page">{cards}</main>' });
    window.location.hash = '#tweet/t1';

    $('.tweet-content').click();

    expect(window.location.hash).toBe('#tweet/t1');
  });

  it('metin seçiliyken gitmez', () => {
    renderCards();
    vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'seçili metin' });

    $('.tweet-content').click();

    expect(window.location.hash).toBe('#home');
  });

  it('kartın metin dışındaki yerine tıklama detaya gitmez', () => {
    renderCards();

    $('.tweet-author').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    $('.tweet-main').click();

    expect(window.location.hash).not.toMatch(/^#tweet\//);
  });
});

describe('beğeni', () => {
  const likeButton = () => $('[data-action="like"]');

  it('beğenilmemiş gönderide likeTweet çağrılır; buton ve sayı güncellenir', async () => {
    renderCards([tweet({ isLiked: false, likeCount: 3 })]);

    likeButton().click();
    expect(likeButton().disabled).toBe(true);
    await flush();

    expect(tweetService.likeTweet).toHaveBeenCalledWith('t1');
    expect(tweetService.unlikeTweet).not.toHaveBeenCalled();
    expect(likeButton().getAttribute('aria-pressed')).toBe('true');
    expect(likeButton().getAttribute('aria-label')).toBe('Beğeniyi kaldır');
    expect(likeButton().classList.contains('is-liked')).toBe(true);
    expect($('.like-count').textContent).toBe('4');
    expect(likeButton().disabled).toBe(false);
  });

  it('beğenilmiş gönderide unlikeTweet çağrılır; sayı azalır', async () => {
    renderCards([tweet({ isLiked: true, likeCount: 3 })]);

    likeButton().click();
    await flush();

    expect(tweetService.unlikeTweet).toHaveBeenCalledWith('t1');
    expect(likeButton().getAttribute('aria-pressed')).toBe('false');
    expect(likeButton().getAttribute('aria-label')).toBe('Beğen');
    expect(likeButton().classList.contains('is-liked')).toBe(false);
    expect($('.like-count').textContent).toBe('2');
  });

  it('sayı sıfırın altına inmez', async () => {
    renderCards([tweet({ isLiked: true, likeCount: 0 })]);

    likeButton().click();
    await flush();

    expect($('.like-count').textContent).toBe('0');
  });

  it('API hata verirse arayüz değişmez, hata gösterilir, buton yeniden açılır', async () => {
    tweetService.likeTweet.mockRejectedValue(new Error('Beğeni başarısız.'));
    renderCards([tweet({ isLiked: false, likeCount: 3 })]);

    likeButton().click();
    await flush();

    expect(showToast).toHaveBeenCalledWith('Beğeni başarısız.', { type: 'error' });
    expect(likeButton().getAttribute('aria-pressed')).toBe('false');
    expect(likeButton().classList.contains('is-liked')).toBe(false);
    expect($('.like-count').textContent).toBe('3');
    expect(likeButton().disabled).toBe(false);
  });

  it('istek sürerken ikinci tıklama yeni istek göndermez', async () => {
    let resolveLike;
    tweetService.likeTweet.mockReturnValue(new Promise(resolve => { resolveLike = resolve; }));
    renderCards();

    likeButton().click();
    likeButton().dispatchEvent(new MouseEvent('click', { bubbles: true }));
    resolveLike(null);
    await flush();

    expect(tweetService.likeTweet).toHaveBeenCalledTimes(1);
    expect($('.like-count').textContent).toBe('4');
  });

  it('sayı elemanı yoksa hata gösterir, istek göndermez', async () => {
    renderCards();
    $('.like-count').remove();

    likeButton().click();
    await flush();

    expect(showToast).toHaveBeenCalledWith('Gönderi bilgileri bulunamadı.', { type: 'error' });
    expect(tweetService.likeTweet).not.toHaveBeenCalled();
  });
});

describe('silme', () => {
  const deleteButton = () => $('[data-action="delete"]');

  it('yalnızca kendi gönderisinde silme butonu vardır', () => {
    renderCards([tweet({ author: { id: 'u-baska', username: 'ali' } })]);
    expect(deleteButton()).toBeNull();
  });

  it('onay verilmezse deleteTweet çağrılmaz', async () => {
    showConfirm.mockResolvedValue(false);
    renderCards();

    deleteButton().click();
    await flush();

    expect(showConfirm).toHaveBeenCalledWith({
      title: 'Gönderi silinsin mi?',
      message: 'Bu işlem geri alınamaz.',
      confirmText: 'Sil',
      danger: true
    });
    expect(tweetService.deleteTweet).not.toHaveBeenCalled();
    expect($('.tweet-card')).not.toBeNull();
  });

  it('onay verilirse siler, kartı kaldırır, toast gösterir ve profil sayısını azaltır', async () => {
    renderCards([tweet({ id: 't1' }), tweet({ id: 't2' })], {
      extra: '<strong id="profile-tweet-count">5</strong>'
    });

    deleteButton().click();
    await flush();

    expect(tweetService.deleteTweet).toHaveBeenCalledWith('t1');
    expect(showToast).toHaveBeenCalledWith('Gönderi silindi.', { type: 'success' });
    expect([...app.querySelectorAll('.tweet-card')].map(card => card.dataset.tweetId)).toEqual(['t2']);
    expect($('#profile-tweet-count').textContent).toBe('4');
    expect($('.feed-status')).toBeNull();
  });

  it('son gönderi silinince ve başka sayfa yoksa boş durum metni gösterilir', async () => {
    renderCards([tweet()], { extra: '<button id="load-more-tweets" hidden></button>' });

    deleteButton().click();
    await flush();

    expect($('.tweet-feed .feed-status').textContent).toBe('Henüz gönderi bulunmuyor.');
  });

  it('yüklenecek başka sayfa varsa boş durum metni gösterilmez', async () => {
    renderCards([tweet()], { extra: '<button id="load-more-profile-tweets"></button>' });

    deleteButton().click();
    await flush();

    expect($('.tweet-card')).toBeNull();
    expect($('.feed-status')).toBeNull();
  });

  it('profil sayısı sıfırın altına inmez', async () => {
    renderCards([tweet()], { extra: '<strong id="profile-tweet-count">0</strong>' });

    deleteButton().click();
    await flush();

    expect($('#profile-tweet-count').textContent).toBe('0');
  });

  it('detay sayfasında silinince ana sayfaya döner, kart yerinde kalır', async () => {
    window.location.hash = '#tweet/t1';
    renderCards([tweet()], { wrapper: '<main class="tweet-detail-page"><section id="tweet-detail">{cards}</section></main>' });

    deleteButton().click();
    await flush();

    expect(tweetService.deleteTweet).toHaveBeenCalledWith('t1');
    expect(showToast).toHaveBeenCalledWith('Gönderi silindi.', { type: 'success' });
    expect(window.location.hash).toBe('#home');
    expect($('.tweet-card')).not.toBeNull();
  });

  it('hata olursa mesaj gösterilir, kart kalır, buton yeniden açılır', async () => {
    tweetService.deleteTweet.mockRejectedValue(new Error('Silinemedi.'));
    renderCards();

    deleteButton().click();
    await flush();
    expect(deleteButton().disabled).toBe(false);

    expect(showToast).toHaveBeenCalledWith('Silinemedi.', { type: 'error' });
    expect($('.tweet-card')).not.toBeNull();
  });

  it('gönderi kimliği yoksa onay sormadan hata gösterir', async () => {
    renderCards([tweet({ id: '' })]);

    deleteButton().click();
    await flush();

    expect(showToast).toHaveBeenCalledWith('Gönderi ID bulunamadı.', { type: 'error' });
    expect(showConfirm).not.toHaveBeenCalled();
  });
});

describe('paylaşma', () => {
  const shareButton = () => $('[data-action="share"]');
  const feedback = () => $('.share-feedback');
  const expectedUrl = (id = 't1') =>
    window.location.origin + window.location.pathname + '#tweet/' + encodeURIComponent(id);

  let clipboard;

  function setShareSheet({ share, coarse }) {
    Object.defineProperty(navigator, 'share', { value: share, configurable: true, writable: true });
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: coarse });
  }

  beforeEach(() => {
    clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
    setShareSheet({ share: undefined, coarse: false });
  });

  afterEach(() => {
    delete navigator.share;
  });

  it('dokunmatik cihazda paylaşım menüsü kullanılır, panoya kopyalanmaz', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setShareSheet({ share, coarse: true });
    renderCards([tweet({ id: 't 9' })]);

    shareButton().click();
    await flush();

    expect(share).toHaveBeenCalledWith({ url: expectedUrl('t 9') });
    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect(feedback()).toBeNull();
  });

  it('paylaşım menüsü kapatılırsa (AbortError) hiçbir şey yapılmaz', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('iptal'), { name: 'AbortError' }));
    setShareSheet({ share, coarse: true });
    renderCards();

    shareButton().click();
    await flush();

    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect(feedback()).toBeNull();
  });

  it('paylaşım menüsü başka hata verirse panoya kopyalanır', async () => {
    setShareSheet({ share: vi.fn().mockRejectedValue(new Error('desteklenmiyor')), coarse: true });
    renderCards();

    shareButton().click();
    await flush();

    expect(clipboard.writeText).toHaveBeenCalledWith(expectedUrl());
    expect(feedback().textContent).toBe('Bağlantı kopyalandı');
  });

  it('masaüstünde (share olsa bile) panoya kopyalar, geri bildirim 2 sn sonra kaybolur', async () => {
    const share = vi.fn();
    setShareSheet({ share, coarse: false });
    renderCards();

    shareButton().click();
    await flush();

    expect(share).not.toHaveBeenCalled();
    expect(clipboard.writeText).toHaveBeenCalledWith(expectedUrl());
    expect(feedback().textContent).toBe('Bağlantı kopyalandı');
    expect(feedback().className).toBe('share-feedback');
    expect(feedback().getAttribute('role')).toBe('status');
    expect(shareButton().nextElementSibling).toBe(feedback());

    await vi.advanceTimersByTimeAsync(1999);
    expect(feedback()).not.toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(feedback()).toBeNull();
  });

  it('panoya kopyalanamazsa hata geri bildirimi gösterilir', async () => {
    clipboard.writeText.mockRejectedValue(new Error('izin yok'));
    renderCards();

    shareButton().click();
    await flush();

    expect(feedback().textContent).toBe('Bağlantı kopyalanamadı');
    expect(feedback().classList.contains('is-error')).toBe(true);
  });

  it('art arda paylaşımda tek geri bildirim kalır', async () => {
    renderCards();

    shareButton().click();
    await flush();
    shareButton().click();
    await flush();

    expect(app.querySelectorAll('.share-feedback')).toHaveLength(1);
  });

  it('gönderi kimliği yoksa hiçbir şey yapılmaz', async () => {
    renderCards([tweet({ id: '' })]);

    shareButton().click();
    await flush();

    expect(clipboard.writeText).not.toHaveBeenCalled();
  });
});

describe('yanıtlar', () => {
  const replyButton = () => $('[data-action="reply"]');
  const form = () => $('.reply-composer');
  const textarea = () => $('.reply-composer textarea');
  const submitButton = () => $('.reply-composer button[type="submit"]');
  const replies = () => $('.tweet-replies');
  const reply = (id, content) => ({
    id, content, parentId: 't1', isDeleted: false, author: { username: 'ali', displayName: 'Ali' }
  });

  function type(value) {
    textarea().value = value;
    textarea().dispatchEvent(new Event('input', { bubbles: true }));
  }

  function submit() {
    const event = new Event('submit', { bubbles: true, cancelable: true });
    form().dispatchEvent(event);
    return event;
  }

  describe('yanıt alanı', () => {
    it('açılır, yanıtları yükler, odaklanır; tekrar basınca kapanır', async () => {
      tweetService.getTweetReplies.mockResolvedValue({ items: [reply('r1', 'İlk yanıt'), reply('r2', 'İkinci')] });
      renderCards();
      expect(form().hidden).toBe(true);

      replyButton().click();
      expect(form().hidden).toBe(false);
      expect(document.activeElement).toBe(textarea());
      expect(replies().textContent).toBe('Yanıtlar yükleniyor...');
      await flush();

      expect(tweetService.getTweetReplies).toHaveBeenCalledWith('t1');
      expect([...app.querySelectorAll('.tweet-reply p')].map(p => p.textContent)).toEqual(['İlk yanıt', 'İkinci']);
      expect(replies().dataset.loaded).toBe('true');

      replyButton().click();
      expect(form().hidden).toBe(true);
    });

    it('yanıtlar bir kez yüklenir; yeniden açınca istek gönderilmez', async () => {
      renderCards();

      replyButton().click();
      await flush();
      replyButton().click();
      replyButton().click();
      await flush();

      expect(tweetService.getTweetReplies).toHaveBeenCalledTimes(1);
      expect(replies().textContent).toBe('Henüz yanıt bulunmuyor.');
    });

    it('yanıtlar yüklenemezse hata yazılır', async () => {
      tweetService.getTweetReplies.mockRejectedValue(new Error('Sunucu hatası'));
      renderCards();

      replyButton().click();
      await flush();

      expect(replies().textContent).toBe('Yanıtlar yüklenemedi: Sunucu hatası');
      expect(replies().dataset.loaded).toBeUndefined();
    });

    it('gönderi kimliği yoksa hata yazılır, istek gönderilmez', async () => {
      renderCards([tweet({ id: '' })]);

      replyButton().click();
      await flush();

      expect(replies().textContent).toBe('Gönderi ID bulunamadı.');
      expect(tweetService.getTweetReplies).not.toHaveBeenCalled();
    });

    it('kart yükleme sırasında kaldırılırsa sonuç yazılmaz', async () => {
      let resolveReplies;
      tweetService.getTweetReplies.mockReturnValue(new Promise(resolve => { resolveReplies = resolve; }));
      renderCards();
      replyButton().click();
      const container = replies();

      app.innerHTML = '';
      resolveReplies({ items: [reply('r1', 'Geç yanıt')] });
      await flush();

      expect(container.textContent).toBe('Yanıtlar yükleniyor...');
    });
  });

  describe('karakter sayacı', () => {
    it.each([
      ['Merhaba', '7/280', false],
      ['   ', '0/280', true],
      ['  boşluklu  ', '8/280', false],
      ['😀😀', '2/280', false],
      ['a'.repeat(280), '280/280', false],
      ['a'.repeat(281), '281/280', true]
    ])('"%s" → %s, buton kapalı: %s', (value, counter, disabled) => {
      renderCards();

      type(value);

      expect($('.reply-counter').textContent).toBe(counter);
      expect(submitButton().disabled).toBe(disabled);
    });

    it('yanıt kutusu dışındaki yazma alanları sayacı etkilemez', () => {
      renderCards([tweet()], { extra: '<textarea id="baska"></textarea>' });

      const other = $('#baska');
      other.value = 'abc';
      other.dispatchEvent(new Event('input', { bubbles: true }));

      expect($('.reply-counter').textContent).toBe('0/280');
    });
  });

  describe('yanıt gönderme', () => {
    it('createTweet doğru parentId ile çağrılır; kutu temizlenir, sayı artar, liste yenilenir', async () => {
      tweetService.getTweetReplies
        .mockResolvedValueOnce({ items: [reply('r1', 'Eski')] })
        .mockResolvedValueOnce({ items: [reply('r-yeni', 'Yeni yanıt'), reply('r1', 'Eski')] });
      renderCards([tweet({ replyCount: 1 })]);
      replyButton().click();
      await flush();

      type('  Yeni yanıt  ');
      const event = submit();
      expect(event.defaultPrevented).toBe(true);
      expect(submitButton().disabled).toBe(true);
      expect(submitButton().textContent).toBe('Gönderiliyor...');
      await flush();

      expect(tweetService.createTweet).toHaveBeenCalledWith('Yeni yanıt', 't1');
      expect(textarea().value).toBe('');
      expect($('.reply-counter').textContent).toBe('0/280');
      expect(form().hidden).toBe(true);
      expect($('.reply-count').textContent).toBe('2');
      expect(tweetService.getTweetReplies).toHaveBeenCalledTimes(2);
      expect([...app.querySelectorAll('.tweet-reply p')].map(p => p.textContent)).toEqual(['Yeni yanıt', 'Eski']);
      expect(replies().dataset.loaded).toBe('true');
      expect(submitButton().textContent).toBe('Yanıtla');
      expect(submitButton().disabled).toBe(true);
    });

    it('boş yanıt gönderilemez', async () => {
      renderCards();
      replyButton().click();
      await flush();

      textarea().value = '   ';
      submit();
      await flush();

      expect(tweetService.createTweet).not.toHaveBeenCalled();
    });

    it('buton kapalıyken (ör. 280 karakter aşıldı) gönderilmez', async () => {
      renderCards();
      replyButton().click();
      await flush();

      type('a'.repeat(281));
      submit();
      await flush();

      expect(tweetService.createTweet).not.toHaveBeenCalled();
    });

    it('gönderme hata verirse mesaj gösterilir; yazı ve form yerinde kalır, buton açılır', async () => {
      tweetService.createTweet.mockRejectedValue(new Error('Yanıt gönderilemedi.'));
      renderCards();
      replyButton().click();
      await flush();

      type('Yanıtım');
      submit();
      await flush();

      expect(showToast).toHaveBeenCalledWith('Yanıt gönderilemedi.', { type: 'error' });
      expect(textarea().value).toBe('Yanıtım');
      expect(form().hidden).toBe(false);
      expect($('.reply-count').textContent).toBe('1');
      expect(submitButton().textContent).toBe('Yanıtla');
      expect(submitButton().disabled).toBe(false);
    });

    it('yanıt kaydedilip liste yenilenemezse bilgi yazılır', async () => {
      renderCards();
      replyButton().click();
      await flush();
      tweetService.getTweetReplies.mockRejectedValue(new Error('Zaman aşımı'));

      type('Yanıtım');
      submit();
      await flush();

      expect(tweetService.createTweet).toHaveBeenCalledWith('Yanıtım', 't1');
      expect(replies().textContent).toBe('Yanıt kaydedildi ancak liste yenilenemedi: Zaman aşımı');
      expect(replies().dataset.loaded).toBeUndefined();
      expect($('.reply-count').textContent).toBe('2');
    });

    it('yanıt formu dışındaki formların gönderimine karışılmaz', () => {
      renderCards([tweet()], { extra: '<form id="baska"><button type="submit">Gönder</button></form>' });

      const event = new Event('submit', { bubbles: true, cancelable: true });
      $('#baska').dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
    });
  });
});

describe('ilgisiz tıklamalar', () => {
  it('data-action olmayan butonlar ve kart dışı butonlar hiçbir şey yapmaz', async () => {
    renderCards([tweet()], { extra: '<button data-action="like" id="disarida">x</button>' });

    $('#disarida').click();
    $('.reply-composer button[type="submit"]').click();
    await flush();

    expect(tweetService.likeTweet).not.toHaveBeenCalled();
    expect(showToast).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('#home');
  });
});
