import { describe, expect, it } from 'vitest';
import { renderTweetCard } from '../../src/components/TweetCard.js';

function render(tweet) {
  const container = document.createElement('div');
  container.innerHTML = renderTweetCard(tweet);
  return container.querySelector('.tweet-card');
}

describe('renderTweetCard', () => {
  it('içerik ve adları metin olarak gösterir (XSS yok)', () => {
    const card = render({
      id: 't1',
      displayName: '<img src=x onerror=alert(1)>',
      username: 'ali',
      content: '<script>alert(1)</script>'
    });

    expect(card.querySelector('script')).toBeNull();
    expect(card.querySelector('img[src="x"]')).toBeNull();
    expect(card.querySelector('.tweet-content').textContent).toBe('<script>alert(1)</script>');
  });

  it('yalnızca http(s) avatar adresini kullanır', () => {
    expect(render({ avatarUrl: 'javascript:alert(1)', avatar: 'A' }).querySelector('.tweet-avatar img')).toBeNull();
    expect(render({ avatarUrl: 'https://example.com/a.png' }).querySelector('.tweet-avatar img').getAttribute('src'))
      .toBe('https://example.com/a.png');
  });

  it('beğeni durumunu, sayıları ve profil bağlantısını gösterir', () => {
    const card = render({ id: 't1', username: '@veli', likeCount: 3, replyCount: 2, isLiked: true });
    const like = card.querySelector('[data-action="like"]');

    expect(card.dataset.tweetId).toBe('t1');
    expect(like.classList.contains('is-liked')).toBe(true);
    expect(like.getAttribute('aria-pressed')).toBe('true');
    expect(card.querySelector('.like-count').textContent).toBe('3');
    expect(card.querySelector('.reply-count').textContent).toBe('2');
    expect(card.querySelector('.tweet-profile-link').getAttribute('href')).toBe('#profile/veli');
  });

  it('sil butonu yalnızca gönderi sahibine görünür', () => {
    expect(render({ isOwner: false }).querySelector('[data-action="delete"]')).toBeNull();
    expect(render({ isOwner: true }).querySelector('[data-action="delete"]')).not.toBeNull();
  });

  it('zaman yoksa zaman alanı çizilmez, varsa kısa biçimde gösterilir', () => {
    expect(render({}).querySelector('.tweet-time')).toBeNull();
    expect(render({ createdAt: new Date().toISOString() }).querySelector('.tweet-time').textContent).toBe('şimdi');
  });
});
