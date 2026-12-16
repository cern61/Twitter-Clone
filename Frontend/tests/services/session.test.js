import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearSession, getCurrentUser, getToken, handleUnauthorized, isLoggedIn, saveSession, updateSessionUser
} from '../../src/services/session.js';
import { getHomeFeed } from '../../src/services/feedService.js';
import { likeTweet } from '../../src/services/tweetService.js';
import { getConversations } from '../../src/services/messageService.js';
import { login, mockFetch } from '../helpers.js';

describe('session', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.location.hash = '#home';
  });

  it('401 dışındaki cevaplarda hiçbir şey yapmaz', () => {
    login('abc');

    expect(() => handleUnauthorized({ status: 200 })).not.toThrow();
    expect(() => handleUnauthorized({ status: 403 })).not.toThrow();
    expect(sessionStorage.getItem('authToken')).toBe('abc');
    expect(window.location.hash).toBe('#home');
  });

  it('401 cevabında oturumu temizler ve giriş sayfasına yönlendirir', () => {
    login('abc');
    sessionStorage.setItem('authUser', '{"id":"1"}');

    expect(() => handleUnauthorized({ status: 401 }))
      .toThrow('Oturumunuzun süresi doldu. Lütfen tekrar giriş yapın.');
    expect(sessionStorage.getItem('authToken')).toBeNull();
    expect(sessionStorage.getItem('authUser')).toBeNull();
    expect(window.location.hash).toBe('#login');
  });

  it.each([
    ['getHomeFeed', () => getHomeFeed()],
    ['likeTweet', () => likeTweet('t1')],
    ['getConversations', () => getConversations()]
  ])('%s süresi dolmuş token ile oturumu kapatır', async (_name, call) => {
    login('expired');
    mockFetch(401, undefined);

    await expect(call()).rejects.toThrow('Oturumunuzun süresi doldu');
    expect(sessionStorage.getItem('authToken')).toBeNull();
    expect(window.location.hash).toBe('#login');
  });

  it('updateSessionUser kullanıcıyı birleştirir, token korunur', () => {
    login('abc');
    sessionStorage.setItem('authUser', JSON.stringify({ id: '1', username: 'ali', displayName: 'Eski Ad' }));

    updateSessionUser({ displayName: 'Yeni Ad' });

    expect(JSON.parse(sessionStorage.getItem('authUser')))
      .toEqual({ id: '1', username: 'ali', displayName: 'Yeni Ad' });
    expect(sessionStorage.getItem('authToken')).toBe('abc');
  });

  it('updateSessionUser oturumda kullanıcı yoksa bir şey yazmaz', () => {
    updateSessionUser({ displayName: 'Yeni Ad' });

    expect(sessionStorage.getItem('authUser')).toBeNull();
  });

  it('saveSession token ve kullanıcıyı saklar, okuma fonksiyonları onları döndürür', () => {
    saveSession('abc', { id: '1', username: 'ali' });

    expect(sessionStorage.getItem('authToken')).toBe('abc');
    expect(JSON.parse(sessionStorage.getItem('authUser'))).toEqual({ id: '1', username: 'ali' });
    expect(getToken()).toBe('abc');
    expect(getCurrentUser()).toEqual({ id: '1', username: 'ali' });
    expect(isLoggedIn()).toBe(true);
  });

  it('oturum yoksa getToken ve getCurrentUser null, isLoggedIn false döner', () => {
    expect(getToken()).toBeNull();
    expect(getCurrentUser()).toBeNull();
    expect(isLoggedIn()).toBe(false);
  });

  it('saklanan kullanıcı bozuk JSON ise getCurrentUser null döner', () => {
    sessionStorage.setItem('authUser', '{bozuk');

    expect(getCurrentUser()).toBeNull();
  });

  it('clearSession sonrası oturum kapalı görünür', () => {
    saveSession('abc', { id: '1' });

    clearSession();

    expect(getToken()).toBeNull();
    expect(getCurrentUser()).toBeNull();
    expect(isLoggedIn()).toBe(false);
  });
});
