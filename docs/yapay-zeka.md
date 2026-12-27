# Yapay Zeka Kullanım Kaydı

Bu dosya, projede yapay zekanın (YZ) nerede kullanıldığını, önerilerinin nasıl incelendiğini ve hangilerinin kabul edildiğini, reddedildiğini ya da değiştirildiğini kayıt altına alır. Her örnek ilgili commit veya pull request'e bağlıdır, böylece iddialar commit geçmişinden kontrol edilebilir.

Genel YZ araçları README'deki "Yapay Zeka Kullanımı" bölümünde listelenir. Bu dosya o bölümün ayrıntılı halidir.

## Test (Yusuf Ali Başer) — Claude

### Çalışma şekli

1. **Taslak:** Testlerin, yapılandırma dosyalarının ve dokümanların taslağını Claude hazırladı.
2. **Çalıştırma:** Her taslak Codespace'te `dotnet test Backend.Tests` veya `npm test` ile çalıştırıldı. Sonuç (geçen, kalan, atlanan test sayısı) beklenen sayıyla karşılaştırıldı. Sayı tutmadığında commit atılmadı, önce sebep bulundu.
3. **İnceleme:** Commit'ten önce değişen dosyalar, branch ve commit mesajı kontrol edildi. Başka bir takım üyesinin dosyasına dokunan öneriler ya o kişiye bırakıldı ya da ona haber verilerek yapıldı.
4. **Gönderme:** Değişiklikler ayrı branch'lerden pull request olarak gönderildi ve takımdan biri birleştirdi (#2–#6, #13–#15). PR #1 incelemesiz birleştirildi; sonraki PR'larda bu yapılmadı.
5. **Otomatik kontrol:** CI hattı (`.github/workflows/ci.yml`) eklendikten sonra her PR'da backend testleri, frontend testleri ve ESLint otomatik çalıştı.

### Özet

