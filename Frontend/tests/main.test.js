import { expect, it, vi } from 'vitest';

vi.mock('../src/style.css', () => ({}));
vi.mock('../src/router.js', () => ({ renderApp: vi.fn() }));
vi.mock('../src/controllers/tweetInteractions.js', () => ({ bindTweetInteractions: vi.fn() }));
vi.mock('../src/components/NavBadges.js', () => ({ startNavBadgePolling: vi.fn() }));

it('uygulama açılışta bir kez çizilir, adres değişince yeniden çizilir', async () => {
  const { renderApp } = await import('../src/router.js');
  const { bindTweetInteractions } = await import('../src/controllers/tweetInteractions.js');
  const { startNavBadgePolling } = await import('../src/components/NavBadges.js');

  await import('../src/main.js');

  expect(bindTweetInteractions).toHaveBeenCalledOnce();
  expect(startNavBadgePolling).toHaveBeenCalledOnce();
  expect(renderApp).toHaveBeenCalledOnce();

  window.dispatchEvent(new Event('hashchange'));
  expect(renderApp).toHaveBeenCalledTimes(2);
});
