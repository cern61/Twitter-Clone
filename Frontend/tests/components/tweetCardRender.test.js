import { describe, expect, it } from 'vitest';
import { renderTweetCard } from '../../src/components/TweetCard.js';
import { renderToDom, XSS_PAYLOADS } from '../helpers.js';

// tweetCard.test.js temel durumları kapsar; bu dosya sınır değerleri,
// erişilebilirlik etiketlerini ve farklı XSS denemelerini kontrol eder.

function renderCard(tweet) {
  return renderToDom(renderTweetCard(tweet)).querySelector('.tweet-card');
}

describe('TweetCard görünümü', () => {
  it('tweet içeriğini, adı, kullanıcı adını ve avatar harfini gösterir', () => {
    const card = renderCard({
      id: 't1', displayName: 'Ali Test', username: '@ali_test', avatar: 'A', content: 'Merhaba dünya'
    });

    expect(card.dataset.tweetId).toBe('t1');
    expect(card.querySelector('.tweet-content').textContent).toBe('Merhaba dünya');
    expect(card.querySelector('.tweet-author').textContent).toBe('Ali Test');
    expect(card.querySelector('.tweet-profile-link').textContent).toBe('@ali_test');
    expect(card.querySelector('.tweet-avatar').textContent).toBe('A');
  });

  it('kullanıcı adındaki @ işaretini profil linkinde tekrarlamaz', () => {
    const card = renderCard({ username: '@ali_test' });

    expect(card.querySelector('.tweet-profile-link').getAttribute('href')).toBe('#profile/ali_test');
    expect(card.querySelector('.tweet-author').getAttribute('href')).toBe('#profile/ali_test');
    expect(card.querySelector('.tweet-profile-link').textContent).toBe('@ali_test');
  });

  it('negatif veya geçersiz beğeni ve yanıt sayılarını 0 gösterir', () => {
    const card = renderCard({ likeCount: -3, replyCount: 'abc' });

    expect(card.querySelector('.like-count').textContent).toBe('0');
    expect(card.querySelector('.reply-count').textContent).toBe('0');
  });

  it('beğenilmemiş tweette "Beğen", beğenilmişte "Beğeniyi kaldır" etiketi kullanır', () => {
    const liked = renderCard({ isLiked: true }).querySelector('[data-action="like"]');
    const notLiked = renderCard({ isLiked: false }).querySelector('[data-action="like"]');

    expect(liked.getAttribute('aria-label')).toBe('Beğeniyi kaldır');
    expect(notLiked.getAttribute('aria-label')).toBe('Beğen');
    expect(notLiked.classList.contains('is-liked')).toBe(false);
    expect(notLiked.getAttribute('aria-pressed')).toBe('false');
  });

  it('yanıt kutusu başta gizlidir, sayaç 280 sınırını gösterir ve gönder butonu pasiftir', () => {
    const form = renderCard({}).querySelector('.reply-composer');

    expect(form.hidden).toBe(true);
    expect(form.querySelector('.reply-counter').textContent).toBe('0/280');
    expect(form.querySelector('button[type="submit"]').disabled).toBe(true);
  });

  describe('güvenlik (XSS)', () => {
    it.each(XSS_PAYLOADS)('tweet içeriğindeki kod çalışmaz, düz metin olarak görünür: %s', (payload) => {
      const card = renderCard({ content: payload });
      const content = card.querySelector('.tweet-content');

      expect(content.textContent).toBe(payload);
      expect(content.children).toHaveLength(0);
      expect(card.querySelector('script, img, [onerror], [onload]')).toBeNull();
    });

    it('ad, kullanıcı adı ve avatar harfindeki HTML etiketleri çalışmaz', () => {
      const card = renderCard({
        displayName: '<b>kalın</b>',
        username: '<img src=x onerror=alert(1)>',
        avatar: '<script>alert(1)</script>'
      });

      expect(card.querySelector('.tweet-author').textContent).toBe('<b>kalın</b>');
      expect(card.querySelector('.tweet-avatar').textContent).toBe('<script>alert(1)</script>');
      expect(card.querySelector('b, img, script, [onerror]')).toBeNull();
    });

    it('tweet id\'si ve görünen ad ile HTML özniteliğinden kaçılamaz', () => {
      const card = renderCard({ id: '" onmouseover="alert(1)', displayName: '" onfocus="alert(1)' });

      expect(card.dataset.tweetId).toBe('" onmouseover="alert(1)');
      expect(card.hasAttribute('onmouseover')).toBe(false);
      expect(card.querySelector('.tweet-avatar').getAttribute('aria-label')).toBe('" onfocus="alert(1) profili');
      expect(card.querySelector('[onfocus]')).toBeNull();
    });

    it('profil linkindeki kullanıcı adı URL için kodlanır', () => {
      const link = renderCard({ username: 'a/b?c#d' }).querySelector('.tweet-profile-link');

      expect(link.getAttribute('href')).toBe('#profile/a%2Fb%3Fc%23d');
    });

    it('data: adresli avatar resim olarak yüklenmez, avatar harfi gösterilir', () => {
      const card = renderCard({ avatarUrl: 'data:image/svg+xml,<svg onload=alert(1)>', avatar: 'A' });

      expect(card.querySelector('.tweet-avatar img')).toBeNull();
      expect(card.querySelector('.tweet-avatar').textContent).toBe('A');
    });
  });
});
