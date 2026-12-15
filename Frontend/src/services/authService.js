import { apiRequest } from './apiClient.js';

// Giriş ve kayıt: token gerekmez, 401 (yanlış şifre) oturum kapatma sayılmaz.
async function sendAuthRequest(endpoint, payload) {
  const data = await apiRequest(`/api/auth/${endpoint}`, {
    method: 'POST',
    body: payload,
    auth: false
  });

  if (!data?.accessToken) {
    throw Error('API yanıtında accessToken bulunamadı.');
  }

  sessionStorage.setItem('authToken', data.accessToken);
  sessionStorage.setItem('authUser', JSON.stringify(data.user));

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
