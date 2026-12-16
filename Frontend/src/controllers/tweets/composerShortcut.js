// Sol menüdeki "Gönderi Oluştur" kısayolu: yazma kutusu bu sayfadaysa ona odaklanır,
// değilse isteği kaydedip ana sayfaya gider (ana sayfa açılınca kutuya odaklanır).
import { app } from '../../utils/dom.js';

export function focusComposer() {
  const composer = app.querySelector('#tweet-content');

  if (composer) {
    composer.scrollIntoView({ behavior: 'smooth', block: 'center' });
    composer.focus();
  } else {
    sessionStorage.setItem('focusComposer', 'true');
    window.location.hash = '#home';
  }
}
