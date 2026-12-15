import { describe, expect, it } from 'vitest';
import { renderProfilePage } from '../../src/pages/ProfilePage.js';
import { renderToDom, XSS_PAYLOADS } from '../helpers.js';

const baseProfile = {
  username: 'ali_test',
  displayName: 'Ali Test',
  bio: 'Merhaba',
  location: 'İstanbul',
  tweetCount: 3,
  followerCount: 10,
  followingCount: 7
};

function renderPage(profile) {
  return renderToDom(renderProfilePage({ ...baseProfile, ...profile }));
}

describe('ProfilePage', () => {
  it('ad, kullanıcı adı, bio, konum ve sayıları gösterir', () => {
    const page = renderPage({});

    expect(page.querySelector('.profile-header h1').textContent).toBe('Ali Test');
    expect(page.querySelector('.profile-details > h2').textContent).toBe('Ali Test');
    expect(page.querySelector('.profile-username').textContent.trim()).toBe('@ali_test');
    expect(page.querySelector('.profile-bio').textContent.trim()).toBe('Merhaba');
    expect(page.querySelector('.profile-location').textContent.trim()).toBe('İstanbul');
    expect(page.querySelector('#profile-tweet-count').textContent).toBe('3');
    expect(page.querySelector('[data-profile-list="followers"] strong').textContent).toBe('10');
    expect(page.querySelector('[data-profile-list="following"] strong').textContent).toBe('7');
  });

  it('bio yoksa yer tutucu metin, konum yoksa konum satırı göstermez', () => {
    const page = renderPage({ bio: '', location: '' });

    expect(page.querySelector('.profile-bio').textContent.trim()).toBe('Henüz biyografi eklenmemiş.');
    expect(page.querySelector('.profile-bio').classList.contains('is-empty')).toBe(true);
    expect(page.querySelector('.profile-location')).toBeNull();
  });

  it('geçersiz veya negatif sayıları 0 olarak gösterir', () => {
    const page = renderPage({ tweetCount: -1, followerCount: -5, followingCount: 'abc' });

    expect(page.querySelector('#profile-tweet-count').textContent).toBe('0');
    expect(page.querySelector('[data-profile-list="followers"] strong').textContent).toBe('0');
    expect(page.querySelector('[data-profile-list="following"] strong').textContent).toBe('0');
  });

  describe('butonlar', () => {
    it('kendi profilinde "Profili Düzenle" gösterir, takip ve mesaj butonu göstermez', () => {
      const page = renderPage({ isOwnProfile: true });

      expect(page.querySelector('#edit-profile-button')).not.toBeNull();
      expect(page.querySelector('#follow-user-button')).toBeNull();
      expect(page.querySelector('#message-user-button')).toBeNull();
    });

    it('başkasının profilinde takip durumuna göre "Takip Et" / "Takibi Bırak" gösterir', () => {
      const notFollowing = renderPage({ isOwnProfile: false, isFollowing: false }).querySelector('#follow-user-button');
      const following = renderPage({ isOwnProfile: false, isFollowing: true }).querySelector('#follow-user-button');

      expect(notFollowing.textContent.trim()).toBe('Takip Et');
      expect(notFollowing.dataset.following).toBe('false');
      expect(following.textContent.trim()).toBe('Takibi Bırak');
      expect(following.dataset.following).toBe('true');
    });

    it('başkasının profilinde mesaj butonu o kişinin kullanıcı adını taşır', () => {
      const button = renderPage({ isOwnProfile: false }).querySelector('#message-user-button');

      expect(button.dataset.username).toBe('ali_test');
    });
  });

  describe('avatar', () => {
    it('avatar adresi yoksa adın baş harfini gösterir', () => {
      const avatar = renderPage({ avatarUrl: null }).querySelector('.profile-avatar');

      expect(avatar.querySelector('img')).toBeNull();
      expect(avatar.textContent.trim()).toBe('A');
    });

    it('https avatar adresini resim olarak gösterir', () => {
      const img = renderPage({ avatarUrl: 'https://cdn.example.com/a.png' }).querySelector('.profile-avatar img');

      expect(img.getAttribute('src')).toBe('https://cdn.example.com/a.png');
      expect(img.getAttribute('alt')).toBe('Ali Test');
    });
  });

  describe('web sitesi', () => {
    it('https adresini yeni sekmede, güvenli şekilde açılan link olarak gösterir', () => {
      const link = renderPage({ website: 'https://example.com' }).querySelector('.profile-website a');

      expect(link.getAttribute('href')).toBe('https://example.com/');
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(link.textContent).toBe('example.com');
    });

    it('web sitesi yoksa link göstermez', () => {
      expect(renderPage({ website: '' }).querySelector('.profile-website')).toBeNull();
    });
  });

  describe('güvenlik (XSS)', () => {
    it.each(XSS_PAYLOADS)('ad, bio ve konumdaki kod çalışmaz, düz metin görünür: %s', (payload) => {
      const page = renderPage({ displayName: payload, bio: payload, location: payload });

      expect(page.querySelector('.profile-header h1').textContent).toBe(payload);
      expect(page.querySelector('.profile-details > h2').textContent).toBe(payload);
      expect(page.querySelector('.profile-bio').textContent.trim()).toBe(payload);
      expect(page.querySelector('.profile-location').textContent.trim()).toBe(payload);
      expect(page.querySelector('script, img, [onerror], [onload]')).toBeNull();
    });

    it.each([
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)'
    ])('tehlikeli web sitesi adresi link olarak gösterilmez: %s', (website) => {
      const page = renderPage({ website });

      expect(page.querySelector('.profile-website')).toBeNull();
      expect(page.querySelector('a[href^="javascript:"], a[href^="data:"], a[href^="vbscript:"]')).toBeNull();
    });

    it.each([
      'javascript:alert(1)',
      'data:image/svg+xml,<svg onload=alert(1)>'
    ])('tehlikeli avatar adresi resim olarak yüklenmez: %s', (avatarUrl) => {
      const avatar = renderPage({ avatarUrl }).querySelector('.profile-avatar');

      expect(avatar.querySelector('img')).toBeNull();
      expect(avatar.textContent.trim()).toBe('A');
    });

    it('avatar alt metni ve düzenleme formundaki ad ile HTML özniteliğinden kaçılamaz', () => {
      const page = renderPage({
        displayName: '" onerror="alert(1)',
        avatarUrl: 'https://cdn.example.com/a.png',
        isOwnProfile: true
      });

      expect(page.querySelector('.profile-avatar img').getAttribute('alt')).toBe('" onerror="alert(1)');
      expect(page.querySelector('#edit-display-name').value).toBe('" onerror="alert(1)');
      expect(page.querySelector('[onerror]')).toBeNull();
    });

    it('düzenleme formundaki bio alanından HTML\'e kaçılamaz', () => {
      const bio = '</textarea><img src=x onerror=alert(1)>';
      const page = renderPage({ bio, isOwnProfile: true });

      expect(page.querySelector('#edit-bio').value).toBe(bio);
      expect(page.querySelector('img')).toBeNull();
    });
  });
});
