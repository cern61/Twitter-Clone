import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPoller } from '../../src/utils/poller.js';

function setHidden(hidden) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('createPoller', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setHidden(false);
  });

  afterEach(() => {
    vi.useRealTimers();
    setHidden(false);
  });

  it('işi belirtilen aralıkla çalıştırır', async () => {
    const task = vi.fn(async () => {});
    const poller = createPoller({ task, intervalMs: 5000 });

    poller.start();
    await vi.advanceTimersByTimeAsync(4999);
    expect(task).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(task).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(10000);
    expect(task).toHaveBeenCalledTimes(3);

    poller.stop();
  });

  it('önceki iş bitmeden yenisini başlatmaz', async () => {
    let finish;
    const task = vi.fn(() => new Promise(resolve => { finish = resolve; }));
    const poller = createPoller({ task, intervalMs: 1000 });

    poller.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(task).toHaveBeenCalledTimes(1);

    finish();
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(2);

    poller.stop();
  });

  it('sekme gizliyken çalışmaz, sekmeye dönünce hemen çalışır', async () => {
    const task = vi.fn(async () => {});
    const poller = createPoller({ task, intervalMs: 1000 });

    poller.start();
    setHidden(true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(task).not.toHaveBeenCalled();

    setHidden(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(task).toHaveBeenCalledTimes(1);

    poller.stop();
  });

  it('isActive false dönünce (sayfadan çıkılınca) kendini kapatır', async () => {
    let active = true;
    const task = vi.fn(async () => {});
    const poller = createPoller({ task, intervalMs: 1000, isActive: () => active });

    poller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(1);

    active = false;
    await vi.advanceTimersByTimeAsync(1000);
    expect(poller.isRunning).toBe(false);

    active = true;
    await vi.advanceTimersByTimeAsync(5000);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('stop sonrası çalışmaz; ikinci start ikinci bir zamanlayıcı açmaz', async () => {
    const task = vi.fn(async () => {});
    const poller = createPoller({ task, intervalMs: 1000 });

    poller.start();
    poller.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(task).toHaveBeenCalledTimes(1);

    poller.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(task).toHaveBeenCalledTimes(1);
  });

  it('işteki hata zamanlayıcıyı durdurmaz', async () => {
    const task = vi.fn()
      .mockRejectedValueOnce(new Error('ağ hatası'))
      .mockResolvedValue(undefined);
    const poller = createPoller({ task, intervalMs: 1000 });

    poller.start();
    await vi.advanceTimersByTimeAsync(2000);
    expect(task).toHaveBeenCalledTimes(2);
    expect(poller.isRunning).toBe(true);

    poller.stop();
  });
});
