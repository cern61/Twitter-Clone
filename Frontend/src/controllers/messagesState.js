// Mesajlar sayfasının modüller arasında paylaşılan durumu.
// Modüller bu nesneyi import edip alanlarını okur ve günceller.
export const messagesState = {
  // Backend'den gelen son sohbet listesi.
  conversations: [],
  // Listede vurgulanan (açık) sohbetin kullanıcı adı.
  activeUsername: null,
  // Sohbet listesi en az bir kez yüklendi mi?
  conversationsLoaded: false,
  // Kullanıcı aramasındaki gecikme zamanlayıcısı.
  userSearchTimeout: null,
  // Otomatik yenileme zamanlayıcısı ve tur sayacı.
  poller: null,
  pollTickCount: 0,
  // Açık sohbeti sessizce yenileyen fonksiyon (ChatView ayarlar).
  refreshActiveConversation: null
};
