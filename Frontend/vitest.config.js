import { defineConfig } from 'vitest/config';

// Frontend birim testleri: servisler gerçek backend'e gitmez, fetch taklit edilir (mock).
export default defineConfig({
  test: {
    environment: 'happy-dom',          // sessionStorage, FormData, File gibi tarayıcı API'leri
    include: ['tests/**/*.test.js'],
    env: {
      VITE_API_BASE_URL: 'http://api.test'
    },
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    // npm run test:coverage → coverage/lcov.info (SonarQube bu dosyayı okur).
    // Testlerin yüklediği dosyalar ölçülür; test edilmeyen dosyaların satırlarını
    // SonarQube ayrıca "kapsanmamış" olarak sayar.
    coverage: {
      provider: 'v8',
      exclude: ['tests/**'],
      reporter: ['text-summary', 'lcov']
    }
  }
});
