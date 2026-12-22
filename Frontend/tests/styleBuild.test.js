// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { transform } from 'lightningcss';

// Üretim derlemesi (npm run build) CSS'i lightningcss ile küçültür. lightningcss 1.33,
// "backdrop-filter" satırı "-webkit-backdrop-filter"dan önce yazılınca standart satırı
// siliyor; Chrome yalnızca standart satırı tanıdığı için yarı saydam başlıklar
// (Ana Sayfa, profil, mobil alt menü) bulanıklaşmıyor ve arkadaki yazı okunuyordu.

// Vite'ın varsayılan hedefi (baseline-widely-available): chrome111, edge111,
// firefox114, safari16.4, ios16.4. lightningcss sürümü (major << 16 | minor << 8) yazar.
const version = (major, minor = 0) => (major << 16) | (minor << 8);
const VITE_DEFAULT_TARGETS = {
  chrome: version(111),
  edge: version(111),
  firefox: version(114),
  safari: version(16, 4),
  ios_saf: version(16, 4)
};

const countStandard = css => (css.match(/(?<!-webkit-)backdrop-filter\s*:/g) ?? []).length;

describe('üretim CSS\'i', () => {
  it('küçültmeden sonra her backdrop-filter kuralı standart satırı korur', () => {
    const source = readFileSync(resolve(import.meta.dirname, '../src/style.css'), 'utf8');

    const { code } = transform({
      filename: 'style.css',
      code: Buffer.from(source),
      minify: true,
      targets: VITE_DEFAULT_TARGETS
    });

    expect(countStandard(source)).toBeGreaterThan(0);
    expect(countStandard(code.toString())).toBe(countStandard(source));
  });
});
