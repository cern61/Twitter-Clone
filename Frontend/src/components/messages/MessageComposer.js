// Açık sohbetin altındaki mesaj yazma formu ve gönderme işlemi.
// Gönderim başarılı olunca onSent() beklenir (mesajları ve listeyi yenilemek için).
import { sendMessage } from '../../services/messageService.js';

// panel: sohbet paneli; kullanıcı başka sohbete geçtiyse sonuç yazılmaz.
export function createMessageComposer({ username, panel, onSent }) {
  const form = document.createElement('form');

  form.className = 'message-composer';

  const textarea = document.createElement('textarea');

  textarea.placeholder = 'Mesajını yaz...';
  textarea.maxLength = 2000; // UTF-16 birimi; asıl 1000 sınırı sunucuda
  textarea.required = true;

  const submitButton = document.createElement('button');

  submitButton.type = 'submit';
  submitButton.className = 'btn btn-primary';
  submitButton.textContent = 'Gönder';

  const status = document.createElement('p');

  status.className = 'message-status';
  status.setAttribute('role', 'status');

  form.append(textarea, submitButton, status);

  form.addEventListener('submit', async event => {
    event.preventDefault();

    const content = textarea.value.trim();

    if (!content || submitButton.disabled) return;

    submitButton.disabled = true;
    submitButton.textContent = 'Gönderiliyor...';

    status.textContent = '';

    try {
      await sendMessage(username, content);

      if (
        !panel.isConnected ||
        panel.dataset.username !== username
      ) return;

      textarea.value = '';

      status.textContent = 'Mesaj gönderildi.';

      await onSent?.();

    } catch (error) {
      status.textContent =
        `Hata: ${error.message}`;

    } finally {
      if (submitButton.isConnected) {
        submitButton.disabled = false;
        submitButton.textContent = 'Gönder';
      }
    }
  });

  return form;
}
