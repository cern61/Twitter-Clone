// Profil düzenleme formundaki fotoğraf seçimi: dosyayı doğrular ve yükler.
// "Fotoğraf yükleniyor..." yazısı geçersiz dosyada hiç çıkmaz, her durumda kalkar.
import {
  getUserProfile,
  uploadAvatar,
  validateAvatarFile
} from '../../services/profileService.js';

// message: formun genel mesaj alanı (yeni dosya seçilince temizlenir).
export function setupAvatarUpload(container, { username }, message) {
  const avatarInput = container.querySelector('#edit-avatar-file');
  const avatarMessage = container.querySelector('#avatar-upload-message');

  function clearAvatarMessage() {
    if (avatarMessage) {
      avatarMessage.textContent = '';
    }
  }

  // Yeni dosya seçilince önceki hata ve fotoğraf mesajları temizlenir
  avatarInput?.addEventListener('change', () => {
    message.textContent = '';
    message.style.color = '';

    clearAvatarMessage();
  });

  // Seçili dosya varsa yükler ve kaydedilen fotoğraf adresini döndürür;
  // dosya seçilmemişse fallbackUrl döner. Hata olursa fırlatır.
  async function uploadSelectedAvatar(fallbackUrl) {
    const avatarFile = avatarInput?.files?.[0] || null;

    if (!avatarFile) return fallbackUrl;

    // Geçersiz dosyada yükleniyor yazısı hiç gösterilmez.
    // Input sıfırlanır ki aynı dosya yeniden seçilebilsin.
    try {
      validateAvatarFile(avatarFile);
    } catch (error) {
      avatarInput.value = '';
      throw error;
    }

    if (avatarMessage) {
      avatarMessage.textContent = 'Fotoğraf yükleniyor...';
    }

    let isAvatarSaved = false;

    try {
      await uploadAvatar(avatarFile);

      // Backend'den kaydedilmiş yeni fotoğraf URL'sini al
      const updatedProfile = await getUserProfile(username);

      isAvatarSaved = true;

      return updatedProfile.avatarUrl;
    } finally {
      // Başarılı da olsa başarısız da olsa yükleniyor yazısı kalkar
      if (avatarMessage) {
        avatarMessage.textContent = isAvatarSaved
          ? 'Fotoğraf başarıyla kaydedildi.'
          : '';
      }
    }
  }

  // Kayıttan sonra dosya seçimini ve fotoğraf mesajını sıfırlar.
  function resetAvatarInput() {
    if (avatarInput) avatarInput.value = '';
    clearAvatarMessage();
  }

  return { uploadSelectedAvatar, clearAvatarMessage, resetAvatarInput };
}
