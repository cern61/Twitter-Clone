import { describe, expect, it } from 'vitest';
import { renderProfilePage } from '../../src/pages/ProfilePage.js';

function render(profile) {
  const container = document.createElement('div');
  container.innerHTML = renderProfilePage(profile);
  return container;
}

describe('profil sayfası çıkış butonu', () => {
  it('kendi profilinde "Çıkış Yap" butonu görünür', () => {
    const page = render({ username: 'ben', displayName: 'Ben', isOwnProfile: true });
    const button = page.querySelector('#logout-button');
    expect(button).not.toBeNull();
    expect(button.textContent).toContain('Çıkış Yap');
  });

  it('başkasının profilinde çıkış butonu yoktur', () => {
    const page = render({ username: 'baska', displayName: 'Başka', isOwnProfile: false });
    expect(page.querySelector('#logout-button')).toBeNull();
  });
});
