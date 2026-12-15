# Uçtan uca manuel test planı ve sonuçları

Bu belge, uygulamanın tarayıcıda baştan sona denenmesi için hazırlanan senaryoları ve 16 Aralık 2026'daki test turunun sonuçlarını içerir. Otomatik testlerin (xUnit, Vitest) kapsamı [`test.md`](test.md) dosyasındadır; burada amaç kullanıcının gerçekten gördüğü ekranları ve akışları doğrulamaktır.

| Bilgi | Değer |
|-------|-------|
| Test eden | Yusuf Ali Başer (Claude ile birlikte; senaryolar Claude in Chrome ile tarayıcıda yürütüldü) |
| Tarih | 16 Aralık 2026 |
| Sürüm (commit) | `bc13772` (PR #19 ve PR #20 sonrası `main`) |
| Ortam | GitHub Codespaces: PostgreSQL 15 (Docker) + backend + frontend; VS Code port yönlendirmesiyle `localhost` üzerinden |
| Tarayıcı | Google Chrome (Windows) |

## Sonuç özeti

| Toplam | Geçti | Kaldı | Denenmedi |
|--------|-------|-------|-----------|
| 23 | 21 | 2 | 0 |

Kalan iki senaryo: olmayan bir profil açılınca bütün sayfanın kaybolması (T16, 3. adım) ve Ara kutusunun henüz çalışmaması (T23). T23'teki Paylaş adımı panoya yazdığı için denenmedi. Ayrıca iki küçük arayüz bulgusu "Bulunan hatalar" tablosunda.

## Kapsam

**Denenen:** kayıt, giriş, çıkış, yetkisiz erişim, ana akış ve sayfalama, önerilen kullanıcılar, tweet atma, karakter sınırı ve emoji sayımı, XSS girişleri, yanıt, beğeni, tweet silme, tweet detay sayfası, profil görüntüleme ve düzenleme, profil fotoğrafı dosya türü kontrolü, takip ve takipçi listeleri, mesajlaşma, bildirimler, arama.

**Kapsam dışı:**

- **Profil fotoğrafının gerçekten yüklenmesi:** Fotoğraf Supabase Storage'a gider. Yerel ortamda Storage ayarı olmadığı için yalnızca tarayıcıdaki dosya türü kontrolü denendi (T18).
- **Ortak Supabase veritabanı:** Testler ortak veritabanına hiç dokunmaz; her şey Codespace içindeki geçici PostgreSQL'de yapılır.

## Test verisi

Veritabanına [`database/seed.sql`](../database/seed.sql) ve [`database/seed_mesaj_bildirim.sql`](../database/seed_mesaj_bildirim.sql) yüklenir. Tüm hesapların şifresi `Test1234`.

| Hesap | Neden kullanılıyor |
|-------|--------------------|
| `ayse_kaya` | Çok kişiyi takip ediyor, akışı 20'den fazla gönderi içeriyor (sayfalama); mesajları ve bildirimleri var |
| `mehmet_demir` | Mesajlaşma, başkasının tweeti ve bildirim üretme senaryoları için ikinci kullanıcı |
| `cem_ozturk` | `<script>` içeren örnek tweetin ve mesajın sahibi (XSS) |
| `yeni_uye` | Tweeti yok, kimseyi takip etmiyor (boş durum ekranları) |
| `testci01` | T01'de oluşturulan yeni hesap (şifre `Test12345`) |

Senaryolar veritabanına yeni kayıt ekler. Baştan başlamak için "Ortamı sıfırlama" adımına bakın.

## Ortamı kurma (Codespace)

Komutlar depo kök klasöründe, Codespace terminalinde çalıştırılır. Uygulama, VS Code'un port yönlendirmesiyle bilgisayarda `http://localhost:5173` adresinden açılır. Böylece hiçbir portu herkese açık (Public) yapmak gerekmez.

**1. Codespace'i VS Code masaüstünde aç** (port yönlendirmesi için). Terminalde araçları kontrol et:

```bash
docker --version
dotnet --list-sdks   # 8.x görünmeli
node --version
```

**2. Veritabanını kur:**

```bash
docker run -d --name mavi-db -e POSTGRES_PASSWORD=postgres -p 5432:5432 postgres:15-alpine
sleep 8
docker exec -i mavi-db psql -U postgres -c "create role anon nologin; create role authenticated nologin;"
docker exec -i mavi-db psql -U postgres -v ON_ERROR_STOP=1 < database/schema.sql
docker exec -i mavi-db psql -U postgres -c "create extension if not exists pgcrypto with schema extensions;"
docker exec -i mavi-db psql -U postgres -v ON_ERROR_STOP=1 < database/seed.sql
docker exec -i mavi-db psql -U postgres -v ON_ERROR_STOP=1 < database/seed_mesaj_bildirim.sql
```

Son iki komutun çıktısında `Seed yüklendi: 15 kullanıcı, 145 tweet (55 yanıt, 3 silinmiş), 79 takip, 409 beğeni` ve `Yüklendi: 500 bildirim (107 okunmamış), 47 mesaj (7 okunmamış)` satırları görünmeli. `anon` / `authenticated` rolleri ve `pgcrypto` eklentisi Supabase'de hazır gelir; düz PostgreSQL'de bunlar olmadan şema ve örnek veri yüklenmez.

> **Güvenlik:** Codespace, Docker'ın açtığı 5432 portunu kendiliğinden **Public** yapabilir. Ports sekmesinden ya da `gh codespace ports visibility 5432:private -c "$CODESPACE_NAME"` komutuyla **Private** yap. Test turunda bu durumla karşılaşıldı ve port kapatıldı.

**3. Backend'i ve frontend'i başlat:**

```bash
ConnectionStrings__Default='Host=localhost;Port=5432;Database=postgres;Username=postgres;Password=postgres;Search Path=public,extensions' \
Jwt__Secret="$(openssl rand -base64 48)" \
Cors__AllowedOrigins__0=http://localhost:5173 \
ASPNETCORE_ENVIRONMENT=Development ASPNETCORE_URLS=http://0.0.0.0:5080 \
nohup dotnet run --project Backend/Backend.csproj --no-launch-profile > /tmp/backend.log 2>&1 &

(cd Frontend && npm ci && VITE_API_BASE_URL=http://localhost:5080 nohup npm run dev -- --host 0.0.0.0 --port 5173 > /tmp/frontend.log 2>&1 &)

sleep 30 && curl -s localhost:5080/health   # {"status":"ok"}
```

JWT sırrı her başlatmada yeniden üretilir; backend yeniden başlarsa tarayıcıda tekrar giriş yapmak gerekir.

**4. Uygulamayı aç:** Bilgisayardaki tarayıcıda `http://localhost:5173`. Giriş sayfası açılmalı. `http://localhost:5080/health` de `{"status":"ok"}` döndürmeli; döndürmüyorsa VS Code'un Ports sekmesinde 5080'in yönlendirildiğini kontrol et.

**Ortamı sıfırlama:** `docker rm -f mavi-db` ve 2. adımı tekrarla. Codespace yeniden açıldığında veritabanı durmuşsa `docker start mavi-db` yeterli.

### Sorun giderme

| Belirti | Olası neden |
|---------|-------------|
| "Backend sunucusuna bağlanılamadı." | Backend kapalı, 5080 bilgisayara yönlendirilmemiş ya da frontend `VITE_API_BASE_URL` farklı bir adresle başlatılmış (Console'da CORS hatası görünür) |
| "Backend API adresi tanımlanmamış." | Frontend `VITE_API_BASE_URL` olmadan başlatıldı |
| `seed.sql` "tablolarda kullanıcı var" hatası veriyor | Örnek veri daha önce yüklenmiş; sıfırlamak için `docker rm -f mavi-db` |
| Backend açılışta `Jwt:Secret` veya `ConnectionStrings:Default` hatası veriyor | Ortam değişkenleri aynı komutta verilmedi |

## Senaryolar

✅ geçti · ❌ kaldı · ⏭️ denenmedi

| No | Senaryo | Ön koşul | Adımlar | Beklenen sonuç | Sonuç | Not |
|----|---------|----------|---------|----------------|-------|-----|
| T01 | Başarılı kayıt | Giriş yapılmamış | 1. Giriş sayfasında **Kayıt Ol**'a tıkla.<br>2. Görünen ad `Test Kullanıcı`, kullanıcı adı `testci01`, e-posta `testci01@example.com`, şifre `Test12345` gir.<br>3. **Kayıt Ol**'a tıkla. | Hesap oluşur, kullanıcı giriş yapmış olarak ana sayfaya geçer; akışta "Henüz gönderi bulunmuyor." yazar. | ✅ | Kayıttan sonra ayrıca giriş yapmak gerekmiyor, doğrudan ana sayfa açılıyor. |
| T02 | Aynı kullanıcı adıyla kayıt (büyük/küçük harf) | Giriş yapılmamış | 1. Kullanıcı adı `Ayse_Kaya`, e-posta `baska01@example.com`, şifre `Test12345` ile kayıt ol. | "Bu kullanıcı adı zaten kullanılıyor." mesajı görünür (kullanıcı adları büyük/küçük harf duyarsız). | ✅ | |
| T03 | Kısa şifre ve hatalı kullanıcı adı | Giriş yapılmamış | 1. Şifre `kisa123` (7 karakter) ile kayıt ol.<br>2. Kullanıcı adına `ali veli` (boşluklu) yaz.<br>3. Kullanıcı adına `ab` yaz. | 1. "Şifre en az 8 karakter ..." mesajı görünür, hesap oluşmaz.<br>2-3. Tarayıcı formu göndermez, kullanıcı adı alanında biçim uyarısı çıkar. | ✅ | Tarayıcı "Lütfen istenen biçimi eşleştirin." uyarısı veriyor. |
| T04 | Kullanıcı adı ve e-posta ile giriş | Giriş yapılmamış | 1. `ayse_kaya` / `Test1234` ile giriş yap.<br>2. Çıkış yapıp `AYSE_KAYA@EXAMPLE.COM` / `Test1234` ile giriş yap. | İki girişte de ana sayfa açılır; e-posta büyük harfle yazılsa da kabul edilir. | ✅ | |
| T05 | Yanlış şifre / olmayan kullanıcı | Giriş yapılmamış | 1. `ayse_kaya` / `yanlis123`.<br>2. `yok_boyle_biri` / `yanlis123`. | İkisinde de aynı "Giriş bilgileri hatalı." mesajı; kullanıcı adının var olup olmadığı belli olmaz. | ✅ | |
| T06 | Girişsiz erişim | Çıkış yapılmış | Adresin sonunu sırayla `#home`, `#profile/ayse_kaya`, `#messages` yap. | Üçünde de giriş sayfasına yönlendirilir. | ✅ | |
| T07 | Ana akış ve sayfalama | `ayse_kaya` ile giriş | 1. Ana sayfanın yüklenmesini bekle.<br>2. **Daha Fazla Gönderi Yükle**'ye düğme kaybolana kadar tıkla. | İlk yüklemede 20 gönderi; her tıklamada yenileri alta eklenir; aynı gönderi iki kez görünmez; yanıtlar ve silinmiş tweetler akışta yok. | ✅ | 20 → 39 gönderi, ikinci tıklamada düğme kayboldu, tekrar yok. |
| T08 | Boş akış ve önerilen kullanıcılar | Hiç kimseyi takip etmeyen hesap (`testci01`) | 1. Ana sayfaya bak.<br>2. "Önerilen Kullanıcılar"da `ayse_kaya` için **Takip Et**'e tıkla.<br>3. Sayfayı yenile. | 1. "Henüz gönderi bulunmuyor.", öneri listesi dolu.<br>2. Ayşe listeden çıkar.<br>3. Akışta Ayşe'nin gönderileri görünür. | ✅ | Yenileme sonrası akışta 7 gönderi. |
| T09 | Tweet atma | Giriş yapılmış | 1. Boş ve yalnızca boşluklu metinde **Paylaş**'a bak.<br>2. `Manuel test tweeti 1` yazıp paylaş.<br>3. Sol menüde **Gönderi Oluştur**'a tıkla. | 1. **Paylaş** pasif.<br>2. Sayaç artar, alan temizlenir, tweet en üstte görünür.<br>3. Yazma alanına odaklanır. | ✅ | |
| T10 | 280 karakter sınırı ve emoji sayımı | Giriş yapılmış | 1. 280 `a` yapıştırıp paylaş.<br>2. 281 karakter yaz.<br>3. `😀` yazıp sayaca bak.<br>4. 200 `😀` paylaş. | 1. `280/280`, paylaşılır.<br>2. Gönderilemez.<br>3. `1/280` (emoji tek karakter).<br>4. Paylaşılır. | ✅ | 281. karakter alana yazılabiliyor; sayaç `281/280` gösteriyor ve **Paylaş** pasifleşiyor. 280 emoji de `280/280` sayılıyor. |
| T11 | XSS: tweet içeriği düz metin görünmeli | Giriş yapılmış | 1. `<img src=x onerror=alert(1)>` paylaş.<br>2. `<b>kalın mı?</b>` paylaş.<br>3. `cem_ozturk` profilinde `<script>alert("merhaba")</script> ...` tweetine bak. | Üçü de yazıldığı gibi düz metin; uyarı penceresi açılmaz, yazı kalın olmaz. | ✅ | [Ekran görüntüsü](../images/manuel-test/t11-xss-tweetler.jpg) |
| T12 | Yanıt yazma | `ayse_kaya` ile giriş | 1. Başkasının tweetinde **Yanıtla**'ya tıkla.<br>2. `Manuel test yanıtı` yazıp gönder. | Yanıt alanı açılır; gönderince kapanır, yanıt sayısı 1 artar, yanıt yazar adıyla listelenir; ana akışa ayrı gönderi olarak düşmez. | ✅ | Yanıt sayısı 4 → 5. |
| T13 | Kendi tweetini silme | `ayse_kaya` ile giriş | 1. Yeni bir tweet at, **Sil** → **Vazgeç**.<br>2. **Sil** → **Sil**.<br>3. Profildeki gönderi sayısına bak.<br>4. Başka kullanıcıyla aynı profile bak. | 1. Tweet yerinde kalır.<br>2. Akıştan kalkar.<br>3. Sayı 1 azalır.<br>4. Silinen tweet başkasına da görünmez. | ✅ | Uygulamanın kendi onay penceresi: "Gönderi silinsin mi? Bu işlem geri alınamaz." Sayı 8 → 7. |
| T14 | Başkasının tweetini silememe | `ayse_kaya` ile giriş | Akıştaki ve `mehmet_demir` profilindeki tweetlere bak. | **Sil** yalnızca kendi tweetlerinde var. | ✅ | Akışta kendi 3 tweetinde var, diğer 17 tweette ve Mehmet'in 7 tweetinde yok. |
| T15 | Beğenme ve geri alma | Giriş yapılmış | 1. ♡'ye tıkla, sayfayı yenile.<br>2. Tekrar tıkla.<br>3. Hızlıca iki kez tıkla, yenile. | 1. Sayı 1 artar, yenileyince korunur.<br>2. Sayı 1 azalır.<br>3. Sayı en fazla 1 artar; yenileme sonrası sayı ve simge uyumlu. | ✅ | 3 → 4 → 3; çift tıklamada 4, yenileme sonrası 4 ve dolu kalp. |
| T16 | Profil görüntüleme | `ayse_kaya` ile giriş | 1. **Profil**'e tıkla.<br>2. Akışta başkasının adına tıkla.<br>3. Adresi `#profile/yok_boyle_biri` yap. | 1. Bilgiler, sayılar, gönderiler; **Profili Düzenle** var, **Takip Et** yok.<br>2. **Takip Et/Takibi Bırak** ve **Mesaj** var, **Profili Düzenle** yok.<br>3. Sayfa çökmez, menü yerinde kalır, profilin bulunamadığını söyleyen anlaşılır bir mesaj görünür. | ❌ | 1-2 geçti. 3. adımda menü ve bütün sayfa kayboluyor, sol üstte yalnızca "Profil yüklenemedi: Profil isteği başarısız. HTTP 404" yazıyor ([ekran görüntüsü](../images/manuel-test/t16-olmayan-profil.jpg)). |
| T17 | Profil düzenleme | `ayse_kaya`, kendi profilinde | 1. Ad, bio, konum, web sitesini değiştirip kaydet.<br>2. Web sitesini `javascript:alert(1)` yapıp kaydet.<br>3. Ada `<b>Ayşe</b>` yazıp kaydet, tweet kartlarına bak.<br>4. Bir alanı değiştirip **İptal**. | 1. Profil güncellenir, `PUT /api/users/me` bir kez gider.<br>2. "http:// ya da https://" uyarısı, kayıt yapılmaz.<br>3. Ad her yerde düz metin.<br>4. Değişiklik kaydedilmez. | ✅ | Küçük bulgu: sol alttaki kullanıcı kartı eski adı göstermeye devam ediyor (bkz. Bulunan hatalar). |
| T18 | Profil fotoğrafı dosya türü kontrolü | Düzenleme formu açık | `.txt` ya da `.pdf` seçip **Kaydet**. | "Yalnızca JPEG, PNG ve WebP dosyaları kabul edilir." ve istek gönderilmez. | ✅ | Küçük bulgu: altında "Fotoğraf yükleniyor..." yazısı kalıyor ([ekran görüntüsü](../images/manuel-test/t18-dosya-turu.jpg)). |
| T19 | Takip, bırakma ve listeler | `ayse_kaya` ile giriş | 1. `#profile/yeni_uye` → **Takip Et**.<br>2. **Takipçi** listesini aç.<br>3. Yenile.<br>4. **Takibi Bırak**, listeyi tekrar aç.<br>5. Kendi **Takip edilen** listesinden birine tıkla. | 1. Düğme değişir, sayı 1 artar.<br>2. Ayşe listede.<br>3. Korunur.<br>4. Sayı 1 azalır, Ayşe listede yok.<br>5. O kişinin profili açılır. | ✅ | 5 → 6 → 5. |
| T20 | Çıkış yapma | Giriş yapılmış | 1. Profilde **Çıkış Yap**'a tıkla.<br>2. Adresi `#home` yap. | Giriş sayfasına dönülür; oturum silinir, korumalı sayfalar açılmaz. | ✅ | Eski plandaki "henüz bağlanmamış menü öğeleri" senaryosunun yerine geldi (sayfalar artık var). |
| T21 | Mesajlaşma | `ayse_kaya` ve `mehmet_demir` | 1. **Mesajlar** → `cem_ozturk` sohbetini aç.<br>2. `mehmet_demir` sohbetinde `Manuel test mesajı <img src=x onerror=alert(2)>` gönder.<br>3. `mehmet_demir` ile giriş yapıp sohbete bak.<br>4. Bir profilde **Mesaj** düğmesine tıkla.<br>5. Boş ya da boşluklu mesaj göndermeyi dene. | 1. Mesajlar düz metin, okunmamış sayısı 1 azalır.<br>2. Mesaj ve liste önizlemesi düz metin.<br>3. Mehmet'te okunmamış görünür, açınca okundu olur.<br>4. O kişiyle sohbet açılır.<br>5. Mesaj gönderilmez. | ✅ | Mesajlar sayacı 2 → 1 (Ayşe), 2 → 1 (Mehmet). Boş mesajda **Gönder** aktif görünüyor ama istek gitmiyor. |
| T22 | Bildirimler | `mehmet_demir` → `ayse_kaya` | 1. Mehmet, Ayşe'nin bir tweetini beğenir (T08 ve T19'daki takipler de bildirim üretir).<br>2. Ayşe **Bildirimler**'e bakar.<br>3. **Tümünü okundu işaretle**. | 1-2. "Mehmet Demir gönderini beğendi", "… seni takip etmeye başladı" en üstte, menüde sayaç.<br>3. Sayaç sıfırlanır, sayfa değişince de sıfır kalır. | ✅ | Sayaç 10 → 0. |
| T23 | Tweet detay, Paylaş ve Ara | Giriş yapılmış | 1. Bir tweetin `#tweet/<id>` adresini aç.<br>2. Bir tweette **Paylaş**'a bas.<br>3. Sağdaki **Ara** kutusuna `ayse` yazıp Enter'a bas. | 1. Tweet ve yanıtları görünür.<br>2. Bağlantı kopyalanır, "Bağlantı kopyalandı" yazar.<br>3. Arama sonucu görünür. | ❌ | 1 geçti. 2 denenmedi: düğme panoya yazdığı için test sırasında kullanılmadı (kodda bağlantıyı kopyalıyor). 3. **Ara** bir şey yapmıyor; "Gündem" bölümü de "Çok yakında" yazıyor. Bilinen eksik. |

## Bulunan hatalar

| Senaryo | Ne oldu | Beklenen | Kaynak | Durum |
|---------|---------|----------|--------|-------|
| T16 | Olmayan profil açılınca menü ve sayfa tamamen kayboluyor; yalnızca "Profil yüklenemedi: Profil isteği başarısız. HTTP 404" yazısı kalıyor, kullanıcı ancak tarayıcının geri tuşuyla çıkabiliyor. | Menü yerinde kalsın, "Bu kullanıcı bulunamadı." gibi anlaşılır bir mesaj görünsün. | `Frontend/src/controllers/profileController.js`: hata durumunda `app.textContent = ...` bütün uygulamanın içeriğini siliyor. | Açık (frontend) |
| T23 | **Ara** kutusu çalışmıyor. | Kullanıcı araması. | Arayüzde kutu var, işlevi yok; "Gündem" de "Çok yakında". | Bilinen eksik |
| T17 | Ad değiştirildikten sonra sol alttaki kullanıcı kartı eski adı gösteriyor; çıkıp tekrar girince düzeliyor. | Kart yeni adı göstersin. | Giriş sırasında saklanan kullanıcı bilgisi profil güncellemesinden sonra yenilenmiyor. | Açık (küçük) |
| T18 | Desteklenmeyen dosya seçilince hata mesajının üstünde "Fotoğraf yükleniyor..." yazısı kalıyor; yükleme yapılmıyor. | Hata durumunda bu yazı gizlensin. | Profil düzenleme formu. | Açık (küçük) |

Güvenlik açısından önemli bir hata bulunmadı. Tweet, profil, mesaj ve bildirimlerde denenen HTML ve `<script>` girişlerinin hepsi düz metin olarak göründü, hiçbir uyarı penceresi açılmadı.
