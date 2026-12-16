// Kendi profilindeki düzenleme formu: açma, iptal etme ve kaydetme.
// Kayıt başarılı olunca yalnızca profil başlığı ve sol menü kartı güncellenir.
import { updateMyProfile } from '../../services/profileService.js';
import { showToast } from '../../components/Toast.js';
import { setupAvatarUpload } from './avatarUpload.js';
import { updateProfileHeader } from './profileHeader.js';

export function setupProfileEditForm(container, context) {
  const editButton = container.querySelector('#edit-profile-button');
  const editForm = container.querySelector('#profile-edit-form');
  const cancelButton = container.querySelector('#cancel-profile-edit');
  const message = container.querySelector('#profile-edit-message');

  if (!editForm) return;

  const avatar = setupAvatarUpload(container, context, message);

  // Düzenleme formunu aç
  editButton?.addEventListener('click', () => {
    editForm.hidden = false;
    editForm.scrollIntoView({
      behavior: 'smooth',
      block: 'center'
    });
    editForm.querySelector('[name="displayName"]')?.focus();
  });
  // Düzenlemeyi iptal et
  cancelButton?.addEventListener('click', () => {
    editForm.reset();
    editForm.hidden = true;
    message.textContent = '';

    avatar.clearAvatarMessage();
  });
  // Profil bilgilerini ve fotoğrafını Kaydet butonuyla güncelle
  editForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(editForm);
    const saveButton = container.querySelector('#save-profile-button');

    saveButton.disabled = true;
    message.style.color = '';
    message.textContent = 'Profil güncelleniyor...';

    try {
      // Yeni fotoğraf seçilmişse önce Storage'a yükle
      const avatarUrl = await avatar.uploadSelectedAvatar(
        formData.get('avatarUrl') || null
      );

      const changes = {
        displayName: formData.get('displayName'),
        bio: formData.get('bio'),
        location: formData.get('location'),
        website: formData.get('website'),
        avatarUrl: avatarUrl
      };

      // Profil bilgilerini güncelle
      const savedProfile = await updateMyProfile(changes);

      if (window.location.hash !== context.currentHash) return;

      // Sunucu güncel profili döndürürse o, döndürmezse gönderilen alanlar kullanılır.
      context.profile = {
        ...context.profile,
        ...(savedProfile?.username ? savedProfile : changes),
        isOwnProfile: context.isOwnProfile
      };

      // Sayfayı baştan çizmeden başlığı ve menü kartını güncelle;
      // yüklenmiş gönderiler ve kaydırma konumu korunur.
      updateProfileHeader(container, context.profile);

      editForm.hidden = true;
      message.textContent = '';
      avatar.resetAvatarInput();

      showToast('Profil başarıyla güncellendi.', { type: 'success' });

    } catch (error) {
      if (window.location.hash !== context.currentHash) return;

      message.textContent = error.message;
      message.style.color = '#f4212e';

    } finally {
      if (saveButton.isConnected) {
        saveButton.disabled = false;
      }
    }
  });
}
