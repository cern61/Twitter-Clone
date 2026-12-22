import { describe, it, expect } from 'vitest';
import { resolveSupabaseImageSource } from '../vite.config.js';

// CSP img-src'ye yazılan Supabase kaynağı: yalnızca bizim projemizin kökü, joker yok.
describe('resolveSupabaseImageSource', () => {
  it('tanımlı değilse veya boşsa kaynak eklemez (güvenli varsayılan)', () => {
    expect(resolveSupabaseImageSource(undefined)).toBe('');
    expect(resolveSupabaseImageSource('')).toBe('');
    expect(resolveSupabaseImageSource('   ')).toBe('');
  });

  it('adresin yalnızca kökünü kullanır', () => {
    expect(resolveSupabaseImageSource('https://abc123.supabase.co/'))
      .toBe('https://abc123.supabase.co');
    expect(resolveSupabaseImageSource(' https://abc123.supabase.co/storage/v1 '))
      .toBe('https://abc123.supabase.co');
  });

  it('CSP\'yi bozacak veya genişletecek değerleri reddeder', () => {
    expect(() => resolveSupabaseImageSource('https://*.supabase.co')).toThrow(/joker|geçerli/);
    expect(() => resolveSupabaseImageSource("https://a.supabase.co; script-src *")).toThrow();
    expect(() => resolveSupabaseImageSource('abc123.supabase.co')).toThrow(/geçerli/);
    expect(() => resolveSupabaseImageSource('javascript:alert(1)')).toThrow(/http/);
  });
});
