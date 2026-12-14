// Oturum bilgilerini temizler.
export function clearSession() {
  sessionStorage.removeItem('authToken');
  sessionStorage.removeItem('authUser');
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
