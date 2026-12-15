import { renderSidebar } from '../components/Sidebar.js';
import { icon } from '../components/icons.js';

// Tek gönderi sayfasının iskeleti: sol menü, geri butonu ve içerik alanı.
export function renderTweetDetailPage() {
  return `
    <div class="app-layout">
      ${renderSidebar('')}
      <main class="feed tweet-detail-page">
        <header class="profile-header">
          <a href="#home" class="icon-button profile-back" aria-label="Ana sayfaya dön">${icon('arrowLeft')}</a>
          <div>
            <h1>Gönderi</h1>
          </div>
        </header>

        <section id="tweet-detail">
          <p class="feed-status">Gönderi yükleniyor...</p>
        </section>
      </main>
    </div>
  `;
}
