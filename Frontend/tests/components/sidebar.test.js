import { describe, expect, it } from 'vitest';
import { renderSidebar } from '../../src/components/Sidebar.js';
import { updateMyProfile } from '../../src/services/profileService.js';
import { login, mockFetch } from '../helpers.js';

function activeLinks(html) {
  const container = document.createElement('div');
  container.innerHTML = html;
  return [...container.querySelectorAll('.nav-item.active')]
    .map(link => link.getAttribute('href'));
}

describe('renderSidebar', () => {
  it('varsayılan olarak Ana Sayfa aktiftir', () => {
    expect(activeLinks(renderSidebar())).toEqual(['#home']);
  });

  it('verilen sayfayı tek başına aktif yapar', () => {
    expect(activeLinks(renderSidebar('messages'))).toEqual(['#messages']);
  });

  it('profil güncellenince kullanıcı kartı yeni bilgileri gösterir', async () => {
    sessionStorage.clear();
    login('abc');
    sessionStorage.setItem('authUser', JSON.stringify({
      id: '1', username: 'ali', displayName: 'Eski Ad', avatarUrl: null
    }));
    mockFetch(200, {
      id: '1', username: 'ali', displayName: 'Yeni Ad', avatarUrl: 'https://img.test/a.png'
    });

    await updateMyProfile({ displayName: 'Yeni Ad', avatarUrl: 'https://img.test/a.png' });

    const container = document.createElement('div');
    container.innerHTML = renderSidebar('profile');
    const card = container.querySelector('.sidebar-user');

    expect(card.textContent).toContain('Yeni Ad');
    expect(card.textContent).not.toContain('Eski Ad');
    expect(card.textContent).toContain('@ali');
    expect(card.querySelector('img').getAttribute('src')).toBe('https://img.test/a.png');
  });
});
