// Oturum bilgileri (token ve kullanıcı) yalnızca bu dosyadan okunur ve yazılır.
const TOKEN_KEY = 'authToken';
const USER_KEY = 'authUser';

// Girişte gelen token ve kullanıcıyı saklar.
export function saveSession(token, user) {
  sessionStorage.setItem(TOKEN_KEY, token);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
}

// Saklanan token (yoksa null).
export function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

// Oturum açık mı (token var mı)?
export function isLoggedIn() {
  return Boolean(getToken());
}

// Oturumdaki kullanıcı (yoksa veya kayıt bozuksa null).
export function getCurrentUser() {
  try {
    return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
  } catch {
    return null;
  }
}

// Oturum bilgilerini temizler.
export function clearSession() {
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

// Saklanan oturum kullanıcısını yeni bilgilerle birleştirir (token'a dokunmaz).
// Oturumda kullanıcı yoksa hiçbir şey yapmaz.
export function updateSessionUser(changes) {
  const user = getCurrentUser();

  if (!user || !changes) return;

  sessionStorage.setItem(USER_KEY, JSON.stringify({ ...user, ...changes }));
}

// 401 cevabında token geçersizdir (süresi dolmuş olabilir):
// oturumu kapatıp giriş sayfasına yönlendirir.
export function handleUnauthorized(response) {
  if (response?.status !== 401) return;

  clearSession();

  if (window.location.hash !== '#login') {
    window.location.hash = '#login';
  }

  throw new Error('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
}
