import { beforeEach, describe, expect, it } from 'vitest';
import { showConfirm } from '../../src/components/ConfirmDialog.js';

const dialog = () => document.querySelector('.confirm-dialog');
const buttons = () => [...dialog().querySelectorAll('button')];
const press = key =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('showConfirm', () => {
  beforeEach(() => {
    document.body.innerHTML = '<button id="opener">Sil</button>';
  });

  it('başlığı ve mesajı gösterir; onaylanınca true döner ve kapanır', async () => {
    const result = showConfirm({ title: 'Gönderi silinsin mi?', message: 'Geri alınamaz.', confirmText: 'Sil' });

    expect(dialog().getAttribute('role')).toBe('alertdialog');
    expect(dialog().textContent).toContain('Gönderi silinsin mi?');
    expect(dialog().textContent).toContain('Geri alınamaz.');

    buttons().find(b => b.textContent === 'Sil').click();

    await expect(result).resolves.toBe(true);
    expect(dialog()).toBeNull();
  });

  it('Vazgeç butonu false döner', async () => {
    const result = showConfirm();

    buttons().find(b => b.textContent === 'Vazgeç').click();

    await expect(result).resolves.toBe(false);
  });

  it('Esc tuşu false döner', async () => {
    const result = showConfirm();

    press('Escape');

    await expect(result).resolves.toBe(false);
    expect(dialog()).toBeNull();
  });

  it('arka plana tıklamak false döner', async () => {
    const result = showConfirm();

    document.querySelector('.confirm-overlay').click();

    await expect(result).resolves.toBe(false);
  });

  it('tehlikeli işlemde odak Vazgeç\'te başlar, kapanınca eski yere döner', async () => {
    const opener = document.querySelector('#opener');
    opener.focus();

    const result = showConfirm({ danger: true });
    expect(document.activeElement.textContent).toBe('Vazgeç');

    press('Escape');
    await result;

    expect(document.activeElement).toBe(opener);
  });
});
