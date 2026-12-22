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

## Diğer takım üyeleri

Bu dosyaya her takım üyesi kendi YZ kullanım örneğini aynı biçimde ekleyebilir: YZ ne önerdi, ne kabul edildi veya reddedildi, nasıl müdahale edildi, hangi commit veya PR.
