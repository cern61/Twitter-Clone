import { apiRequest } from './apiClient.js';
import { saveSession } from './session.js';

// Giriş ve kayıt: token gerekmez, 401 (yanlış şifre) oturum kapatma sayılmaz.
async function sendAuthRequest(endpoint, payload) {
  const data = await apiRequest(`/api/auth/${endpoint}`, {
    method: 'POST',
    body: payload,
    auth: false
  });

  if (!data?.accessToken) {
    throw new Error('API yanıtında accessToken bulunamadı.');
  }

  saveSession(data.accessToken, data.user);

  return data;
}

export function registerUser(userData) {
  return sendAuthRequest('register', {
    username: userData.username.trim(),
    displayName: userData.displayName.trim(),
    email: userData.email.trim(),
    password: userData.password
  });
}

export function loginUser(userData) {
  return sendAuthRequest('login', {
    login: userData.login.trim(),
    password: userData.password
  });
}
