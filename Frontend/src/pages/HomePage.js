import { renderSidebar } from '../components/Sidebar.js';
import { renderTweetComposer } from '../components/TweetComposer.js';
import { icon } from '../components/icons.js';

export function renderHomePage() {
  return `
    <div class="app-layout">

      <!-- SOL MENÜ -->
      ${renderSidebar('home')}

      <!-- ORTA ALAN -->
      <main class="feed">

        <header class="feed-header feed-header-with-tabs">
          <h1>Ana Sayfa</h1>

          <!-- AKIŞ SEKMELERİ -->
          <div class="feed-tabs" role="tablist" aria-label="Akış seçimi">
            <button
              type="button"
              class="feed-tab active"
              role="tab"
              data-feed="home"
              aria-selected="true"
            >
              Takip ettiklerin
            </button>
            <button
              type="button"
              class="feed-tab"
              role="tab"
              data-feed="public"
              aria-selected="false"
            >
              Keşfet
            </button>
          </div>
        </header>

        <!-- GÖNDERİ OLUŞTURMA -->
        ${renderTweetComposer()}

        <!-- GÖNDERİ AKIŞI -->
        <section class="tweet-feed" aria-live="polite">
          <p class="feed-status">Gönderiler yükleniyor...</p>
        </section>

        <button
          type="button"
          id="load-more-tweets"
          class="load-more-button"
          hidden
        >
          Daha Fazla Gönderi Yükle
        </button>
      </main>

      <!-- SAĞ PANEL -->
      <aside class="right-panel">

        <div class="search-area">
          <label class="search-box">
            ${icon('search')}
            <input
              type="search"
              placeholder="Kullanıcı ara"
              aria-label="Kullanıcı ara"
              aria-controls="search-results"
              autocomplete="off"
            />
          </label>

          <div
            id="search-results"
            class="search-results"
            role="listbox"
            aria-label="Arama sonuçları"
            aria-live="polite"
            hidden
          ></div>
        </div>

        <section class="panel-card trends trends-soon" aria-label="Gündem (çok yakında)">
          <div class="trends-soon-head">
            <h2>Gündem</h2>
            <span class="soon-badge">Çok yakında</span>
          </div>

          <div class="trends-soon-body">
            ${icon('search')}
            <strong>Gündem hazırlanıyor</strong>
            <p>En çok konuşulan konuları ve etiketleri yakında burada görebileceksin.</p>
          </div>
        </section>

        <section class="panel-card suggestions">
          <h2>Önerilen Kullanıcılar</h2>
        </section>

        <footer class="panel-footer">
          <span>© ${new Date().getFullYear()} Twitter Clone</span>
          <span>Yapay Zeka Destekli Yazılım Geliştirme</span>
        </footer>

      </aside>

    </div>
  `;
}
