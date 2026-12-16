// Mesajlar sayfasının iskeleti. Sohbetleri yükleyen ve parçaları bağlayan kod
// controllers/messagesController.js'te; router için loadConversations buradan da verilir.
import { renderSidebar } from '../components/Sidebar.js';
import { icon } from '../components/icons.js';
import { messagesState } from '../controllers/messagesState.js';

export { loadConversations } from '../controllers/messagesController.js';

export function renderMessagesPage() {
  messagesState.activeUsername = null;
  messagesState.conversationsLoaded = false;
  messagesState.refreshActiveConversation = null;

  return `
    <div class="app-layout app-layout--wide">

      ${renderSidebar('messages')}

      <main class="feed messages-page">

        <header class="feed-header">
          <h1>Mesajlar</h1>
        </header>

        <section class="messages-layout">

          <!-- SOL: SOHBET LİSTESİ -->

          <aside class="messages-list-panel">

            <div class="messages-list-header">
              <h2>Sohbetler</h2>

              <div class="conversation-search-wrapper">
                <span class="search-icon">${icon('search')}</span>

                <input
                  type="search"
                  id="conversation-search"
                  class="conversation-search"
                  placeholder="Kullanıcı veya sohbet ara..."
                  autocomplete="off"
                />
              </div>
              <div
  id="user-search-results"
  class="user-search-results"
></div>
            </div>

            <div
              id="conversations-list"
              class="conversations-list"
            >
              <p class="feed-status">
                Sohbetler yükleniyor...
              </p>
            </div>

          </aside>

          <!-- SAĞ: MESAJLAŞMA PANELİ -->

          <section
            class="conversation-panel"
            aria-label="Mesajlaşma alanı"
          >

            <div
              id="conversation-empty"
              class="conversation-empty"
            >
              <div class="messages-empty-logo">
                ${icon('mail')}
              </div>

              <h2>Mesajlarını seç</h2>
              <p>Mevcut bir sohbeti seç ya da arama kutusundan bir kullanıcı bulup yeni bir sohbet başlat.</p>
            </div>

          </section>

        </section>

      </main>

    </div>
  `;
}
