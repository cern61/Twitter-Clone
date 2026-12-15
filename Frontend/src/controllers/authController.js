import {
  loginUser,
  registerUser
} from '../services/authService.js';
import { showMessage } from '../utils/dom.js';

// Login form işlemi
export function bindLoginForm() {
  const form = document.querySelector('#login-form');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const button = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);

    button.disabled = true;
    button.textContent = 'Giriş yapılıyor...';

    showMessage('login-message', '');

    try {
      await loginUser({
        login: formData.get('identifier'),
        password: formData.get('password')
      });

      window.location.hash = '#home';

    } catch (error) {
      showMessage('login-message', error.message);

    } finally {
      button.disabled = false;
      button.textContent = 'Giriş Yap';
    }
  });
}

// Register form işlemi
export function bindRegisterForm() {
  const form = document.querySelector('#register-form');

  if (!form) return;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const button = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);

    button.disabled = true;
    button.textContent = 'Kayıt yapılıyor...';

    showMessage('register-message', '');

    try {
      await registerUser({
        username: formData.get('username'),
        displayName: formData.get('displayName'),
        email: formData.get('email'),
        password: formData.get('password')
      });

      // Kayıt cevabı token içerir; kullanıcı zaten giriş yapmış olur.
      window.location.hash = '#home';

    } catch (error) {
      showMessage('register-message', error.message);

    } finally {
      button.disabled = false;
      button.textContent = 'Kayıt Ol';
    }
  });
}
