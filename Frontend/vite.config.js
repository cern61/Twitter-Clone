import { defineConfig } from 'vite';

const SUPABASE_PLACEHOLDER = '%VITE_SUPABASE_URL%';

// VITE_SUPABASE_URL'den CSP img-src'ye yazılacak kaynağı üretir.
// - Tanımlı değilse (veya boşsa) boş metin döner: Supabase kaynağı CSP'ye hiç eklenmez,
//   yani profil fotoğrafları engellenir ama kural gevşemez (güvenli varsayılan).
// - Tanımlıysa yalnızca adresin kökü (https://proje.supabase.co) kullanılır; yol, joker
//   veya CSP'yi bozacak ek metin (boşluk, ;) geçemez. Geçersiz adres derlemeyi durdurur.
export function resolveSupabaseImageSource(value) {
  const raw = value?.trim();

  if (!raw) return '';

  let url;

  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      `VITE_SUPABASE_URL geçerli bir adres değil: "${raw}". Örnek: https://proje-kimligi.supabase.co`
    );
  }

  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new Error(`VITE_SUPABASE_URL http(s) adresi olmalı: "${raw}"`);
  }

  if (url.hostname.includes('*')) {
    throw new Error(`VITE_SUPABASE_URL joker karakter içeremez: "${raw}"`);
  }

  return url.origin;
}

// index.html'deki %VITE_SUPABASE_URL% yer tutucusunu hem geliştirmede hem build'de doldurur.
// order: 'pre' sayesinde Vite'ın kendi %...% değiştirmesinden önce çalışır; böylece değişken
// tanımlı olmasa da metin olduğu gibi CSP'de kalmaz.
function supabaseImageSource() {
  let source = '';
  let logger;

  return {
    name: 'csp-supabase-image-source',
    configResolved(config) {
      logger = config.logger;
      source = resolveSupabaseImageSource(config.env.VITE_SUPABASE_URL);

      if (!source) {
        logger.warn(
          '(!) VITE_SUPABASE_URL tanımlı değil: CSP Supabase Storage resimlerine izin vermeyecek, ' +
          'profil fotoğrafları görünmez. Frontend/.env.example dosyasına bakın.'
        );
      }
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(` ${SUPABASE_PLACEHOLDER}`, source ? ` ${source}` : '');
      }
    }
  };
}

// Geliştirme sunucusu (npm run dev) için index.html'deki CSP'yi genişletir:
// - Vite, CSS'i sayfaya <style> etiketiyle ekler: style-src 'unsafe-inline' gerekir.
// - Anında yenileme (HMR) WebSocket ile çalışır: connect-src'ye ws:// eklenir.
// img-src'ye dokunmaz: geliştirmede de yalnızca VITE_SUPABASE_URL'deki proje geçerlidir.
// Build'e (npm run build) dokunmaz; orada CSS ayrı dosya olarak yüklenir.
function devContentSecurityPolicy() {
  return {
    name: 'dev-content-security-policy',
    apply: 'serve',
    transformIndexHtml(html) {
      return html
        .replace("style-src 'self'", "style-src 'self' 'unsafe-inline'")
        .replace("connect-src 'self'", "connect-src 'self' ws://localhost:* ws://127.0.0.1:*");
    }
  };
}

export default defineConfig({
  plugins: [supabaseImageSource(), devContentSecurityPolicy()]
});
