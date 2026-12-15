// Tarayıcının confirm() penceresi yerine uygulamanın kendi onay penceresi.
// Promise<boolean> döner: onaylanırsa true, vazgeçilirse (Esc, arka plan, Vazgeç) false.
export function showConfirm({
  title = 'Emin misin?',
  message = '',
  confirmText = 'Onayla',
  cancelText = 'Vazgeç',
  danger = false
} = {}) {
  return new Promise(resolve => {
    const previousFocus = document.activeElement;

    const overlay = document.createElement('div');
    overlay.className = 'confirm-overlay';

    const dialog = document.createElement('div');
    dialog.className = 'confirm-dialog';
    dialog.setAttribute('role', 'alertdialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.setAttribute('aria-describedby', 'confirm-message');

    const heading = document.createElement('h2');
    heading.id = 'confirm-title';
    heading.textContent = title;

    const text = document.createElement('p');
    text.id = 'confirm-message';
    text.textContent = message;

    const actions = document.createElement('div');
    actions.className = 'confirm-actions';

    const cancelButton = document.createElement('button');
    cancelButton.type = 'button';
    cancelButton.className = 'btn btn-outline';
    cancelButton.textContent = cancelText;

    const confirmButton = document.createElement('button');
    confirmButton.type = 'button';
    confirmButton.className = `btn ${danger ? 'btn-danger' : 'btn-primary'}`;
    confirmButton.textContent = confirmText;

    actions.append(cancelButton, confirmButton);
    dialog.append(heading, text, actions);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    const close = result => {
      document.removeEventListener('keydown', onKeydown, true);
      overlay.remove();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
      resolve(result);
    };

    function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(false);
        return;
      }

      // Odak pencerenin dışına çıkmasın.
      if (event.key === 'Tab') {
        const first = cancelButton;
        const last = confirmButton;

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    cancelButton.addEventListener('click', () => close(false));
    confirmButton.addEventListener('click', () => close(true));
    overlay.addEventListener('click', event => {
      if (event.target === overlay) close(false);
    });
    document.addEventListener('keydown', onKeydown, true);

    // Geri alınamayan işlemlerde odak "Vazgeç"te başlar.
    (danger ? cancelButton : confirmButton).focus();
  });
}
