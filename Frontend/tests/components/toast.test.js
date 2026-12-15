import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showToast } from '../../src/components/Toast.js';

const toasts = () => [...document.querySelectorAll('#toast-region .toast')];

describe('showToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
  });

  afterEach(() => vi.useRealTimers());

  it('mesajı gösterir ve 4 saniye sonra kaldırır', () => {
    showToast('Kaydedildi');

    expect(toasts()).toHaveLength(1);
    expect(toasts()[0].textContent).toContain('Kaydedildi');

    vi.advanceTimersByTime(3999);
    expect(toasts()).toHaveLength(1);

    vi.advanceTimersByTime(1);
    expect(toasts()).toHaveLength(0);
  });

  it('hata mesajı role="alert", diğerleri role="status" kullanır', () => {
    showToast('Hata oldu', { type: 'error' });
    showToast('Bilgi');

    expect(toasts()[0].getAttribute('role')).toBe('alert');
    expect(toasts()[0].classList.contains('toast-error')).toBe(true);
    expect(toasts()[1].getAttribute('role')).toBe('status');
  });

  it('kapat butonuyla hemen kapanır', () => {
    showToast('Kapat beni');

    toasts()[0].querySelector('.toast-close').click();

    expect(toasts()).toHaveLength(0);
  });

  it('aynı anda en fazla 3 toast gösterir (en eskisi gider)', () => {
    ['1', '2', '3', '4'].forEach(text => showToast(text));

    expect(toasts().map(t => t.querySelector('.toast-message').textContent))
      .toEqual(['2', '3', '4']);
  });

  it('mesajdaki HTML\'i yorumlamaz', () => {
    showToast('<img src=x onerror=alert(1)>');

    expect(document.querySelector('#toast-region img')).toBeNull();
    expect(toasts()[0].querySelector('.toast-message').textContent)
      .toBe('<img src=x onerror=alert(1)>');
  });
});
