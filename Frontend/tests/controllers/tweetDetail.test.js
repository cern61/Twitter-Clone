import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { login } from '../helpers.js';

// Gönderi detay sayfası (loadTweetDetail). tweetService taklit edilir; kart ve yanıtlar gerçek HTML ile çizilir.

vi.mock('../../src/services/tweetService.js', () => ({ getTweet: vi.fn(), getTweetReplies: vi.fn() }));
vi.mock('../../src/components/NavBadges.js', () => ({ refreshNavBadges: vi.fn() }));

let getTweet;
let getTweetReplies;
let loadTweetDetail;

// dom.js, #app elemanını modül yüklenirken aradığı için önce oluşturulur.
beforeAll(async () => {
  document.body.innerHTML = '<div id="app"></div>';
  ({ getTweet, getTweetReplies } = await import('../../src/services/tweetService.js'));
  ({ loadTweetDetail } = await import('../../src/controllers/tweetDetailController.js'));
});

const author = { id: 'u1', username: 'ali', displayName: 'Ali' };
const tweet = (extra = {}) => ({
  id: 't1', parentId: null, isDeleted: false, content: 'Merhaba', createdAt: '2026-12-16T10:00:00Z',
  author, likeCount: 0, replyCount: 1, ...extra
});
const reply = (content, extra = {}) => tweet({ id: content, parentId: 't1', content, ...extra });

const detail = () => document.querySelector('#tweet-detail');
const replies = () => detail().querySelector('.tweet-replies');

beforeEach(() => {
  sessionStorage.clear();
  login('abc');
  window.location.hash = '#tweet/t1';
  getTweet.mockReset();
  getTweetReplies.mockReset();
});

describe('gönderi detay sayfası', () => {
  it('gönderiyi ve görünür yanıtlarını çizer', async () => {
    getTweet.mockResolvedValue(tweet());
    getTweetReplies.mockResolvedValue({ items: [reply('İlk yanıt'), reply('Silinen', { isDeleted: true })] });

    await loadTweetDetail('t1');

    expect(getTweet).toHaveBeenCalledWith('t1');
    expect(detail().querySelector('.tweet-card').textContent).toContain('Merhaba');
    expect(replies().querySelectorAll('.tweet-reply')).toHaveLength(1);
    expect(replies().textContent).toContain('İlk yanıt');
    expect(replies().dataset.loaded).toBe('true');
    expect(document.querySelector('a.profile-back').getAttribute('href')).toBe('#home');
  });

  it('id boşsa istek göndermeden "Gönderi bulunamadı." yazar', async () => {
    await loadTweetDetail('');

    expect(detail().textContent).toBe('Gönderi bulunamadı.');
    expect(getTweet).not.toHaveBeenCalled();
  });

  it.each([
    ['olmayan', null],
    ['silinmiş', tweet({ isDeleted: true })],
    ['içeriği gelmeyen', tweet({ content: null })],
    ['içeriği boş', tweet({ content: '  ' })]
  ])('%s gönderide "Gönderi bulunamadı." yazar, yanıtları istemez', async (_, result) => {
    getTweet.mockResolvedValue(result);

    await loadTweetDetail('t1');

    expect(detail().textContent).toBe('Gönderi bulunamadı.');
    expect(getTweetReplies).not.toHaveBeenCalled();
  });

  it('gönderi yüklenemezse hatayı düz metin gösterir', async () => {
    getTweet.mockRejectedValue(new Error('<b>Sunucu hatası</b>'));

    await loadTweetDetail('t1');

    expect(detail().textContent).toBe('Gönderi yüklenemedi: <b>Sunucu hatası</b>');
    expect(detail().querySelector('b')).toBeNull();
  });

  it('yanıtlar yüklenemezse gönderi ekranda kalır', async () => {
    getTweet.mockResolvedValue(tweet());
    getTweetReplies.mockRejectedValue(new Error('Bağlantı yok'));

    await loadTweetDetail('t1');

    expect(detail().querySelector('.tweet-card').textContent).toContain('Merhaba');
    expect(replies().textContent).toBe('Yanıtlar yüklenemedi: Bağlantı yok');
    expect(replies().dataset.loaded).not.toBe('true');
  });

  it.each([
    ['cevap', () => getTweet.mockImplementation(async () => { window.location.hash = '#home'; return tweet(); })],
    ['hata', () => getTweet.mockImplementation(async () => { window.location.hash = '#home'; throw new Error('x'); })]
  ])('%s gelmeden başka sayfaya geçildiyse ekrana yazmaz', async (_, prepare) => {
    prepare();

    await loadTweetDetail('t1');

    expect(detail().textContent.trim()).toBe('Gönderi yükleniyor...');
    expect(getTweetReplies).not.toHaveBeenCalled();
  });
});
