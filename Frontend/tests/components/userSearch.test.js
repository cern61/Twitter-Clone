import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bindUserSearch, USER_SEARCH_DELAY_MS } from '../../src/components/UserSearch.js';
import { mockFetch } from '../helpers.js';

function renderSearchBox() {
  document.body.innerHTML = `
    <div class="search-area">
      <label class="search-box"><input type="search" /></label>
      <div id="search-results" class="search-results" hidden></div>
    </div>
  `;
  bindUserSearch(document);
  return {
    input: document.querySelector('.search-box input'),
    results: document.querySelector('#search-results')
  };
}

function type(input, value) {
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

function press(input, key) {
  input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
}

describe('kullanıcı arama kutusu', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    window.location.hash = '#home';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('yazmayı bıraktıktan sonra tek istek atar ve sonuçları profil bağlantısı olarak gösterir', async () => {
    const fetchMock = mockFetch(200, [
      { id: '1', username: 'ali_test', displayName: 'Ali Test', avatarUrl: null }
    ]);
    const { input, results } = renderSearchBox();

    type(input, 'a');
    type(input, 'al');
    type(input, 'ali');
    await vi.advanceTimersByTimeAsync(USER_SEARCH_DELAY_MS - 1);
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(results.hidden).toBe(false);
    const link = results.querySelector('.search-result');
    expect(link.getAttribute('href')).toBe('#profile/ali_test');
    expect(link.textContent).toContain('Ali Test');
    expect(link.textContent).toContain('@ali_test');
  });

  it('kullanıcı verisini HTML olarak değil düz metin olarak basar (XSS)', async () => {
    mockFetch(200, [
      { id: '1', username: 'kotu', displayName: '<img src=x onerror=alert(1)>', avatarUrl: 'javascript:alert(1)' }
    ]);
    const { input, results } = renderSearchBox();

    type(input, 'kotu');
    await vi.advanceTimersByTimeAsync(USER_SEARCH_DELAY_MS);

    expect(results.querySelector('img')).toBeNull();
    expect(results.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('sonuç yoksa bilgi mesajı gösterir', async () => {
    mockFetch(200, []);
    const { input, results } = renderSearchBox();

    type(input, 'olmayan');
    await vi.advanceTimersByTimeAsync(USER_SEARCH_DELAY_MS);

    expect(results.textContent).toContain('Kullanıcı bulunamadı.');
  });

  it('hata olursa mesajı gösterir', async () => {
    mockFetch(500, { title: 'Sunucu hatası' });
    const { input, results } = renderSearchBox();

    type(input, 'ali');
    await vi.advanceTimersByTimeAsync(USER_SEARCH_DELAY_MS);

    expect(results.textContent).toContain('Arama yapılamadı');
  });

  it('kutu boşaltılınca sonuçları gizler ve istek atmaz', async () => {
    const fetchMock = mockFetch(200, []);
    const { input, results } = renderSearchBox();

    type(input, 'ali');
    type(input, '');
    await vi.advanceTimersByTimeAsync(USER_SEARCH_DELAY_MS);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(results.hidden).toBe(true);
  });

  it('Escape aramayı temizler, Enter ilk sonucun profiline gider', async () => {
    mockFetch(200, [
      { id: '1', username: 'ali_test', displayName: 'Ali Test' },
      { id: '2', username: 'ali_iki', displayName: 'Ali Iki' }
    ]);
    const { input, results } = renderSearchBox();

    type(input, 'ali');
    await vi.advanceTimersByTimeAsync(USER_SEARCH_DELAY_MS);
    press(input, 'Enter');
    expect(window.location.hash).toBe('#profile/ali_test');

    press(input, 'Escape');
    expect(input.value).toBe('');
    expect(results.hidden).toBe(true);
  });
});
