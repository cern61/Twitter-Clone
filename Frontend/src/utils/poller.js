// Belli aralıklarla bir işi çalıştıran zamanlayıcı.
// - Önceki iş bitmeden yenisini başlatmaz.
// - Sekme gizliyken çalışmaz; sekmeye dönülünce hemen bir kez çalışır.
// - isActive() false dönerse (ör. sayfadan çıkıldıysa) kendini kapatır.
// - İşteki hatalar yutulur; bir sonraki turda tekrar denenir.
export function createPoller({ task, intervalMs, isActive = () => true }) {
  let timerId = null;
  let running = false;
  let stopped = true;

  async function tick() {
    if (stopped) return;

    if (!isActive()) {
      stop();
      return;
    }

    if (document.hidden || running) return;

    running = true;

    try {
      await task();
    } catch {
      // Geçici hata: bir sonraki turda tekrar denenir.
    } finally {
      running = false;
    }
  }

  function onVisibilityChange() {
    if (!document.hidden) void tick();
  }

  function start() {
    if (!stopped) return;

    stopped = false;
    timerId = setInterval(tick, intervalMs);
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function stop() {
    stopped = true;
    clearInterval(timerId);
    timerId = null;
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }

  return {
    start,
    stop,
    tick,
    get isRunning() {
      return !stopped;
    }
  };
}
