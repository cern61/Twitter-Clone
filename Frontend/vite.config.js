import { defineConfig } from 'vite';

// Geliştirme sunucusu (npm run dev) için index.html'deki CSP'yi genişletir:
// - Vite, CSS'i sayfaya <style> etiketiyle ekler: style-src 'unsafe-inline' gerekir.
// - Anında yenileme (HMR) WebSocket ile çalışır: connect-src'ye ws:// eklenir.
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
  plugins: [devContentSecurityPolicy()]
});
