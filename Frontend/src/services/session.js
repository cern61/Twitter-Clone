// Oturum bilgilerini temizler.
export function clearSession() {
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('authUser');
}

// Saklanan oturum kullanıcısını yeni bilgilerle birleştirir (token'a dokunmaz).
// Oturumda kullanıcı yoksa hiçbir şey yapmaz.
export function updateSessionUser(changes) {
  let user;

  try {
    user = JSON.parse(sessionStorage.getItem('authUser') || 'null');
  } catch {
    user = null;
  }

  if (!user || !changes) return;

  sessionStorage.setItem('authUser', JSON.stringify({ ...user, ...changes }));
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