| # | Konu | YZ ne önerdi | Sonuç | Commit / PR |
|---|------|--------------|-------|-------------|
| 1 | `Jwt:Secret` hatası ve `UseSetting` | İpek'in test dosyalarını da düzeltmek | Kendi dosyamızda kabul, İpek'in dosyasında **red** | `af9ebb0`, `f834410` |
| 2 | Branch komutu | `git checkout -B ... origin/main` | YZ'nin hatası yakalandı, **düzeltildi** (`--no-track`) | `af9ebb0`, `72908e2` → PR #2 sonrası |
| 3 | Silinen tweet hatası | Testi `Skip` ile işaretleyip hatayı bildirmek | Kabul, mesaj **değiştirildi** | `2e611bd`, `771b328` (PR #5) |
| 4 | Emoji sayımı | Hatayı test sorumlusunun backend'de düzeltmesi | **Red**, Ceren'e bildirildi | `2e611bd`, `771b328` (PR #5) |
| 5 | Bildirim testleri: SQLite → Testcontainers | Testlerde geçici PostgreSQL | Kabul; ham SQL'i kaldırma fikri **reddedildi** | `d0e37f5` (PR #6) |
| 6 | ESLint düzeltmesi | Yunus'un `main.js` dosyasında küçük değişiklik | Kabul, Yunus'a haber verildi | `dfae7e2`, `56886f0` (PR #15) |
| 7 | `docs/test.md` içeriği | "Fark edilen konular" bölümü | Önce **çıkarıldı**, hatalar düzelince yeniden eklendi | `b85b7b4` (PR #4), `81985c0` (PR #5) |
| 8 | Uygulanmayan öneriler | Giriş denemesi sınırı, ayrı CI dosyası | **Uygulanmadı** | — |
| 9 | Doğrulama | Test sayısının beklenenle karşılaştırılması | Eksik dosya yakalandı | `d0e37f5` (PR #6) |
| 10 | SonarQube taraması | Reliability C'nin sebebini bulup düzeltmek, tekrar eden kodu sadeleştirmek | Kabul; başkalarının dosyaları için önce haber verildi, PR #19 sonrası **yeniden yapıldı** | SonarQube PR'ı |
| 11 | Arayüz ve XSS testleri | Render çıktısını DOM'da XSS denemeleriyle test etmek | Kabul; koruma kaldırılarak **sağlaması yapıldı**, PR #19'a göre **güncellendi** | Arayüz testleri PR'ı |

### 1. `Jwt:Secret` hatası ve `UseSetting`

- **YZ'nin önerisi:** Claude, tweet ve akış testleri için yazdığı `ApiTestFactory`'de ayarları `UseSetting` ile verdi. Sebebi: `Program.cs` `Jwt:Secret` değerini uygulama kurulurken okuyor, `ConfigureAppConfiguration` ile verilen değer oraya geç ulaşıyor.
- **Ne oldu:** Codespace'te 45 testin 8'i `Jwt:Secret` hatasıyla kaldı. Kırmızı çıkan 8 testin hepsi İpek'in `AuthTestFactory` kullanan testleriydi. Claude, aynı düzeltmeyi İpek'in iki dosyasına uygulamayı ve bir testi `Skip` yapmayı önerdi.
- **Müdahale:** Öneri **reddedildi**. Başka bir takım üyesinin dosyası onunla konuşulmadan değiştirilmedi. Claude değişikliği geri aldı, commit'e yalnızca kendi üç dosyamız girdi. PR açıklamasına 8 testin bu PR'dan önce de kaldığı yazıldı.
- **Sonuç:** İpek kendi testlerini aynı yöntemle (`UseSetting`) düzeltti.
- **Commit:** `af9ebb0` (bizim testler), `f834410` (İpek'in düzeltmesi).

### 2. Branch komutu hatası (`--no-track`)

- **YZ'nin önerisi:** Yeni branch için `git checkout -B test/... origin/main` komutu.
- **Ne oldu:** İki hafta üst üste commit'ler PR açılmadan doğrudan `main`'e gitti. Claude ilk seferinde bunu "commit atarken muhtemelen `main` seçiliydi" diye açıkladı.
- **Müdahale:** Ekran görüntüsüyle branch'in doğru seçildiği gösterildi. Claude hatanın kendi verdiği komutta olduğunu kabul etti: komut yeni branch'i `origin/main`'e bağlıyordu, bu yüzden Sync/Push commit'i `main`'e gönderiyordu. Sonraki tüm branch'ler `--no-track` ile açıldı ve commit'ten önce branch kontrol edildi.
- **Commit:** `af9ebb0` ve `72908e2` doğrudan `main`'e gitti. PR #2'den itibaren tüm test işleri PR ile gönderildi.

### 3. Silinen tweetlerin akışlarda görünmesi

- **Nasıl bulundu:** Claude'un yazdığı tweet akışı testlerinden biri (`DeletedTweet_DisappearsFromPublicFeed`) Codespace'te kırmızı çıktı. İnceleme sonucu sebep bulundu: `ApiHelpers.ProjectTweets` içindeki `IgnoreQueryFilters()`, EF Core'da sadece alt sorgunun değil tüm sorgunun soft delete filtresini kapatıyordu. Bu `docs/backend.md`'deki "silinen tweetler akışlarda listelenmez" kuralına aykırıydı.
- **YZ'nin önerisi:** Testi silmek ya da beklentiyi koda göre değiştirmek yerine `Skip` ile işaretlemek ve hatayı backend sorumlusuna bildirmek. Önerilen düzeltme: `TweetPaging.ReadAsync` içine `DeletedAt == null` şartı.
- **Müdahale:** Kabul edildi. Ceren'e gidecek mesajın ilk hali "testi ekledim, şimdilik Skip'li" diyordu. Test henüz GitHub'da olmadığı için bu cümle yanlıştı; mesaj buna göre yeniden yazıldı. Mesaj, Ceren'in düzeltmeyi testlerle doğrulayabileceği şekilde hazırlandı.
- **Sonuç:** Ceren düzeltmeyi yaptı. `Skip` kaldırıldı, test düzeltmeyi doğruladı (116/116).
- **Commit:** `2e611bd` (düzeltme), `771b328` (testler, PR #5).

### 4. Profil alanlarında emoji sayımı

- **Nasıl bulundu:** Claude kodu okurken fark etti: tweet ve mesajda karakterler `EnumerateRunes()` ile sayılırken görünen ad, bio ve konumda `string.Length` kullanılıyordu, yani bir emoji 2 karakter sayılıyordu.
- **YZ'nin önerisi:** Hatayı test sorumlusunun düzeltmesi; test ve düzeltmenin aynı PR'da gönderilmesi.
- **Müdahale:** **Reddedildi.** Backend kodu test sorumlusunun alanı değil. Hata Ceren'e bildirildi.
- **Sonuç:** Ceren düzeltti, `EmojiLengthTests` sınır değerleri (50/51 emojili ad, 160 emojili bio, 30 emojili konum) doğruladı.
- **Commit:** `2e611bd` (düzeltme), `771b328` (testler, PR #5).

### 5. Bildirim testleri için SQLite yerine Testcontainers

- **İlk plan:** Claude'un ilk test planı, mesaj ve bildirim akışlarının da İpek'in kurduğu bellek içi SQLite veritabanıyla test edileceğini varsayıyordu.
- **Sorun:** `NotificationWriter` bildirimi PostgreSQL'e özgü ham SQL ile (`insert into public.notifications ... on conflict do nothing`) yazıyor. SQLite'ta tablo ve sütun adları farklı olduğu için takip, beğeni ve yanıt akışları test edilemiyordu.
- **Değerlendirilen seçenekler:**
  - Backend'de `NotificationWriter`'ın EF Core ile yeniden yazılması: Ceren'e "isteğe bağlı" olarak bildirildi. Ham SQL'in `on conflict do nothing` için bilinçli bir tercih olduğu not edildi.
  - Backend'in tamamen ham SQL'e geçmesi (bizim sorumuz): Claude karşı çıktı. Bütün backend EF Core üzerine kurulu olduğu için haftalarca iş demekti ve test sorununu çözmüyordu. **Reddedildi.**
  - Testlerde Docker ile geçici PostgreSQL açıp `database/schema.sql`'i uygulamak (Testcontainers): **Kabul edildi.** Backend koduna ve ortak Supabase veritabanına dokunmadan sorunu test tarafında çözüyordu.
- **Doğrulama:** İlk çalıştırmada 113 yerine 95 test çıktı. Beklenen sayıyla karşılaştırınca dosyaların Codespace'e eksik taşındığı anlaşıldı. Dosyalar doğru klasörlere konunca 113/113 geçti. Docker olmayan ortamlar için `[DockerFact]` ile testlerin atlanması sağlandı.
- **Commit:** `d0e37f5` (PR #6).

### 6. ESLint düzeltmesi

- **YZ'nin önerisi:** Frontend'e ESLint ve CI'a kod kalitesi adımı eklemek. ESLint'in bulduğu tek hata (`no-case-declarations`) için `main.js`'teki `case '#home'` bloğunu süslü paranteze almak.
- **Müdahale:** Kabul edildi. Claude ESLint'i ve testleri kendi ortamında çalıştırıp doğruladı (0 sorun, 51 test, derleme başarılı). Değişiklik Yunus'un dosyasında olduğu için ona davranışın değişmediği bildirildi.
- **Commit:** `dfae7e2`, `56886f0` (PR #15).

### 7. `docs/test.md` içeriği

- **YZ'nin önerisi:** İlk `docs/test.md` taslağında backend'deki emoji tutarsızlığını anlatan bir "Test sırasında fark edilen konular" bölümü vardı.
- **Müdahale:** Bölüm, hata henüz backend sorumlusuyla konuşulmadığı için **çıkarıldı** (PR #4). Hatalar düzeltildikten sonra Claude bölümü "Testlerin bulduğu hatalar" olarak, nasıl bulunduğu ve hangi commit'le düzeltildiğiyle birlikte geri eklemeyi önerdi. Bu kabul edildi (PR #5).
- **Commit:** `b85b7b4` (PR #4), `81985c0` (PR #5).

### 8. Önerilip uygulanmayanlar

| Öneri | Neden uygulanmadı |
|-------|-------------------|
| `/api/auth/login` için giriş denemesi sınırı (rate limiting) | `Program.cs`'e dokunuyor, backend sorumlusunun kararı. |
| Claude'un hazırladığı ayrı CI dosyası | Ceren aynı gün CI'ı kendisi ekledi (`b81a251`). Claude'un dosyası kullanılmadı, Ceren'in dosyasına sadece `npm test` ve ESLint adımları eklendi (`333a288`, `dfae7e2`). |
| İpek'in test dosyalarını düzeltmek | Bkz. 1. madde. |

### 10. SonarQube taraması ve düzeltmeler

- **YZ'nin önerisi:** Hocanın ön değerlendirmesinde Reliability C çıkmıştı. Claude projeyi Docker'da SonarQube Community ile taramayı, bulguları düzeltmeyi ve ön değerlendirmede not edilen tekrar eden kodları (`InvalidCursor`, takipçi/takip listeleri) ve `AppDbContext` girintisini düzeltmeyi önerdi.
- **Müdahale:** Değişiklikler Ceren'in backend dosyalarına ve Yunus'un frontend dosyalarına dokunuyordu. PR açılmadan önce Ceren'e ve Yunus'a dosya dosya neyin değiştiğini anlatan mesaj gönderildi. Bu arada Ceren girintiyi PR #20'de kendisi düzeltti ve CI'a biçim kontrolü (`dotnet format`) ekledi. Bizim aynı işi yapan değişikliğimiz patch'ten çıkarıldı, kalan değişikliklerin bu biçim kontrolünden geçtiği doğrulandı.
- **Yeniden yapılan kısım:** Yunus'un Mesajlar ve Bildirimler PR'ı (#19) önce birleşsin diye beklendi. Bu PR `main.js`'i birkaç dosyaya böldüğü için frontend düzeltmeleri yeni koda göre baştan yapıldı (taramadaki 5 çağrı yerine 21 çağrı). `void` eklemenin davranışı değiştirmediğinden emin olmak için Claude her fonksiyonun hatasını kendi içinde yakaladığını (try/catch ya da `Promise.allSettled`) tek tek kontrol etti.
- **Sonuç:** Taramada Reliability C'den A'ya çıktı, 0 bug ve 0 code smell kaldı. Ayrıntılar `docs/test.md`'deki kod kalitesi raporunda.

### 11. Arayüz ve XSS testleri

- **YZ'nin önerisi:** `TweetCard` ve `ProfilePage` render fonksiyonlarının ürettiği HTML'i `happy-dom` ile DOM'a yerleştirip `<script>`, `onerror`, `javascript:` gibi XSS denemeleriyle test etmek.
- **Doğrulama:** Testlerin gerçekten bir şeyi kontrol ettiğini görmek için koddaki koruma (`escapeHTML`, yalnızca `http/https` adreslere izin veren kontrol) geçici olarak kaldırıldı. 12 test kırmızıya döndü; koruma geri konunca hepsi geçti. Bu, mutation testing'in elle yapılmış hâlidir.
- **Müdahale:** PR #19'dan sonra testlerin 10'u kırmızı çıktı. Claude önce bunun bir güvenlik açığı mı yoksa HTML değişikliği mi olduğunu kontrol etti: yeni kodda `escapeHTML` yerindeydi, testler eski HTML'i (`<strong>`, ♥ simgesi) arıyordu. Testler yeni HTML'e göre güncellendi, Yunus'un koduna dokunulmadı.
- **Fark edilen sorun:** Yunus'un eklediği `tweetCard.test.js` ile bizim `TweetCard.test.js` dosyamız, büyük/küçük harf ayırmayan Windows ve macOS'ta aynı dosya sayılırdı. Bizim dosya `tweetCardRender.test.js` olarak yeniden adlandırıldı.

### 9. YZ'nin kendi hataları

- Branch komutu yüzünden iki commit'in PR'sız `main`'e gitmesi (2. madde).
- İlk testlerin sayısını 17 diye vermesi; `[Theory]` testleri her girdi için ayrı sayıldığı için gerçek sayı 20 çıktı.
- Commit'lere `Co-Authored-By` satırı eklememesi (aşağıya bakın).

## Commit'lerde YZ izi (`Co-Authored-By`)

Ön değerlendirmeye kadar Claude ile hazırlanan commit'lerde `Co-Authored-By` satırı yoktu. Paylaşılan commit geçmişini yeniden yazmamak için eski commit'ler değiştirilmedi. Claude ile hazırlanan commit'ler bu dosyadaki tablodan izlenebilir. Bu dosyanın commit'inden itibaren Claude ile hazırlanan her commit'in sonuna şu satır eklenir:

```
Co-Authored-By: Claude <noreply@anthropic.com>
```

## Veritabanı (Ahmet Yasin Geldi) — Claude Code ve Codex

### Şemadan çalışan SQL'e

Ahmet Yasin önce genel şemayı çıkardı. 23 Ekim 2026 tarihli Claude Code proje geçmişinde tasarımın sorularla ilerletilmesini, seçeneklerin kendisine sunulmasını ve kodun bu modele göre kurulmasını istedi. DBML çıktısının Supabase'de çalıştırılıp çalıştırılamayacağını sordu ve ayrıca çalıştırılabilir SQL istedi. Sonuçta diyagram için [schema.dbml](../database/schema.dbml), kurulum için [schema.sql](../database/schema.sql) hazırlandı (`4ddedf1`).

Örnek verinin amacını sorduktan sonra ayrı bir seed dosyası hazırlanmasını istedi (`994cb5a`). Ekip arkadaşlarının entegrasyon sırasında ihtiyaç duyacağı eşleme kuralları ve yapay zekâ araçlarına yönelik notlar [veritabanı belgesine](database.md) eklendi (`e704e9a`). Bu kayıtlardan tek tek tüm teknik seçenekleri kimin önerdiği belirlenemiyor.

### Ortak verinin korunması

13 Kasım'da ekipten gelen mesaj ve bildirim ekranlarının boş olduğu bilgisi üzerine Ahmet Yasin, Claude Code'dan veritabanı değişikliğini ve uygulanacak sorguları istedi. Ortak ortamda ekip arkadaşlarının deneme kayıtları bulunduğunu fark ederek örnek verileri yüklemedi. Mevcut şemaya uygulanacak [001 değişikliği](../database/changes/001_mesajlar_bildirimler.sql) ve [isteğe bağlı demo verisi](../database/seed_mesaj_bildirim.sql) ayrı tutuldu (`cc08d7b`). Şema değişikliğinin uygulandığı `7f1b462` ile kaydedildi. Bu kayıt örnek verinin yüklendiği anlamına gelmez.

### 22 Aralık 2026 tarihli doğrulama

Ahmet Yasin'in talebiyle Codex iki kurulum yolunu geçici PostgreSQL üzerinde karşılaştırdı. Örnek parola üretiminin ihtiyaç duyduğu `pgcrypto` eklentisini demo betiğine ekledi. İlk karşılaştırmada Windows satır sonları tetikleyici metninde fark üretti. [Test aracı](../database/tests/run.py) satır sonlarını normalleştirdikten sonra şema çıktıları eşleşti. [Arama deneyi](database-performance.md) için oluşturulan indeksler ölçüm sonunda geri alındı. Bu kontroller ortak Supabase verilerini değiştirmedi.

### 25 Aralık 2026 · "0 bulgu" raporunun yanlış çıkması

- **Ne oldu:** Ahmet Yasin'in Codex ile hazırladığı 23 Aralık tarihli final kalite raporunda SonarQube 0 bulgu gösteriyordu. Hoca aynı sürümü taradığında 35 bulgu çıktı ve Quality Gate kaldı. Codex bu bulguları tespit edememişti.
- **Müdahale:** Ahmet Yasin, hocanın ekran görüntülerini Claude Code'a verip taramanın baştan yapılmasını istedi.
- **Neden:** SonarQube 26.12'nin varsayılan "Sonar way core" profili daha az kural çalıştırıyor. Raporda hangi kural profilinin kullanıldığı belirtilmemişti.
- **Doğrulama:** Claude Code kodu SonarQube 26.9'un varsayılan profili ve 26.12'nin "comprehensive" profiliyle taradı; iki sonucun birleşimi hocanın 35 bulgusunu verdi. Düzeltmelerden sonra ikisinde de 0 bulgu kaldı.
- **Yanlış alarm:** `Program.cs`'teki "yorum satırına alınmış kod" bulgusu gerçek bir sorun değildi; `;` ile biten bir açıklama cümlesi kod sanılmıştı. Araç çıktısı da koda bakılarak değerlendirildi.
- **Ders:** "0 bulgu" tek başına kanıt değildir; sürüm ve kural profiliyle birlikte yazılmalıdır.

## Frontend (Yunus Emre Bulut) — Claude (claude.ai) ve Claude Code

### Çalışma şekli

1. **PR #7 (6 Kasım – 7 Aralık) — claude.ai sohbeti:** Kod GitHub'daki kendi branch'ime yüklendi, claude.ai'deki Claude'a bu branch incelettirilip "ne yapmalıyım, ne eksik" gibi sorular soruldu. Kodu cevaplara bakarak kendim yazdım ve commit'ledim. Bu yüzden PR #7'deki 11 commit'te `Co-Authored-By` satırı yoktur.
2. **PR #19 ve #25 (13–16 Aralık) — Claude Code (Opus 5.5):** İsteği Claude Code'a yazdım, yaptığı değişiklikleri inceledim, onayladıktan sonra commit'leri attırdım. Bu iki PR'daki 18 commit'in 17'sinde `Co-Authored-By: Claude Opus 5.5` satırı vardır (`e2da934` hariç).
3. **22 Aralık (`yunus/rubrik-duzeltmeleri`) — iki araç birlikte:** claude.ai'deki Claude (Opus 5.5) repo ve hocanın puanlama tablosu üzerinden ne yapılacağını planladı ve Claude Code'a verilecek prompt'ları yazdı. Claude Code (Opus 5.5) değişiklikleri yaptı. CSP, Promise ve CI işlerinde Claude Code'un çıktısını commit'ten önce claude.ai'deki Claude ile birlikte kontrol ettim; YZ raporunu ve README'yi push ettikten sonra kontrol ettirdim. YZ'nin çıkardığı eksik listesinin önceliklendirmesini hocanın puanlama tablosuna göre kendim yaptım (3. madde).
4. **Doğrulama:** Claude Code'un değişikliklerini commit'ten önce inceledim. 22 Aralık'ta ayrıca `npm run lint`, `npm test` ve `npm run build`'i kendim çalıştırdım, `dist/index.html`'deki CSP'yi `Select-String` ile kontrol ettim, `git diff --stat` ile değişikliklerin boyutuna baktım ve her işi ayrı commit olarak attım. Üretim paketini tarayıcıda kendim denedim (9. madde).
5. **Başkasının dosyası:** `.github/workflows/ci.yml` Yusuf'un ilk yazdığı ortak dosya olduğu için değişiklik küçük tutuldu ve Yusuf'a haber verildi. `docs/test-plan.md` Yusuf'un dosyası olduğu için ona dokunulmadı; değişiklik önerisi metin olarak iletildi.

### Özet

| # | Konu | YZ ne önerdi | Sonuç | Commit / PR |
|---|------|--------------|-------|-------------|
| 1 | İlk CSP ve örnek verideki avatarlar | `img-src`'de yalnızca `'self'` ve `https://*.supabase.co` | **YZ yanıldı:** `i.pravatar.cc` avatarları engellendi, Yusuf manuel testte buldu ve düzeltti | `73b4735` (PR #25), `808fee6` (PR #27) |
| 2 | README ekran görüntüleri | Henüz var olmayan görsellere bağlantı | **YZ yanıldı:** bölüm kaldırıldı; 22 Aralık'ta önce görseller kondu, sonra bağlantı eklendi | `602c91e`, `640bd94` (PR #19) |
| 3 | Puanlama tablosuna göre eksik listesi (başka bir claude.ai sohbetinde Claude) | Tek satırlık maddeler, hepsi aynı ağırlıkta | **Önceliklendirme değiştirildi:** YZ raporu tek satırlık küçük bir iş olarak geçiyordu; puanlama tablosuna göre 10 puanlık bir kriter olduğu görüldü | Bu bölüm |
| 4 | CSP'deki joker karakter | `VITE_SUPABASE_URL` + Vite eklentisi | Kabul; build'i durdurmak ve `*.supabase.co`'ya geri dönmek **reddedildi** | `5f99e97` |
| 5 | Bekletilmeyen Promise'ler | Projedeki `void` kuralı | Kabul; `await` + toast **reddedildi** | `2ca18d9` |
| 6 | CI'da doldurulmamış `%VITE_...%` | Örnek değerler ve `%VITE_` kontrol adımı | Kabul, Yusuf'a haber verildi; kaynağı PR #25'teki CSP commit'i | `33ad551` |
| 7 | T23 Paylaş testi | Yeni test yazmak | **Reddedildi:** dört durum 16 Aralık'tan beri test ediliyordu, sorun eskimiş bir nottu | — |
| 8 | Üretim önizlemesinin portu | Varsayılan 4173 portu | **YZ yanıldı:** backend CORS'u bu porta izin vermiyordu; 5173'te yeniden açıldı | — |
| 9 | Üretim paketinin tarayıcıda kontrolü | Kontrol listesi | Elle denendi, hepsi geçti; `i.pravatar.cc` denenemedi | — |
| 10 | Yarı saydam başlıkların bulanıklığı | `backdrop-filter` satırlarının sırası + test | Kabul; sorun yalnızca üretim paketinde vardı | `e7a5fd2` |
| 11 | `#profile/search` ve `#profile/suggestions` mesajı, README'de kurulum bilgileri | İki adı istek göndermeden "bulunamadı" saymak + 14 test; ortam değişkenleri tablosu ve üretim önizlemesi | Kabul; ayrı profil yolu ve portu `vite.config.js`'te sabitlemek uygulanmadı, iki seçenek **reddedildi** | `23b102c`, `ffceee5` |

### 1. İlk CSP ve örnek verideki avatarlar

- **YZ'nin önerisi:** PR #25'te XSS'e karşı ek koruma olarak `index.html`'e İçerik Güvenlik Politikası (CSP) eklendi. Resimler için yalnızca `'self'` ve `https://*.supabase.co` kaynağına izin verildi.
- **Ne oldu:** Örnek verideki (`database/seed.sql`) avatarlar `https://i.pravatar.cc`'den geliyor. Claude Code CSP'yi yazarken bunu hesaba katmadı; bu avatarların yerinde kırık resim simgesi göründü.
- **Nasıl bulundu:** Yusuf 17 Aralık'taki manuel testte fark etti; tarayıcı `img-src` ihlali bildiriyordu (`docs/test-plan.md`, "Bulunan hatalar").
- **Sonuç:** Yusuf `i.pravatar.cc`'yi CSP'ye ekledi. Aynı CSP'deki `*.supabase.co` joker karakteri de sonra SonarQube bulgusu olarak geri döndü (4. madde).
- **Commit:** `73b4735` (PR #25), `808fee6` (PR #27, Yusuf).

### 2. README'deki var olmayan ekran görüntüleri

- **YZ'nin önerisi:** PR #19'da README'ye frontend bölümü eklenirken bir tanıtım GIF'i ve beş ekran görüntüsü için bağlantılar yazıldı: `images/demo.gif`, `images/login.png`, `images/home.png`, `images/profile.png`, `images/messages.png`, `images/notifications.png`.
- **Ne oldu:** Bu dosyaların hiçbiri repoda yoktu; README'de kırık resimler görünüyordu.
- **Müdahale:** Bölüm aynı gün kaldırıldı.
- **22 Aralık'ta:** Hata tekrarlanmadı. Görseller önce `images/arayuz/` klasörüne kondu, Claude Code her birini açıp adının içeriğiyle eşleştiğini ve kişisel veri içermediğini kontrol etti, sonra bağlantılar eklendi. Son olarak README'deki her resim bağlantısının var olan bir dosyayı gösterdiği kontrol edildi.
- **Commit:** `602c91e` (bağlantılar), `640bd94` (kaldırma), ikisi de PR #19.

### 3. Puanlama tablosuna göre eksik listesi

- **YZ'nin önerisi:** 22 Aralık'ta başka bir claude.ai sohbetinde Claude'un hocanın puanlama tablosuna göre çıkardığı bir eksik listesi vardı. Listede CSP joker karakteri, Promise bulguları, CI değişkeni, T23 testi ve README görüntülerinin yanında "Yapay zekâ kullanım örneklerini `docs/yapay-zeka.md` dosyasına ekle" maddesi de vardı.
- **Ne oldu:** Liste YZ raporunu diğer maddeler gibi tek satırlık küçük bir iş olarak veriyordu.
- **Müdahale:** Hocanın puanlama tablosunu okuyunca bunun 10 puanlık ayrı bir kriter olduğunu fark ettim. Bu kriter yalnızca örnek eklemeyi değil, kabul ve ret gerekçelerini, doğrulamayı ve "YZ nerede yanıldı?" sorusunun cevabını da istiyor. Listenin önceliklendirmesini buna göre kendim yaptım; bu bölüm bu kapsamla yazıldı.

### 4. CSP'deki joker karakter

- **Bulgu:** SonarQube, `img-src`'deki `https://*.supabase.co`'nun herhangi bir Supabase projesinden resim yüklenmesine izin verdiğini bildirdi.
- **YZ'nin önerisi:** Adresi koda sabit yazmak yerine `VITE_SUPABASE_URL` ortam değişkeninden almak. `vite.config.js`'e bu değeri `index.html`'e yazan bir eklenti eklendi. Eklenti adresin yalnızca kökünü kullanıyor; joker karakter, boşluk ya da `;` içeren bir değer build'i hatayla durduruyor. Değişken `.env.example`'a açıklamasıyla eklendi.
- **Reddedilen seçenekler:**
  - **Değişken tanımsızken build'i durdurmak:** CI'da `.env` olmadığı için CI kırılırdı. Bunun yerine Supabase kaynağı CSP'ye hiç yazılmıyor ve build bir uyarı veriyor. Kural gevşemiyor; en kötü durumda profil fotoğrafları yüklenmiyor.
  - **Değişken eksikken eski `*.supabase.co`'ya geri dönmek:** Kapatılan açığı geri açardı.
- **Doğrulama:** `tests/viteConfig.test.js` boş değeri, adresin yalnızca kökünün alınmasını, joker karakteri, `;` ile CSP'yi bozma denemesini ve `javascript:` adresini sınıyor. `npm run lint`, `npm test` (31 dosya, 414 test) ve `npm run build`'i kendim çalıştırdım. Değişken eksikken build uyarısını gördüm. Değişkeni `.env.local`'a ekledikten sonra `dist/index.html`'deki `img-src`'de yalnızca bizim Supabase projemizin ve `i.pravatar.cc`'nin kaldığını kontrol ettim.
- **Commit:** `5f99e97`.

### 5. Bekletilmeyen Promise'ler

- **Bulgu:** SonarQube, `messagesController.js`'teki (satır 28 ve 34) `openChat(...)` ve `profilePosts.js`'teki (satır 40) `loadProfileTweets(true)` çağrılarının döndürdüğü Promise'lerin beklenmeden bırakıldığını bildirdi (`javascript:S9383`). Kuralın ayrıntısı `docs/test.md`'deki kod kalitesi raporunda.
- **YZ'nin yaptığı:** Claude Code önce çağrılan fonksiyonların hataları kendi içinde yakalayıp yakalamadığına baktı. `openConversation` (`ChatView.js`) ve `paginatedList.load` hataları try/catch ile yakalıyor ve ekranda gösteriyor. Bu yüzden `router.js`'teki mevcut kural ("Bu fonksiyonlar hatalarını kendi içinde yakalar; dönen Promise bilerek beklenmiyor.") aynı açıklamayla uygulandı: `void openChat(username);`.
- **Reddedilen seçenek:** `await` + toast. `await`, `selectSearchedUser`'da `renderList`'i mesajlar yüklenene kadar geciktirir, yani çağrı sırasını değiştirirdi. Toast da aynı hatanın ikinci kez gösterilmesi demekti.
- **Commit:** `2ca18d9`.

### 6. CI'da doldurulmamış `%VITE_...%` değişkeni

- **Sorun:** CI'daki frontend build adımı ortam değişkeni almıyordu. Vite tanımsız bir `%VITE_...%` değişkenini olduğu gibi bıraktığı için CI'ın ürettiği `dist/index.html`'deki CSP'de `connect-src 'self' %VITE_API_BASE_URL%;` kalıyordu.
- **Kaynağı:** Bu yer tutucu `index.html`'e PR #25'te CSP ile birlikte girdi (`73b4735`), ama CI'a karşılığı eklenmedi.
- **YZ'nin önerisi:** Build adımına `VITE_API_BASE_URL` ve `VITE_SUPABASE_URL` için örnek değerler vermek (ikisi de sır değil) ve build'den sonra `dist/index.html`'de `%VITE_` kalırsa CI'ı kıran bir kontrol adımı eklemek.
- **Doğrulama:** Sorun önce yerelde `.env` dosyaları devre dışıyken build alınarak doğrulandı: `%VITE_API_BASE_URL%` metni CSP'de duruyordu. Kontrol adımının komutu değişkensiz build çıktısında başarısız (çıkış kodu 1), değişkenli build çıktısında başarılı (0) oldu.
- **Müdahale:** `ci.yml` ortak dosya olduğu için değişiklik iki küçük adımla sınırlı tutuldu ve Yusuf'a 2-3 cümlelik bir açıklamayla haber verildi.
- **Commit:** `33ad551`.

### 7. T23 Paylaş testi

- **YZ'nin önerisi:** Hem eksik listesi hem de claude.ai'deki Claude, `docs/test-plan.md`'deki T23 satırının "Paylaş adımı panoya yazdığı için denenmedi" notuna dayanarak `shareTweet.js` için yeni Vitest testleri yazılmasını önerdi.
- **Ne oldu:** Claude Code yazmadan önce mevcut testlere baktı. İstenen dört durum (masaüstünde panoya kopyalama, dokunmatik cihazda paylaşım menüsü, kullanıcının paylaşımı iptal etmesi, panoya yazmanın başarısız olması) `tests/controllers/tweetInteractions.test.js`'teki "paylaşma" bloğunda 16 Aralık'tan beri 7 testle sınanıyordu (`d2c614c`). Blok ayrıca çalıştırıldı, 7 testin hepsi geçti.
- **Müdahale:** Kopya test **yazılmadı**. Asıl sorunun test eksikliği değil, testlerden sonra güncellenmemiş bir not olduğu ortaya çıktı. `docs/test-plan.md` Yusuf'un dosyası olduğu için ona dokunulmadı; T23'ün "Not" sütununun güncellenmesi için Yusuf'a metin önerildi.
- **Ders:** YZ'ye bir dokümana dayanarak iş verirken önce o dokümanın güncel olup olmadığı kontrol edilmeli.

### 8. Üretim önizlemesinin portu

- **Ne oldu:** Claude Code üretim paketini denemek için `npm run preview`'ı varsayılan 4173 portunda açtı.
- **Sorun:** Backend'in CORS ayarı (`Program.cs`) geliştirme ortamında yalnızca `http://localhost:3000` ve `http://localhost:5173` adreslerine izin veriyor. 4173'teki sayfadan giden bütün API istekleri CORS hatası verecekti.
- **Müdahale:** Claude Code kontrol listesini vermeden önce CORS ayarına bakıp hatayı kendisi fark etti; önizlemeyi kapatıp 5173'te yeniden açtı. Backend açıldıktan sonra 5173'ten gelen ön kontrol isteğinin `Access-Control-Allow-Origin: http://localhost:5173` ile cevaplandığını kontrol etti.

### 9. Üretim paketinin tarayıcıda kontrolü

- **YZ'nin önerisi:** Claude Code `.env.local` değerleriyle `npm run build` ve `npm run preview`'ı çalıştırdı ve tarayıcıda yapılacak kısa bir kontrol listesi verdi.
- **Yapılan:** Kontrolü kendim yaptım:
  - Giriş çalıştı.
  - Akış ve sayfalama çalıştı. Akışta tam 20 gönderi varken "Daha Fazla Gönderi Yükle" butonu çıkmadı; bu doğru davranış, çünkü backend sayfa başına 20 gönderi veriyor. 21. gönderi atılınca buton çıktı ve eski gönderiyi ekledi.
  - Avatar yükleme ve görüntüleme çalıştı (Supabase Storage).
  - Mesajlaşma çalıştı.
  - Konsolda CSP ihlali çıkmadı. Issues sekmesindeki notların hepsi form alanlarında `name` niteliği olmamasıyla ilgili bilgi notlarıydı.
- **Denenemeyen:** Örnek verideki `i.pravatar.cc` fotoğrafları. Seed verisi ortak veritabanında yüklü olmadığı için denenemedi.
- **Sonuç:** Kontrol sırasında 10. maddedeki sorun bulundu.

### 10. Yarı saydam başlıkların bulanıklığı

- **Nasıl bulundu:** 9. maddedeki kontrolde gönderdiğim ekran görüntülerinde Claude Code, sabit "Ana Sayfa" başlığının arkasından alttaki gönderilerin yazısının okunduğunu fark etti. Kapsam dışı olduğunu belirterek bakmayı önerdi, ben de onayladım.
- **Kök neden:** Claude Code sorunu build CSS'iyle hazırladığı bir deneme sayfasında headless Chrome'da tekrarladı. Ayrı bir kontrol sayfasıyla Chrome'un bulanıklığı desteklediğini gösterdi, sonra küçültülmüş CSS'te standart `backdrop-filter` satırının hiç olmadığını buldu. lightningcss'i (Vite 8'in CSS küçültücüsü, sürüm 1.33.0) doğrudan çalıştırarak nedeni gösterdi: standart satır `-webkit-backdrop-filter`'dan **önce** yazılınca standart satırı siliyor, tersi sırada ikisini de koruyor. Chrome yalnızca standart satırı tanıdığı için Ana Sayfa, profil başlığı ve mobil alt menünün bulanıklığı kayboluyordu. `npm run dev`'de CSS küçültülmediği için sorun orada görünmüyordu.
- **Çözüm:** `src/style.css`'teki üç yerde iki satırın sırası değiştirildi.
- **Reddedilen seçenekler:**
  - **Elle yazılan `-webkit-` satırlarını silmek:** Geliştirme modunda Safari'de bulanıklık kaybolurdu.
  - **Küçültücüyü değiştirmek (`build.cssMinify`):** Tek bir sıra hatası için daha büyük bir yapılandırma değişikliği olurdu.
- **Doğrulama:** `tests/styleBuild.test.js`, `style.css`'i Vite'ın hedefleriyle lightningcss'ten geçirip standart satırların hiçbirinin kaybolmadığını kontrol ediyor. Test, eski CSS'te başarısız oluyor (`expected +0 to be 3`), yenisinde geçiyor. Headless Chrome ekran görüntüsünde başlığın arkası bulanıklaştı. Ben de tarayıcıda bulanıklığın geldiğini doğruladım. Ardından `npm run lint`, `npm test` (32 dosya, 415 test) ve `npm run build` geçti.
- **Commit:** `e7a5fd2`.

### 11. Ayrılmış adlarla açılan profil adresleri ve README'deki kurulum bilgileri

- **Bulgu:** Yusuf'un üçüncü tur manuel testinde `#profile/search` ve `#profile/suggestions` adreslerinin "Bu kullanıcı bulunamadı." yerine "Profil yüklenemedi. Lütfen daha sonra tekrar deneyin." yazdığı görüldü (`docs/test-plan.md`, "Bulunan hatalar", "Genel (22 Aralık)"). Frontend profil için `/api/users/{username}` adresine gidiyor; bu iki ad backend'de arama ve öneri uç noktalarına denk geldiği için profil yerine liste dönüyordu.
- **YZ'nin önerisi:** `profileService.js`'teki `getUserProfile`'ın bu iki adda (büyük/küçük harf duyarsız) istek göndermeden 404 hatası vermesi. Profil sayfası 404'te zaten doğru mesajı gösterip sol menüyü koruduğu için başka kaynak dosya değişmedi. Listenin backend'deki `ReservedUsernames` ile aynı olması gerektiği koda yorum olarak yazıldı.
- **Ne oldu:** Claude Code profil tweetleri, takipçi/takip edilen listeleri ve takip et/bırak isteklerini de kontrol etti. `/api/users/search/tweets` gibi yollar sabit uç noktalarla çakışmadığı ve kullanıcı yoksa backend 404 döndüğü için oralara dokunulmadı. İki test dosyasına 14 yeni test eklendi.
- **README:** "Frontend'i Çalıştırma" bölümüne iki ortam değişkenini anlatan bir tablo ve "Üretim paketini denemek" alt başlığı eklendi. Alt başlık, 8. maddedeki port sorununun tekrarlanmaması için önizlemenin neden 5173 portunda açılması gerektiğini anlatıyor. Bilgiler `.env.example`, `vite.config.js`, `apiClient.js` ve `Program.cs` ile karşılaştırıldı.
- **Uygulanmayan seçenekler:**
  - **Profili ayrı bir yola taşımak (ör. `/api/users/by-username/{username}`):** Çakışmayı kökten çözer ve iki listeyi eşit tutma ihtiyacını kaldırırdı. Ancak backend, frontend, testler ve dokümanlar birlikte değişirdi; düşük önemli bir hata için fazla büyük bulundu.
  - **Portu `vite.config.js`'te sabitlemek (`preview: { port: 5173, strictPort: true }`):** Yalnızca `npm run preview` yazmak yeterli olurdu. İstenen iş README açıklaması olduğu için yapılandırmaya dokunulmadı.
- **Reddedilen seçenekler:**
  - **Kontrolü tüm isteklere eklemek:** Diğer isteklerde çakışma olmadığı için gereksiz kod olurdu.
  - **Liste dönen cevabı "bulunamadı" saymak:** İstek yine giderdi ve backend'deki gerçek bir format hatası "kullanıcı yok" gibi görünürdü.
- **Doğrulama:** Claude Code düzeltmeyi geçici olarak kapatınca yeni testlerden 13'ü başarısız oldu. Kalan test, `search_1` gibi adların etkilenmediğini sınadığı için iki durumda da geçiyor. Düzeltmeyle birlikte `npm run lint`, `npm test` (32 dosya, 429 test) ve `npm run build` geçti. Ben de tarayıcıda `#profile/search` ve `#profile/Suggestions` adreslerinde "Bu kullanıcı bulunamadı." mesajının göründüğünü ve sol menünün yerinde kaldığını kontrol ettim.
- **Commit:** `23b102c` (düzeltme ve testler), `ffceee5` (README).

### Yapay zekâ nerede yanıldı?

1. **CSP'yi yazarken örnek veriyi hesaba katmadı (1. madde):** PR #25'teki CSP, örnek verideki `i.pravatar.cc` avatarlarını engelledi. Yusuf manuel testte buldu (`73b4735` → `808fee6`).
2. **CSP'ye eklediği yer tutucunun CI karşılığını eklemedi (6. madde):** Aynı commit `%VITE_API_BASE_URL%` yer tutucusunu getirdi, ama CI'da bu değişken yoktu. CI'ın ürettiği pakette CSP bozuk kaldı (`73b4735` → `33ad551`).
3. **Var olmayan görsellere bağlantı verdi (2. madde):** README'ye repoda olmayan altı görselin bağlantısı eklendi, bölüm aynı gün kaldırıldı (`602c91e` → `640bd94`).
4. **Eskimiş bir nota dayanarak gereksiz iş önerdi (7. madde):** T23'teki eski not yüzünden zaten var olan testlerin yeniden yazılması önerildi. Mevcut testlere bakılınca öneri reddedildi.
5. **Önizlemeyi yanlış portta açtı (8. madde):** Varsayılan 4173 portunda backend'e giden istekler CORS hatası verecekti. Claude Code bunu kontrol listesini vermeden önce kendisi fark edip düzeltti.

### Yapay zekâ en çok nerede işe yaradı?

- **Kök nedeni bulmak:** Başlık bulanıklığında (10. madde) sorunu tahminle değil tekrarlanabilir bir denemeyle lightningcss'in satır silmesine kadar izledi ve bunu yakalayan bir test yazdı.
- **Uygulamadan önce mevcut koda bakmak:** T23'te (7. madde) önce mevcut testleri, Promise bulgularında (5. madde) önce çağrılan fonksiyonların hataları yakalayıp yakalamadığını kontrol etti. Bu sayede kopya test ve gereksiz davranış değişikliği önlendi.
- **Büyük refactor'lar:** PR #19 ve #25'te `main.js`'in, mesajlar, profil ve tweet etkileşimlerinin küçük modüllere bölünmesi.
- **Planlama:** claude.ai'deki Claude'un repo ve puanlama tablosu üzerinden işleri planlaması ve Claude Code'a verilecek prompt'ları yazması.

### Bir dahaki sefere farklı ne yapardım?

- YZ'nin çıkardığı eksik listesini rubriğe göre önceliklendirirdim; liste 10 puanlık YZ raporunu diğer küçük işlerle aynı ağırlıkta veriyordu.
- YZ'ye bir dokümana dayanarak iş verirken önce o dokümanın güncel olup olmadığını kontrol ettirirdim; T23'teki eski not gereksiz bir test önerisine yol açtı.
- YZ kullanım kaydını dönem sonunda değil, her PR'dan hemen sonra tutardım.

### Commit'lerde YZ izi

PR #19 ve #25'te Claude Code ile hazırlanan commit'lerde `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` satırı vardır (`e2da934` hariç). 22 Aralık'taki `5f99e97` ve `2ca18d9` de Claude Code ile hazırlandı, ama bu satır eklenmedi. Paylaşılan geçmişi yeniden yazmamak için bu iki commit değiştirilmedi; aynı günün `33ad551` ve `e7a5fd2` commit'lerinde satır vardır.

## Backend API (Ceren Naz Dervişoğlu) — GitHub Copilot ve Claude

### Çalışma şekli

1. **Temel altyapı — GitHub Copilot:** Backend'in ilk sürümü (`75ea164`, 29 Ekim) Copilot ile kuruldu: kimlik doğrulama, kullanıcı, tweet ve akış uçları, `AppDbContext`, JWT ve hata yönetimi.
2. **Geliştirme ve devamı — Claude:** Sonraki backend işleri Claude ile yapıldı: mesaj ve bildirim uçları (21 Kasım, `28afaa3`–`e8a2d47`), akış ve emoji düzeltmeleri (`2e611bd`), belgeler ve kod biçimi (`e689c05`). Bu commit'lerde `Co-Authored-By` satırı yoktur; paylaşılan geçmiş yeniden yazılmadığı için kayıt burada tutulur.
3. **Teslim öncesi kontrol — Claude:** 22 Aralık 2026'da Ahmet Yasin'in ekip için çıkardığı görev listesi ve hocanın puanlama tablosu Claude'a (claude.ai, Opus 5.6) verildi. Claude repoyu okudu, backend maddelerini güncel `main` üzerinde kontrol etti ve değişiklikleri patch dosyaları olarak hazırladı. Kod, mimari belgeler ve bu kayıt ayrı commit'lere bölündü.

| # | Konu | YZ ne önerdi | Sonuç | Commit / PR |
|---|------|--------------|-------|-------------|
| 1 | `search` / `suggestions` çakışması | Bu adları kayıtta reddetmek | Kabul; adresleri taşımak **elendi** | Bu bölümle aynı PR |
| 2 | `CA1859` uyarısı | Parametre tipini `Dictionary` yapmak | Kabul | Bu bölümle aynı PR |
| 3 | README'deki mimari açıklama | Kodu değil belgeyi düzeltmek | Kabul; yeni servis katmanı yazmak **elendi** | Bu bölümle aynı PR |
| 4 | ADR-0002 ve diyagramlar | Kararı bedelleriyle birlikte yazmak | Kabul | Bu bölümle aynı PR |
| 5 | Silinen tweetler akışta (Copilot'lu ilk sürüm) | `ProjectTweets` içinde `IgnoreQueryFilters()` | **YZ yanıldı**, düzeltildi | `75ea164` → `2e611bd` |
| 6 | Emoji sayımı (Copilot'lu ilk sürüm) | Tweette `EnumerateRunes()`, profilde `string.Length` | **YZ yanıldı**, düzeltildi | `75ea164` → `2e611bd` |
| 7 | Belgede eksik istek sınırı | İlk incelemede fark etmedi | **YZ yanıldı**, ikinci incelemede tamamlandı | `0ada388`, bu bölümle aynı PR |

### 1. `search` ve `suggestions` kullanıcı adları

- **Sorun:** Bu adlarla kayıt olunabiliyordu, ama `GET /api/users/search` profil yerine arama ucuna gidiyordu. `docs/backend.md` bunu bilinen bir sınır olarak not etmişti.
- **YZ'nin önerisi:** İki adı `UserEndpoints` içinde, yolların hemen üstünde listelemek ve kayıtta büyük/küçük harf ayırmadan reddetmek.
- **Elenen seçenek:** Arama ve öneri uçlarını başka bir adrese taşımak. Frontend servisleri ve mevcut testler bu adresleri kullandığı için aynı anda üç kişinin dosyasını değiştirmek gerekirdi.
- **Doğrulama:** Claude'un çalışma ortamı NuGet'e erişemediği için test paketi orada çalıştırılamadı. Claude `AuthEndpoints.cs` ve `UserEndpoints.cs` dosyalarını, EF Core yerine taklit sınıflar koyduğu küçük bir uygulamada derleyip eski ve yeni kodu karşılaştırdı: eski kodda `search` kaydı `201`, yenisinde `search` ve `SUGGESTIONS` `400` döndü; `searchme` ikisinde de kaydoldu. Bu deneme gerçek testlerin yerine geçmez.
- **İş bölümü:** Çakışmanın entegrasyon testi İpek'in görevi olduğu için bu değişikliğe eklenmedi.

### 2. `CA1859` uyarısı

- **Bulgu:** SonarQube, `ValidateOptionalUrl` metodunun `IDictionary` parametresine her zaman `Dictionary` verildiğini bildirdi.
- **YZ'nin önerisi:** Parametre tipini `Dictionary<string, string[]>` yapmak. Metot `private` ve tüm çağrılar aynı tipte olduğu için davranış değişmiyor.
- **Doğrulama:** Kod derlendi. Uyarının kapandığı, teslimden önceki SonarQube taramasında görülecek.

### 3. README'deki mimari açıklama

- **Sorun:** README backend için "Endpoints → Services → EF Core" yazıyordu. Kodda endpoint'ler `AppDbContext`'i doğrudan kullanıyor; `docs/backend.md` de ayrı bir servis katmanı olmadığını söylüyordu. İki belge birbiriyle çelişiyordu.
- **YZ'nin önerisi:** README'yi koda göre düzeltmek ve bileşen diyagramı eklemek.
- **Elenen seçenek:** README'yi doğru çıkarmak için araya servis katmanı eklemek. Teslimden hemen önce bütün endpoint'leri değiştirmek demekti ve bugünkü ihtiyaca katkısı yoktu.

### 4. ADR-0002

- **YZ'nin yaptığı:** [ADR-0002](adr/0002-backend-mimarisi.md) metnini mevcut koddan ve `docs/backend.md`'deki gerekçelerden yazdı. Kararın zayıf yanları da (iş kurallarının çoğunun yalnızca HTTP üzerinden sınanabilmesi, `UserEndpoints.cs` dosyasının 400 satırı geçmesi) kayda girdi.
- **Sınır:** Karar 29 Ekim'de uygulandı, kayıt 22 Aralık'ta yazıldı. ADR bunu açıkça belirtir.

### 5. Copilot'lu ilk sürüm: silinen tweetler akışta kalıyordu

- **Hata:** İlk sürümdeki `ApiHelpers.ProjectTweets`, silinmiş üst tweeti gösterebilmek için alt sorguda `IgnoreQueryFilters()` kullanıyordu. EF Core bu çağrıyı sorgunun tamamına uygular; `AppDbContext`'teki soft delete filtresi akışlarda da devre dışı kalıyordu.
- **Neden fark edilmedi:** Kod derleniyordu ve filtre `AppDbContext` içinde tanımlı görünüyordu. Hata ancak tweet atıp silen ve sonra akışa bakan bir testle ortaya çıktı (Yusuf, bkz. Test bölümü 3. madde).
- **Düzeltme:** `TweetPaging.ReadAsync` içine açık `DeletedAt == null` şartı kondu. Akış, profil ve yanıt listeleri bu metottan geçtiği için tek satır hepsini düzeltti (`2e611bd`).

### 6. Copilot'lu ilk sürüm: emoji iki farklı şekilde sayılıyordu

- **Hata:** Aynı sürümde tweet uzunluğu `EnumerateRunes()` ile, görünen ad, bio ve konum ise `string.Length` ile ölçülüyordu. `Length` çoğu emojiyi 2 saydığı için 50 emojilik bir ad haksız yere reddediliyordu.
- **Düzeltme:** Profil alanları da `EnumerateRunes().Count()` kullanıyor (`2e611bd`); sınır değerleri `EmojiLengthTests` sınıyor.

### 7. Belgede eksik kalan istek sınırı

- **Eksik:** Giriş ve kayıt uçlarındaki istek sınırı 16 Aralık'ta koda girmişti (`0ada388`), ama `docs/backend.md` bundan ve `429` yanıtından hiç söz etmiyordu. Claude ilk incelemede bunu atladı.
- **Müdahale:** Ceren güncellenen üç belgeyi yeniden kontrol ettirdi. Belgeler kodla karşılaştırılınca eksik ortaya çıktı; istek sınırı, token süresi, tehdit tablosu ve bilinen sınırlar eklendi.

### Backend'de yapay zekâ nerede yanıldı?

1. **Kütüphane davranışı (5. madde):** `IgnoreQueryFilters()` çağrısının yalnızca alt sorguyu etkilediği varsayılmış gibi yazılmış kod, silinen tweetleri akışa geri getirdi.
2. **Tutarlılık (6. madde):** Aynı kural iki dosyada farklı uygulandı.
3. **Eksik inceleme (7. madde):** Belge, koddaki istek sınırını anlatmıyordu ve ilk kontrolde bu fark edilmedi.

İlk iki hata derlemede görünmedi; biri testle, diğeri kod incelemesiyle bulundu. Üçüncüsü ikinci bir incelemeyle yakalandı.

## Diğer takım üyeleri

Bu dosyaya her takım üyesi kendi YZ kullanım örneğini aynı biçimde ekleyebilir: YZ ne önerdi, ne kabul edildi veya reddedildi, nasıl müdahale edildi, hangi commit veya PR.

### İpek — Backend entegrasyonu ve testler

#### 1. `InvalidCursor` temizliği önerisinin derleme hatasına yol açması
- **YZ ne önerdi:** `UserEndpoints.cs` incelenirken `InvalidCursor()` yardımcı metodunun kullanılmadığı (dead code) varsayılarak silinmesi önerildi.
- **Kabul / Red:** Reddedildi ve geri alındı.
- **Nasıl müdahale edildi:** Değişiklik sonrası çalıştırılan `dotnet test` komutu `CS0103: The name InvalidCursor does not exist in the current context` hatası verdi. `UserEndpoints.cs` geri alınıp `arama-kesfet.patch` `--3way` ile yeniden uygulandı ve 146/146 testin geçtiği doğrulandı (`448ce22`).

#### 2. `arama-kesfet.patch` ve `homeController.js` birleştirme çakışması
- **YZ ne önerdi:** `git apply --3way` sırasında oluşan çakışmada `createPaginatedList` sayfalama yapısı korunarak yeni arama ve keşfet sekmeleriyle birleştirildi.
- **Kabul / Red:** Kabul edildi; yerel `.NET` testleriyle (146/146) doğrulandıktan sonra `.DS_Store` dosyaları dışarıda bırakılarak `main` dalına gönderildi (`448ce22`).

#### 3. Ayrılmış kullanıcı adı (`search`, `suggestions`) entegrasyon testi
- **YZ ne önerdi:** `AuthEndpoints.cs` içindeki `IsReservedUsername` kontrolünün test edilmediği tespit edilerek `AuthEndpointsTests.cs` dosyasına `[Theory]` tabanlı test eklendi (`search`, `suggestions`, `SEARCH`).
- **Kabul / Red:** Kabul edildi; `AuthEndpointsTests` grubu (9/9) yerel olarak başarıyla çalıştırıldı.
