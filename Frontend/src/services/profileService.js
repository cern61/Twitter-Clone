import { apiRequest } from './apiClient.js';
import { isLoggedIn, updateSessionUser } from './session.js';

// Backend'de /api/users altındaki sabit GET yolları: bu adlarla profil istenirse profil
// yerine arama/öneri listesi döner. Bu adlarla kayıt olunamadığı için "bulunamadı" sayılırlar.
// Liste, Backend/Endpoints/UserEndpoints.cs'teki ReservedUsernames ile aynı olmalıdır
// (orada da büyük/küçük harf duyarsızdır).
const RESERVED_USERNAMES = new Set(['search', 'suggestions']);

export async function getUserProfile(username) {
  if (!username?.trim()) {
    throw new Error('Kullanıcı adı belirtilmedi.');
  }

  if (RESERVED_USERNAMES.has(username.trim().toLowerCase())) {
    // İstek göndermeden, backend'in olmayan kullanıcıdaki 404 cevabıyla aynı sonuç.
    const error = new Error('Bu kullanıcı bulunamadı.');
    error.status = 404;
    throw error;
  }

  const data = await apiRequest(
    `/api/users/${encodeURIComponent(username.trim())}`,
    { errorPrefix: 'Profil isteği başarısız.' }
  );

  if (!data?.username) {
    throw new TypeError('Profil verisi beklenen formatta değil.');
  }

  return data;
}

export async function getUserTweets(username, cursor = null) {
  // Beğeni durumunun (isLiked) doğru gelmesi için token gönderilir.
  const data = await apiRequest(
    `/api/users/${encodeURIComponent(username.trim())}/tweets`,
    {
      query: { cursor: cursor || null, includeReplies: false },
      networkError: 'Profil gönderilerine ulaşılamadı.',
      errorPrefix: 'API hatası.'
    }
  );

  if (!Array.isArray(data?.items)) {
    throw new TypeError('Gönderi verisi beklenen formatta değil.');
  }

  return data;
}

export async function updateMyProfile(profileData) {
  if (!isLoggedIn()) {
    throw new Error('Profil düzenlemek için giriş yapmalısınız.');
  }

  const changes = {
    displayName: profileData.displayName,
    bio: profileData.bio || null,
    location: profileData.location || null,
    website: profileData.website || null,
    avatarUrl: profileData.avatarUrl || null
  };

  const data = await apiRequest('/api/users/me', {
    method: 'PUT',
    body: changes,
    networkError: 'Profil güncellenirken sunucuya bağlanılamadı.',
    errorPrefix: 'Profil güncellenemedi.'
  });

  // Sol menüdeki kullanıcı kartı güncel bilgiyi göstersin.
  // Sunucu güncel profili döndürürse o, döndürmezse gönderilen alanlar kullanılır.
  updateSessionUser(data?.username ? data : changes);

  return data;
}


// Profil fotoğrafının türünü ve boyutunu kontrol eder; geçersizse hata fırlatır.
export function validateAvatarFile(file) {
  if (!file) {
    throw new Error('Lütfen bir fotoğraf seçin.');
  }

  const allowedTypes = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error('Yalnızca JPEG, PNG ve WebP dosyaları kabul edilir.');
  }

  if (file.size > 4 * 1024 * 1024) {
    throw new Error('Fotoğraf boyutu 4 MB sınırını aşamaz.');
  }
}

export async function uploadAvatar(file) {
  if (!isLoggedIn()) {
    throw new Error('Fotoğraf yüklemek için giriş yapmalısınız.');
  }

  validateAvatarFile(file);

  const formData = new FormData();
  formData.append('file', file);

  return apiRequest('/api/users/me/avatar', {
    method: 'POST',
    formData,
    networkError: 'Fotoğraf yüklenirken sunucuya bağlanılamadı.',
    errorPrefix: 'Fotoğraf yüklenemedi.'
  });
}


// Takip/takipçi uçlarının yolunu oluşturur.
function getUserRelationPath(username, action) {
  const cleanUsername = String(username || '')
    .trim()
    .replace(/^@/, '');

  if (!cleanUsername) {
    throw new Error('Kullanıcı adı belirtilmedi.');
  }

  return `/api/users/${encodeURIComponent(cleanUsername)}/${action}`;
}

export async function getUserFollowers(username) {
  const data = await apiRequest(getUserRelationPath(username, 'followers'), {
    networkError: 'Takipçi listesine ulaşılamadı.',
    errorPrefix: 'API hatası.'
  });

  if (!Array.isArray(data)) {
    throw new TypeError('Takipçi verisi beklenen formatta değil.');
  }

  return data;
}

export async function getUserFollowing(username) {
  const data = await apiRequest(getUserRelationPath(username, 'following'), {
    networkError: 'Takip edilen listesine ulaşılamadı.',
    errorPrefix: 'API hatası.'
  });

  if (!Array.isArray(data)) {
    throw new TypeError('Takip edilen verisi beklenen formatta değil.');
  }

  return data;
}

async function changeFollowStatus(username, method) {
  if (!isLoggedIn()) {
    throw new Error('Bu işlem için giriş yapmalısınız.');
  }

  await apiRequest(getUserRelationPath(username, 'follow'), {
    method,
    networkError: 'Takip işlemi sırasında sunucuya bağlanılamadı.',
    errorPrefix: 'Takip işlemi başarısız.'
  });

  return true;
}

export function followUser(username) {
  return changeFollowStatus(username, 'POST');
}

export function unfollowUser(username) {
  return changeFollowStatus(username, 'DELETE');
}


export async function getUserSuggestions() {
  if (!isLoggedIn()) {
    throw new Error('Önerilen kullanıcıları görmek için giriş yapmalısınız.');
  }

  const data = await apiRequest('/api/users/suggestions', {
    networkError: 'Önerilen kullanıcılara ulaşılamadı.',
    errorPrefix: 'Önerilen kullanıcılar yüklenemedi.'
  });

  if (!Array.isArray(data)) {
    throw new TypeError('Öneri verisi beklenen formatta değil.');
  }

  return data;
}

// Kullanıcı adında veya görünen adda arama yapar (giriş gerekmez).
// Boş aramada istek atılmaz; baştaki @ yok sayılır.
export async function searchUsers(query) {
  const term = String(query ?? '').trim().replace(/^@+/, '').trim();

  if (!term) return [];

  const data = await apiRequest('/api/users/search', {
    query: { q: term },
    networkError: 'Kullanıcı aramasına ulaşılamadı.',
    errorPrefix: 'Arama başarısız.'
  });

  if (!Array.isArray(data)) {
    throw new TypeError('Arama sonucu beklenen formatta değil.');
  }

  return data;
}
