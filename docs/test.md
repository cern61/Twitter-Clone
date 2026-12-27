# Test

Sorumlu: Yusuf Ali Başer · Backend: xUnit, ASP.NET Core `WebApplicationFactory`, SQLite (bellek içi), Testcontainers (PostgreSQL) · Frontend: Vitest

## Çalıştırma

Depo kök klasöründen:

```bash
dotnet test Backend.Tests          # backend
cd Frontend && npm ci && npm test  # frontend
```

Testler için Supabase bağlantısı, `user-secrets` veya `.env` gerekmez. Gerekli ayarlar test kodunun içinde sahte değerlerle verilir. PostgreSQL testleri için Docker gerekir; Docker yoksa bu testler hata vermez, atlanır.

GitHub Actions CI hattı (`.github/workflows/ci.yml`) backend ve frontend testlerine ek olarak [bağımsız PostgreSQL kontrollerini](database.md#otomatik-kontroller) çalıştırır. Yerelde `python database/tests/run.py` komutu Docker olmadan geçici bir sunucuda şema yükseltmesini, veri bütünlüğünü ve sorgu planlarını sınar. Backend işinde PostgreSQL testleri atlanırsa CI başarısız olur.

## Nasıl çalışır?

Testler iki türdür:

| Tür | Nasıl | Veritabanı |
|-----|-------|------------|
| **Birim testleri** | Bir sınıfı (ör. `JwtTokenService`) doğrudan çağırır. | Yok |
| **Uç nokta (entegrasyon) testleri** | `WebApplicationFactory` uygulamayı bellekte başlatır, testler gerçek HTTP istekleri gönderir ve durum kodunu/yanıt gövdesini kontrol eder. | Senaryoya göre |

Uç nokta testlerinde üç ayrı test ortamı (factory) kullanılır:

- **`ApiTestFactory`** (`Backend.Tests/Infrastructure/`): Veritabanına hiç ulaşmadan cevaplanan senaryolar içindir: yetki kontrolü, girdi doğrulama, bozuk cursor. Bağlantı dizesi bilerek ulaşılamayan bir adrese işaret eder; bir test yanlışlıkla veritabanına giderse hemen fark edilir. `CreateValidToken()` ve `CreateCustomToken()` ile geçerli, sahte veya süresi dolmuş token üretir.
- **`AuthTestFactory`** (`Endpoints/AuthEndpointsTests.cs`): Veritabanı gerektiren başarılı akışlar içindir. Her test bellekte yeni ve boş bir SQLite veritabanı açar (`EnsureCreated`), test bitince veritabanı silinir. Testler birbirinin verisini görmez.
- **`PostgresTestFactory`** (`Backend.Tests/Infrastructure/`): Bildirim üreten akışlar (takip, beğeni, yanıt) ve mesajlaşma içindir. `NotificationWriter` PostgreSQL'e özgü ham SQL kullandığı için bu akışlar SQLite'ta çalışmaz. Testcontainers ile Docker'da geçici bir PostgreSQL 15 açılır, `database/schema.sql` olduğu gibi uygulanır; tablo adları, `citext` ve kısıtlar gerçek veritabanıyla aynıdır. Tüm PostgreSQL testleri tek konteyneri paylaşır; her test kendi benzersiz kullanıcılarını oluşturduğu için birbirini etkilemez. Testler bitince konteyner silinir. `[DockerFact]` özniteliği Docker yoksa testi atlar.

Ayarlar `UseSetting` ile verilir; `Program.cs` `Jwt:Secret` değerini uygulama kurulurken okuduğu için `ConfigureAppConfiguration` ile verilen değerler oraya geç ulaşır.

## Test dosyaları

25 Aralık 2026'da yönlendirici, gönderi detayı ve ana sayfa testleri eklendikten sonra sayıldı:

| Proje | Dosya | Test | Sonuç |
|-------|-------|------|-------|
| Backend (`Backend.Tests`, xUnit) | 18 test dosyası, 3 altyapı dosyası | 174 (22'si PostgreSQL/Testcontainers) | 174/174 geçti |
| Frontend (`Frontend/tests`, Vitest) | 36 test dosyası, 1 yardımcı dosya | 471 | 471/471 geçti |

### Backend (`Backend.Tests/`)

| Dosya | Kapsam |
|-------|--------|
| `Services/CursorEncodingTests.cs` | Cursor'ın URL-güvenli kodlanması ve geri çözülmesi; bozuk, boş, çok uzun girdide `null` dönmesi |
| `Services/TweetPagingTests.cs` | "Daha eski tweetler" filtresi; aynı zamanlı tweetlerde `Id` ile sıralama |
| `Services/JwtTokenServiceTests.cs` | Token içeriği (`sub`, kullanıcı adı), issuer/audience, 30 dk süre, yanlış anahtarla doğrulanamama |
| `Endpoints/AuthEndpointsTests.cs` | Kayıt/giriş girdi doğrulaması; `search` ve `suggestions` gibi ayrılmış kullanıcı adlarıyla kaydın (büyük/küçük harf duyarsız) `400` ile reddedilmesi |
| `Endpoints/AuthRateLimitTests.cs` | Giriş ve kayıt için istek sınırı: ilk istekler geçer, sınır aşılınca `429`; `Retry-After` başlığı ve Türkçe hata; giriş ve kayıt aynı sınırı paylaşır, her IP'nin ayrı sayacı vardır, sınır dolunca diğer uçlar çalışmaya devam eder |
| `Endpoints/AvatarAndSuggestionTests.cs` | Avatar yükleme: tokensız `401`, `multipart` olmayan istek, dosya alanı yok, boş dosya, 4 MB üstü, desteklenmeyen tür, bildirilen türle içeriğin uyuşmaması ve sahte resim (dosya imzası kontrolü) `400`; geçerli PNG/JPEG yüklenip profil güncellenir, depolama hatasında eski avatar korunur. Öneriler: tokensız `401`, kendisi ve takip edilenler hariç, ada göre sıralı, en fazla 5 kişi, başka kullanıcı yoksa boş liste |
| `Endpoints/AuthFlowTests.cs` | Kayıt → token → korumalı uç nokta; giriş (kullanıcı adı/e-posta); tekrarlanan kullanıcı adı/e-posta (büyük/küçük harf duyarsız); şifrenin BCrypt ile saklanması ve yanıtta dönmemesi; yanlış şifre ve olmayan kullanıcı için `401` |
| `Endpoints/UserEndpointsTests.cs` | Olmayan profil `404`, tokensız profil güncelleme `401` |
| `Endpoints/ProfileAndFollowEndpointsTests.cs` | Tokensız takip/takipten çıkma; görünen ad, bio, konum uzunlukları; web sitesi ve avatar için yalnızca `http/https` (`javascript:` ve `data:` adresleri reddedilir); birden fazla hatanın birlikte bildirilmesi |
| `Endpoints/TweetFlowTests.cs` | Tweet atma (içerik kırpma, tam 280 emoji); id ile görüntüleme; genel/kişisel akışta ve profil sayacında görünme; kendi tweetini silme (soft delete), silinen tweetin akışlardan ve profil listesinden çıkması; başkasının tweetini silmeye çalışınca `403`; olmayan veya ikinci kez silinen tweet için `404`; profil tweetleri ve yanıtlar için bozuk cursor `400` |
| `Endpoints/EmojiLengthTests.cs` | Görünen ad, bio ve konumda emojilerin tek karakter sayılması: sınırdaki değerler kabul, bir fazlası `400` (kayıt ve profil güncelleme) |
| `Endpoints/TweetEndpointsTests.cs` | Tokensız, sahte ve süresi dolmuş token; tweet içeriği 1-280 karakter (boşluk, `null`, 281 karakter, 281 emoji); geçersiz id biçimi |
| `Endpoints/FeedEndpointsTests.cs` | Tokensız kişisel akış; genel ve kişisel akışta bozuk cursor |
| `Endpoints/MessageEndpointsTests.cs` | Tokensız mesaj işlemleri; mesaj içeriği 1-1000 karakter; bozuk cursor |
| `Endpoints/NotificationEndpointsTests.cs` | Tokensız bildirim işlemleri; bozuk cursor; geçersiz bildirim id'si |
| `Endpoints/UserSearchTests.cs` | Kullanıcı arama: boş / eksik / yalnızca `@` olan arama boş liste döner, 50 karakterden uzun arama `400`; kullanıcı adı veya görünen adda, harf duyarsız eşleşme; `_` karakterinin joker değil düz metin sayılması; en fazla 10 sonuç. **PostgreSQL:** aynı kuralların `citext` ve `LIKE ... ESCAPE` ile gerçek veritabanında doğrulanması |
| `Endpoints/CursorFlowPostgresTests.cs` | **PostgreSQL:** sayfalar arasında yeni gönderi ve silme olsa da profil sırasının korunması; aynı zaman damgalı mesaj ve bildirimlerin her birinin tam bir kez dönmesi |
| `Endpoints/SocialFlowPostgresTests.cs` | **PostgreSQL:** takip (sayaçlar, listeler, bildirim, tekrar takip, kendini takip, ana akışa düşme/çıkma); beğeni (sayaç, bildirim, tekrar beğeni, kendi tweetinde bildirim olmaması, geri alma); yanıt (sayaç, liste, bildirim); bildirimleri tek tek/topluca okundu yapma, başkasının bildirimine `404`; mesajlaşma (okunmamış sayısı, sohbet listesi, okundu olma, iki taraftan sıralı görünme, kendine mesaj, olmayan kullanıcı, üçüncü kişinin sohbeti görememesi) |

### Frontend (`Frontend/tests/`)

Servisler gerçek backend'e gitmez; `fetch` taklit edilir (mock), `sessionStorage` ve `FormData` için `happy-dom` kullanılır. Bileşen ve sayfa testleri, render fonksiyonlarının ürettiği HTML'i `happy-dom` ile gerçek bir DOM'a yerleştirip tarayıcıda nasıl görüneceğini kontrol eder.

| Dosya | Kapsam |
|-------|--------|
| `services/authService.test.js` | Kayıt/giriş isteğinin adresi ve gövdesi (alanların kırpılması, şifrenin kırpılmaması); başarıda token ve kullanıcının `sessionStorage`'a yazılması; doğrulama hatalarının birleştirilmesi; `401`, `500`, ağ hatası ve eksik `accessToken`; API adresi tanımsızken istek atılmaması |
| `services/tweetService.test.js` | Tweet atma (kırpma, `parentId`, doğrulama hatası, ağ hatası, girişsiz istek atmama); beğeni `PUT` / geri alma `DELETE`, `204` cevabı, id'nin URL için kodlanması; yanıtlar ve cursor; silme ve `403` |
| `services/feedService.test.js` | Genel akış (girişsiz, cursor, beklenmeyen format); kişisel akış (girişsiz istek atmama, token, bozuk cursor `400`, ağ hatası) |
| `services/searchUsers.test.js` | Kullanıcı arama servisi: boş aramada istek atmama, `@` temizleme ve `q` parametresi, girişsiz arama, doğrulama / format / ağ hataları |
| `components/userSearch.test.js` | Arama kutusu: yazmayı bırakınca tek istek, sonuçların profil bağlantısı olması, kullanıcı verisinin düz metin basılması (XSS), sonuç yok / hata mesajları, Enter ve Escape tuşları |
| `pages/homeFeedTabs.test.js` | Ana sayfa sekmeleri: varsayılan "Takip ettiklerin" akışı, boş akışta Keşfet önerisi, "Keşfet" sekmesinde genel akışın yüklenmesi ve seçimin hatırlanması |
| `services/profileService.test.js` | Profil getirme (kırpma, boş ad, `404`, eksik veri); profil tweetleri; profil güncelleme (boş alanların `null` gönderilmesi, doğrulama hatası); avatar yükleme (girişsiz/dosyasız istek atmama, yalnızca JPEG/PNG/WebP, 4 MB sınırı, `multipart` form verisi); takip `POST` / bırakma `DELETE`, `@` temizleme; takipçi/takip edilen listeleri; öneriler |
| `components/tweetCardRender.test.js` | Tweet kartının içeriği, profil linkleri, negatif/geçersiz sayıların `0` gösterilmesi, beğeni erişilebilirlik etiketleri, gizli yanıt kutusu ve `0/280` sayacı (`tweetCard.test.js`'teki temel durumları tamamlar). **XSS:** içerik, ad, kullanıcı adı ve avatardaki HTML/`<script>` düz metin olarak görünür; tweet id'si ve ad ile öznitelikten kaçılamaz; profil linki URL için kodlanır; `data:` avatar resim olarak yüklenmez |
| `pages/profilePage.test.js` | Profil bilgileri ve sayıları, boş bio/konum, kendi profilinde düzenleme / başkasında takip ve mesaj butonu, avatar ve web sitesi linki (`target=_blank`, `rel=noopener noreferrer`). **XSS:** ad, bio ve konumdaki HTML düz metin görünür; avatar alt metni ve düzenleme formu alanlarından kaçılamaz; `javascript:`, `data:`, `vbscript:` adresleri link ya da resim olarak kullanılmaz |
| `services/apiClient.test.js` | Ortak istek katmanı: token'ın `Authorization` başlığına eklenmesi, `auth: false`, query parametreleri, JSON ve `FormData` gövde; `401`'de oturumu kapatıp girişe yönlendirme; hata mesajının seçilme sırası (doğrulama hataları → `detail` → `title` → `message`); `429`'da Türkçe uyarı ve `Retry-After`; `204` ve boş gövde |
| `services/session.test.js` | Oturum: token ve kullanıcının saklanıp okunması, bozuk JSON, `clearSession`; süresi dolmuş token ile gelen `401`'de oturumun kapanması |
| `services/messageService.test.js` | Mesaj servisi: girişsiz istek atmama, sohbet listesi, okunmamış sayısı, cursor ile geçmiş, boş ve 1000 karakteri aşan mesajı engelleme, ağ hatası |
| `services/notificationService.test.js` | Bildirim servisi: girişsiz istek atmama, cursor, bozuk cevap ve `400`, `401`'de çıkış, okunmamış sayısı, tek ve toplu okundu işaretleme |
| `services/profileServiceErrors.test.js` | Profil güncelleme ve öneriler için sunucuya ulaşılamadığında Türkçe hata |
| `components/tweetCard.test.js` | Tweet kartının temel durumları: düz metin içerik, yalnızca http(s) avatar, beğeni ve sayılar, sil butonunun yalnızca sahibine görünmesi, zaman alanı |
| `components/sidebar.test.js` | Sol menü: aktif sayfa, profil güncellenince kullanıcı kartının yenilenmesi |
| `components/toast.test.js` | Bilgi mesajları: 4 saniyede kaybolma, `role=alert`/`status`, kapat butonu, en fazla 3 mesaj, HTML'in yorumlanmaması |
| `components/confirmDialog.test.js` | Onay penceresi: onay/Vazgeç/Esc/arka plana tıklama, tehlikeli işlemde odağın Vazgeç'te başlaması |
| `components/navBadgePolling.test.js` | Menü rozetlerinin 30 saniyede bir yenilenmesi; girişsiz, giriş/kayıt sayfasında ve mesajlar sayfasında istek atmama |
| `controllers/homeFeed.test.js` | Ana sayfa akışı: yükleniyor ve boş durum metinleri (Takip ettiklerin / Keşfet), yanıt ve silinmişlerin gizlenmesi, "Daha Fazla" ile cursor'lı sayfalama, tekrar eden gönderinin eklenmemesi, hatalar, eski isteklerin yeni sonucun üzerine yazmaması |
| `controllers/homeComposer.test.js` | Ana sayfada gönderi yazma alanı (sayaç, 280 sınırı, emoji sayımı, paylaşınca akışın yenilenmesi, hatada metnin korunması) ve önerilen kullanıcılar (düz metin gösterim, güvenli avatar, takip edilince kalkma, boş durum ve hatalar) |
| `controllers/tweetDetail.test.js` | Gönderi detay sayfası: gönderi ve yanıtların çizilmesi, olmayan/silinmiş/boş gönderi, gönderi veya yanıt yüklenemeyince mesaj, sayfadan çıkıldıysa geç gelen cevabın yok sayılması |
| `controllers/tweetInteractions.test.js` | Tweet üzerindeki işlemler: detaya gitme, beğeni/geri alma ve sayı, silme (onay, profil sayısı, boş durum), Paylaş (dokunmatikte paylaşım menüsü, masaüstünde pano ve "Bağlantı kopyalandı"), yanıt kutusu (yükleme, sayaç, emoji sayımı, gönderme, hatalar) |
| `pages/messagesPage.test.js` | Mesajlar sayfası: sohbet listesi ve okunmamış sayısı, sohbet açma, boş sohbet, mesaj gönderme, boş mesajı engelleme, kullanıcı arayıp sohbet başlatma, 5 saniyede bir yenileme |
| `pages/notificationsPage.test.js` | Bildirimler sayfası: göreli zaman (şimdi, dk, sa, g), bildirim türüne göre hedef sayfa, okunmuş/okunmamış görünüm, silinmiş gönderi, XSS ve `javascript:` avatar, sayfalama, "Tümünü okundu işaretle", rozetin 99+ gösterimi |
| `pages/profileActions.test.js` | Profil işlemleri: takip et/bırak ve sayı, mesaj butonu, takipçi/takip edilen listeleri, düzenleme formu (iptal, kaydet, hata), profil gönderilerinde sayfalama ve hatalar |
| `pages/profileAvatarUpload.test.js` | Avatar yükleme ekranı: desteklenmeyen dosya, sunucu ve ağ hatasında "yükleniyor" yazısının kalkması, hatalı dosyadan sonra geçerli dosyayla başarılı yükleme |
| `pages/profileLoadErrors.test.js` | Profil yükleme hataları: olmayan kullanıcıda menü yerinde kalır ve "Bu kullanıcı bulunamadı." yazar; `#profile/search` ve `#profile/suggestions` (her harf biçimiyle) istek göndermeden aynı mesajı gösterir; sunucu ve ağ hatasında genel mesaj |
| `pages/profileLogout.test.js` | Çıkış butonunun yalnızca kendi profilinde görünmesi |
| `utils/paginatedList.test.js` | Ortak sayfalı liste yardımcısı: yükleniyor/boş durum, cursor ile sonraki sayfa, süzme ve boş sayfaları atlama, hataların yeri, eski isteklerin ve sayfadan çıkışın sonucu bozmaması, `reset` |
| `utils/poller.test.js` | Otomatik yenileme zamanlayıcısı: aralık, iş bitmeden yenisini başlatmama, gizli sekmede durma, sayfadan çıkınca kapanma, hatada durmama |
| `router.test.js` | Adres → sayfa eşleşmesi: girişsiz kullanıcının girişe yönlendirilmesi, kendi profili / başkasının profili, kodlanmış ve bozuk kodlanmış (`%E0`) adresler, gönderi detayı, bilinmeyen adres |
| `main.test.js` | Uygulamanın açılışta bir kez, adres değişince yeniden çizilmesi |
| `xss.test.js` | Uygulama genelinde XSS: tweet, profil, düzenleme formu, sol menü, bildirim, mesajlar ve hata mesajlarında HTML'in düz metin çizilmesi; güvenli URL kontrolünün `javascript:`, `data:`, `vbscript:` ve göreli adresleri reddetmesi; `escapeHTML` |
| `styleBuild.test.js` | Üretim CSS'inde küçültmeden sonra `backdrop-filter` satırlarının korunması |
| `viteConfig.test.js` | CSP'ye eklenen Supabase adresi: tanımsızsa eklenmez, yalnızca kök adres kullanılır, CSP'yi bozacak değerler reddedilir |
| `helpers.js` | Test değil: ortak giriş (`login`), DOM'a çizme (`renderToDom`) ve XSS denemeleri (`XSS_PAYLOADS`) yardımcıları |

## Ek doğrulamalar ve sınırlar

| Konu | Kapsam |
|------|-------|
| Kullanıcı önerileri ve avatar yükleme | `AvatarAndSuggestionTests.cs` önerilerin filtrelenmesini, dosya denetimlerini ve taklit edilen Storage yanıtlarını sınar. Canlı Storage bağlantısını doğrulamaz. |
| Profil gönderileri | `TweetFlowTests.cs` 21 yanıtın ana gönderiyi ilk sayfadan düşürmediğini ve varsayılan API davranışının korunduğunu sınar. |
| Arayüz | [Manuel senaryolar ve sonuçları](test-plan.md) otomatik testlerden ayrı tutulur. |

## Testlerin bulduğu hatalar

| Hata | Nasıl bulundu | Düzeltme |
|------|---------------|----------|
| Silinen tweetler akışlarda listeleniyordu (`docs/backend.md`'ye aykırı). | `TweetFlowTests`: tweet atılıp silindikten sonra genel akış kontrol edildi. `ProjectTweets` içindeki `IgnoreQueryFilters()` tüm sorgunun soft delete filtresini kapatıyordu. | `2e611bd`: `TweetPaging.ReadAsync` içine `DeletedAt == null` eklendi. |
| Profil alanlarında emojiler 2 karakter sayılıyordu. | Doğrulama kodu incelenirken fark edildi; tweet ve mesajda karakterler `EnumerateRunes()` ile sayılırken profilde `string.Length` kullanılıyordu. | `2e611bd`: `EnumerateRunes().Count()` kullanıldı; `EmojiLengthTests` ile doğrulandı. |

## Final kalite raporu

### 25 Aralık 2026 · Hocanın taramasındaki bulgular

Hoca `2359832` sürümünü taradığında Quality Gate, yeni koddaki 21 bulgu yüzünden **Failed** oldu (genelde 35 bulgu, Reliability B). Aşağıdaki 22 ve 23 Aralık ölçümlerimiz ise aynı kodda 0 bulgu gösteriyordu.

**Farkın nedeni:** Kullandığımız SonarQube 26.12'nin yeni kurulumunda varsayılan kalite profili "Sonar way core"; C# için 121 kural çalıştırıyor. "Sonar way comprehensive" profilinde C# için 324 kural var. 26.9 sürümünün varsayılan "Sonar way" profili de tam kural setini (326 kural) içeriyor. Aynı kodu 26.9 varsayılan profili ve 26.12 "comprehensive" ile taradığımızda iki sonucun birleşimi hocanın gördüğü 35 bulguyu verdi. Bu nedenle aşağıdaki eski raporlardaki "0 bulgu" yalnızca "core" profili için geçerlidir.

| Ölçüt | Önce (`2359832`) | Düzeltmelerden sonra |
|---|---|---|
| Quality Gate | Failed | **Passed** |
| Bulgu (genel / yeni kod) | 35 / 21 | **0 / 0** |
| Reliability / Security / Maintainability bulgusu | 1 / 0 / 35 | **0 / 0 / 0** |
| Genel kapsam | %86,5 | **%89,6** |
| Satır / dal kapsamı | %88,8 / %81,4 | **%93,5 / %81,7** |
| Tekrarlanan satır oranı | %0,0 | %0,0 |

"Sonra" değerleri iki sunucuda da aynıdır. "Önce" sütunundaki bulgu sayıları iki sunucunun birleşimi, kapsam değerleri 26.12 "comprehensive" ölçümüdür. Reliability bulgusu Maintainability'de de sayılır. Hocanın taramasında genel kapsam %78,9'du; o taramada Python kapsam raporu yüklenmemiş görünüyor, farkın tamamını açıklayamadık.

| Bulgu | Kural | Düzeltme |
|---|---|---|
| Karmaşık fonksiyonlar: `renderApp`, `concurrency.py` `check`, `OnModelCreating`, `Program.cs` | `S3776` | Küçük fonksiyonlara bölündü. İstek sınırı `AuthRateLimiting.cs`, hata yönetimi `ApiExceptionHandler.cs` dosyasına taşındı. EF modelinin PostgreSQL ve SQLite çıktısı öncekiyle birebir aynı. |
| Tekrar eden metinler: `run.py` dosya adları, `AppDbContext` SQL varsayılanları | `S1192` | Sabitlere ve `ProviderSql` kaydına alındı. |
| İç içe koşul ifadeleri: `ProfilePage.js` | `S3358` | Profil butonları `renderProfileActions` fonksiyonuna ayrıldı. |
| `Program.cs`'te yorum satırı kod sanıldı | `S125` | Yanlış alarm; `;` ile biten açıklama cümlesi yeniden yazıldı. |
| `public partial class Program` | `S1118` | `protected` kurucu eklendi. |
| `Error()` çağrısı (Reliability) | `S7723` | `new Error()` kullanıldı. |
| Biçimi bozuk API cevabında `Error` | `S7786` | `TypeError` kullanıldı; mesajlar aynı. |
| `match`, `Set`, `?.` ve iç içe `with` | `S6594`, `S7776`, `S6582`, `S9154` | Önerilen yazım kullanıldı. |

Tarama dışında üç konu daha düzeltildi:

- `router.js`, `main.js`, `tweetDetailController.js` ve `TweetDetailPage.js` hiç test edilmiyordu, `homeController.js` %54'teydi. Dört test dosyası eklendi.
- Test projesinin dolaylı bağımlılıkları `SQLitePCLRaw.lib.e_sqlite3` 2.1.6 ve `SSH.NET` 2023.0.0 bilinen açıklar içeriyordu; düzeltilmiş sürümlere sabitlendi. Üretim paketleri etkilenmiyordu.
- `database/tests/run.py`, Türkçe Windows'ta psql'in yerelleştirilmiş hata mesajlarını okurken duruyordu; alt süreçler artık `LC_ALL=C` ile çalışıyor.

**Doğrulama:** 471 frontend testi, ESLint, 11 Python birim testi ve `run.py` geçti. 174 backend testinin tamamı geçti; bu bilgisayarda Docker olmadığı için PostgreSQL testlerinin 22'si Testcontainers yerine geçici bir yerel PostgreSQL 18 sunucusunda çalıştırıldı. Testcontainers'ın yeni `SSH.NET` sürümüyle çalıştığı CI'da doğrulanmalıdır.

### 22 Aralık 2026 ölçümü

[19d1676](https://github.com/cern61/Twitter-Clone/commit/19d167611161a971e976a803869035c3dd0ea6c3) · 22 Aralık 2026 · [GitHub Actions #51146408994](https://github.com/cern61/Twitter-Clone/actions/runs/51146408994)

Üç CI işi de geçti. SonarQube Community Build 26.12 üzerinde yerel taramanın Quality Gate sonucu **Passed**. Aşağıdaki değerler bu sürümün tamamına aittir.

| Ölçüt | Sonuç |
|---|---|
| Reliability / Security / Maintainability | A / A / A |
| Bug / güvenlik açığı / code smell | 0 / 0 / 0 |
| İnceleme bekleyen güvenlik noktası | 0 |
| Genel kapsam | %87,9 |
| Satır / dal kapsamı | %91,1 / %81,4 |
| Tekrarlanan satır oranı | %0,0 |

### Ölçümün dayanakları

- **Backend** — Release derlemesinde uyarı yok. 174 testin tamamı geçti. Bunların 22'si gerçek PostgreSQL üzerinde çalıştı. Atlanan test yok. CI'daki `backend-test-results` çıktısından Cobertura verileri Sonar genel kapsam formatına çevrildi. Derleyicinin `obj/` altında ürettiği kaynaklar dışarıda bırakıldı.
- **Frontend** — CI'da ESLint, Vitest, üretim derlemesi ve CSP yer tutucu kontrolü geçti. Aynı sürümün yerel Vitest çalışmasında 32 dosyada 415 test geçti. V8 satır kapsamı %91,84. SonarQube'a LCOV aktarıldı.
- **Veritabanı** — CI'da 11 Python birim testi ve geçici PostgreSQL kontrolleri çalıştı. `database-python-coverage` çıktısına göre 139 satırın 134'ü, 36 dalın 31'i kapsandı. coverage.py toplamı %94,29. Bu değer [Python test aracını](database.md#python-test-aracının-kapsamı) ölçer. SQL betiklerinin kapsam yüzdesi değildir.

### 23 Aralık 2026 · Birleşik sürüm kontrolü

[PR #39](https://github.com/cern61/Twitter-Clone/pull/39) (`f74637f`),
[PR #40](https://github.com/cern61/Twitter-Clone/pull/40) (`3f792cd`) ve
[PR #41](https://github.com/cern61/Twitter-Clone/pull/41) (`87e27ea`)
yerelde `19d1676` üzerinde birlikte doğrulandı. Bu ölçüm, üç PR'ın
GitHub'da birleştiği veya 002'nin ortak veritabanına uygulandığı anlamına gelmez.

- Temiz kurulum ve eski sürümden yükseltme aynı şemayı verdi. Çakışan adla yükseltme reddedildi. Eksik veya farklı tanımlanmış altı indeks senaryosu yakalandı.
- Python kapsamı yeniden ölçüldü. 11 birim testi ve geçici PostgreSQL kontrolleri geçti. 160 satırın 153'ü ve 44 dalın 38'i kapsandı (**%93,63**).
- Backend, Backend.Tests ve Frontend klasörlerinde `19d1676` ile fark olmadığı doğrulandı. Bu nedenle bu sürümün backend ve frontend kapsam verileri yeniden kullanıldı. Release derlemesinde uyarı veya hata yoktu.
- SonarQube Quality Gate geçti. Reliability, Security ve Maintainability A. Genel kapsam %87,9, satır kapsamı %91,1 ve dal kapsamı %81,4. Bug, güvenlik açığı, code smell ve security hotspot sayıları sıfır. Kod tekrarı %0,0.

### Sınırlar ve takip

- [Manuel testlerde](test-plan.md) 23 senaryo geçti. Ek kontrolde `#profile/search` ve `#profile/suggestions` için yanlış hata mesajı gözlendi. Kayıtta bu adların reddedilmesi, elle girilen bağlantıların doğru mesajı gösterdiğini kanıtlamaz.
- CI bir Supabase örnek adresiyle derleme yapar. Canlı avatar yüklemesi [üretim paketi kontrolünde](yapay-zeka.md#9-üretim-paketinin-tarayıcıda-kontrolü) ayrıca denenmiştir.
- Kapsam değerlerini karşılaştırırken aynı sürümün backend, frontend ve Python raporlarını kullanın. CI çıktıları yedi gün saklanır. Süre dolduğunda aşağıdaki komutlarla raporları yeniden üretin.

### Taramayı tekrarlama

Docker ve .NET 8 SDK olan bir makinede önce [Python kapsam raporunu](database.md#python-test-aracının-kapsamı) üretin veya aynı commit'in `database-python-coverage` çıktısını `TestResults/` altına açın. Ardından depo kökünden çalıştırın.

```bash
docker run -d --name sonarqube -p 9000:9000 sonarqube:community
# http://localhost:9000 → admin / admin ile gir, şifreyi değiştir,
# My Account > Security bölümünden "Global Analysis Token" üret:
export SONAR_TOKEN=buraya_token
# Hocanın taramasıyla aynı kural seti için: Quality Profiles sayfasında C#, JavaScript, Python,
# CSS ve HTML dillerinde "Sonar way comprehensive" profilini varsayılan yap (26.12'de varsayılan "core").
dotnet tool install --global dotnet-sonarscanner

(cd Frontend && npm ci && npm run test:coverage)

dotnet sonarscanner begin /k:"mavi-twitter" /d:sonar.host.url="http://localhost:9000" /d:sonar.token="$SONAR_TOKEN" \
  /d:sonar.cs.opencover.reportsPaths="TestResults/**/coverage.opencover.xml" \
  /d:sonar.javascript.lcov.reportPaths="Frontend/coverage/lcov.info" \
  /d:sonar.python.coverage.reportPaths="TestResults/python-coverage.xml" \
  /d:sonar.exclusions="**/node_modules/**,**/bin/**,**/obj/**,Frontend/coverage/**,Frontend/dist/**,TestResults/**" \
  /d:sonar.coverage.exclusions="Backend.Tests/**,Frontend/tests/**,**/*.config.js" \
  /d:sonar.test.inclusions="Backend.Tests/**,Frontend/tests/**,database/tests/test_*.py"
dotnet build Backend.Tests/Backend.Tests.csproj -c Release
dotnet test Backend.Tests/Backend.Tests.csproj -c Release --no-build --collect:"XPlat Code Coverage" --results-directory TestResults \
  -- DataCollectionRunSettings.DataCollectors.DataCollector.Configuration.Format=opencover
dotnet sonarscanner end /d:sonar.token="$SONAR_TOKEN"
```

Sonuçlar `http://localhost:9000/dashboard?id=mavi-twitter` adresinde görünür.

## Önceki ölçüm (11 Aralık)

Ölçüm tarihi: 11 Aralık 2026 · Araçlar: SonarQube Community Build 26.12 (Docker), SonarScanner for .NET 12.1 · Kapsama: coverlet (OpenCover) + Vitest (`@vitest/coverage-v8`, lcov)

Backend (C#) ve frontend (JavaScript, CSS) tek SonarQube projesi olarak tarandı. Taramadan önce 151 backend testi ve 51 frontend testi kapsama raporuyla çalıştırıldı; hepsi geçti. Test dosyaları kod olarak değil test olarak sayıldı (`Backend.Tests/**`, `Frontend/tests/**`).

> **Not:** Bu tarama, Mesajlar ve Bildirimler sayfalarını ekleyen PR #19'dan önce yapıldı. PR #19 ve PR #25 ile `main.js` ve sayfa kodları birkaç dosyaya bölündü. Aynı kural kapsamındaki (beklenmeyen Promise) çağrılar yeni dosyalarda da düzeltildi; aşağıda ikisi ayrı ayrı yazıyor. Güncel ölçüm yukarıdaki final raporundadır.

### Sonuç

| Ölçüt | Düzeltmeden önce (`main`, `7a00cf6`) | Düzeltmeden sonra |
|-------|------|------|
| Quality Gate | Passed | **Passed** |
| Security | A (0 açık) | **A** (0 açık, 0 security hotspot) |
| Reliability | **C** (5 bug + 1 güvenilirlik bulgusu) | **A** (0) |
| Maintainability | A (5 code smell) | **A** (0 code smell, teknik borç 0 dk) |
| Coverage (genel) | %66,2 | **%66,7** |
| Satır kapsaması | %63,0 | %63,3 |
| Duplications | %1,9 | %1,9 |
| Kod satırı (ncloc) | 4549 | 4534 |
| Testler | 151 backend + 51 frontend | 153 backend + 51 frontend, hepsi geçti |

Hocanın ön değerlendirmesindeki taramada Reliability C (1 bug) çıkmıştı. Bizim taramada aynı kutu 5 bug ile C çıktı; aradaki fark büyük olasılıkla SonarQube sürümü ve kural setinden kaynaklanıyor. Bulguların hepsi aynı türdendi ve hepsi düzeltildi.

### Bulunan ve düzeltilen bulgular

| Bulgu | Kural | Yer | Düzeltme |
|-------|-------|-----|----------|
| Beklenmeyen Promise (taramada 5 adet, Bug) | `javascript:S9383` | Taramada `Frontend/src/main.js`. PR #19 ve #25'ten sonra aynı türde 20 çağrı: `router.js`, `controllers/` (home, messages, profile, tweetDetail), `pages/NotificationsPage.js`, `components/messages/UserSearch.js`, `utils/poller.js` | Bu fonksiyonlar hatalarını kendi içinde yakalıyor (try/catch, ortak `paginatedList` ya da `Promise.allSettled`). Çağrılar `void` ile "bilerek beklenmiyor" olarak işaretlendi; davranış değişmedi. |
| `app.Run()` yerine `await app.RunAsync()` | `csharpsquid:S6966` | `Backend/Program.cs` | `await app.RunAsync()` kullanıldı. |
| Sabit dizi argümanı (4 adet, Code smell) | `CA1861` | `AvatarAndSuggestionTests.cs`, `SocialFlowPostgresTests.cs`; 22 Aralık'ta `UserSearchTests.cs`'te 3 adet daha (satır 78, 79, 91) | Beklenen değerler yerel değişkene alındı. |

Ön değerlendirmede okunabilirlik için belirtilen noktalar da düzeltildi (SonarQube bunları bulgu olarak göstermiyordu):

- `InvalidCursor()` dört uç nokta dosyasında ayrı ayrı tanımlıydı; tek kopya olarak `ApiHelpers.InvalidCursor()` içine taşındı.
- Neredeyse aynı olan `GetFollowersAsync` ve `GetFollowingAsync` ortak `GetFollowListAsync` yardımcısını kullanıyor.
- `AppDbContext.OnModelCreating` girintisi Ceren tarafından PR #20'de düzeltildi.

### Kapsama dağılımı (11 Aralık)

| Bölüm | Kapsama | Satır kapsaması |
|-------|---------|-----------------|
| `Backend` (tamamı) | %91,5 | %94,5 |
| `Frontend/src/services` | %76,5 | %84,0 |
| `Frontend/src/main.js`, `pages`, `components` | %0 | %0 |
| **Proje geneli** | **%66,7** | **%63,3** |

Genel kapsamayı düşüren tek bölüm arayüz kodu: `main.js` tek başına kapsanacak 1816 satırın 534'ünü oluşturuyor ve otomatik testi yok. PR #19 ile arayüz kodu bölündü ve bileşen, sayfa ve servis testleri eklendi; bu tablo o tarihten önceki durumu gösteriyor. Güncel manuel senaryolar [test planında](test-plan.md) yer alır.

### 11 Aralık itibarıyla kalanlar

- Kod tekrarı %1,9 (4 blok, 104 satır): `main.js` ve `profileService.js` içinde benzer yükleme blokları. Quality Gate eşiğinin (%3) altında; puanı etkilemiyor.
- Açık bulgu yok (0 bug, 0 güvenlik açığı, 0 code smell, 0 security hotspot).

## Bağımlılık güncellemeleri (Dependabot)

22 Aralık 2026'da açık Dependabot PR'ları `main`'e göre denendi. npm güncellemeleri için her PR `main` ile birleştirilip `npm ci`, `npm run lint`, `npx vitest run` ve `npm run build` çalıştırıldı. GitHub Actions güncellemeleri için PR'ların CI sonuçlarına ve PR #30'daki CI uyarılarına bakıldı.

| PR | Güncelleme | Deneme | Karar |
|----|------------|--------|-------|
| #9, #10, #8, #11 | `actions/checkout` 4 → 7, `actions/upload-artifact` 4 → 7, `actions/setup-node` 4 → 7, `actions/setup-dotnet` 4 → 6 | PR #30'un CI çalıştırmasında üç işin üçü de "Node.js 20 is deprecated … actions/checkout@v4, actions/setup-node@v4, actions/upload-artifact@v4" uyarısı veriyordu. Yeni sürümler bu uyarıyı gideriyor; `with:` girdileri (fetch-depth, dotnet-version, cache, node-version) değişmeden destekleniyor. PR'ların CI kontrolleri geçti ve dördü birbiriyle çakışmadan birleşiyor. | Birleştirildi |
| #28 | `vite` 8.3.6 → 8.4.4 | `npm ci`, lint, 415/415 test ve build geçti. | Birleştirildi |
| #29 | `eslint` 9.39.5 → 10.17.0 | Tek başına `npm ci`, lint, 415/415 test ve build geçti. | Ertelendi (#17 ile birlikte ele alınmalı) |
| #17 | `@eslint/js` 9.39.5 → 10.0.1 | Tek başına `npm ci` ERESOLVE ile kırılıyor (`eslint` 10 istiyor). #29 ile birlikte kurulunca yeni önerilen kural `no-useless-assignment`, `src/router.js:38` ve `:65`'te 2 lint hatası veriyor. | Ertelendi |

ESLint 10 büyük sürüm güncellemesi; yeni kural yüzünden kod değişikliği gerektiriyor. Teslimden bir gün önce davranışı değiştirme riskine girmemek için #17 ve #29 açık bırakıldı. `router.js`'teki iki gereksiz ilk değer ataması 25 Aralık'taki düzeltmelerle kalktı; #17 ve #29 birlikte yeniden denenebilir.

## Yapay zeka kullanımı

Testlerin taslakları Claude ile hazırlandı. Her test dosyası incelendi, Codespace'te `dotnet test` / `npm test` ile çalıştırıldı ve GitHub'a pull request ile gönderildi. Örneğin ilk denemede `Jwt:Secret` hatasıyla açılmayan uç nokta testleri, ayarların `ConfigureAppConfiguration` yerine `UseSetting` ile verilmesiyle düzeltildi.

SonarQube taraması, bulguların düzeltilmesi, yukarıdaki kod kalitesi raporu ve Dependabot değerlendirmesi Claude ile hazırlandı. Değişikliklerden sonra tüm backend ve frontend testleri yeniden çalıştırıldı ve SonarQube taraması tekrarlandı; ilgili commit mesajlarında `Co-Authored-By: Claude` satırı bulunur.
