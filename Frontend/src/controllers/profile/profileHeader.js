// Profil kaydedilince sayfayı baştan çizmeden başlıktaki bilgileri (ad, bio, konum,
// web sitesi, avatar), sol menüdeki kullanıcı kartını ve formun varsayılan değerlerini yeniler.
import { renderProfilePage } from '../../pages/ProfilePage.js';

// Yeni sürümüyle değiştirilecek bölümler.
const UPDATED_PARTS = [
  '.profile-header',
  '.profile-avatar',
  '.profile-details > h2',
  '.profile-bio',
  '.profile-meta',
  '.sidebar-user'
];

export function updateProfileHeader(container, profile) {
  // Aynı şablon kullanılır; böylece metinler ve HTML yapısı ilk çizimle aynı olur.
  const template = document.createElement('template');
  template.innerHTML = renderProfilePage(profile);
  const fresh = template.content;

  UPDATED_PARTS.forEach((selector) => {
    const current = container.querySelector(selector);
    const next = fresh.querySelector(selector);

    if (current && next) current.replaceWith(next);
  });

  syncFormDefaults(
    container.querySelector('#profile-edit-form'),
    fresh.querySelector('#profile-edit-form')
  );
}

// Form "İptal" ile sıfırlanınca eski değerlere dönmesin; gizli avatarUrl
// alanı da yeni fotoğrafı göstersin (sonraki kayıt eskiyi geri yüklemesin).
function syncFormDefaults(form, freshForm) {
  if (!form || !freshForm) return;

  freshForm.querySelectorAll('[name]').forEach((freshField) => {
    const field = form.elements.namedItem(freshField.name);

    if (!field || field.type === 'file') return;

    field.defaultValue = freshField.defaultValue;
    field.value = freshField.value;
  });
}
