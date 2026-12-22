# Uçtan uca manuel test planı ve sonuçları

Bu belge, uygulamanın tarayıcıda baştan sona denenmesi için hazırlanan senaryoları ve test turlarının sonuçlarını içerir: 16 Aralık 2026'da 23 senaryonun hepsi denendi, 17 Aralık'ta hata düzeltmelerinden (PR #25 ve `448ce22`) sonra kalan ve değişen senaryolar yeniden denendi. 22 Aralık'ta teslimden önceki son kodla, temiz kurulmuş veritabanı üzerinde tam bir tur daha yapıldı ve ayrılmış kullanıcı adları için yeni bir senaryo (T24) eklendi. Otomatik testlerin (xUnit, Vitest) kapsamı [`test.md`](test.md) dosyasındadır; burada amaç kullanıcının gerçekten gördüğü ekranları ve akışları doğrulamaktır.

| Bilgi | Değer |
|-------|-------|
| Test eden | Yusuf Ali Başer (Claude ile birlikte; senaryolar Claude in Chrome ile tarayıcıda yürütüldü) |
| Tarih | 16 Aralık 2026 (ilk tur), 17 Aralık 2026 (yeniden deneme), 22 Aralık 2026 (üçüncü tur) |
| Sürüm (commit) | İlk tur: `bc13772` (PR #19 ve #20 sonrası). Yeniden deneme: `448ce22` (PR #25 ve kullanıcı arama sonrası). Üçüncü tur: `22b6823` (PR #26–#37 ve Dependabot güncellemeleri sonrası; bu PR'daki test değişiklikleri uygulamayı etkilemiyor) |
| Ortam | GitHub Codespaces: PostgreSQL 15 (Docker) + backend + frontend; VS Code port yönlendirmesiyle `localhost` üzerinden |
| Tarayıcı | Google Chrome (Windows) |

## Sonuç özeti

| Tur | Toplam | Geçti | Kaldı |
|-----|--------|-------|-------|
| İlk tur (16 Aralık, `bc13772`) | 23 | 21 | 2 |
| Yeniden deneme sonrası (17 Aralık, `448ce22`) | 23 | **23** | 0 |
| Üçüncü tur (22 Aralık, `22b6823`, temiz veritabanı) | 24 | **23** | 1 |

İlk turda kalan iki senaryo (T16 olmayan profil, T23 arama) ve iki küçük bulgu düzeltildi ve yeniden denenerek geçti. İlk iki turda denenmeyen T23 Paylaş adımı 22 Aralık'ta denendi ve geçti. Yeniden denemede çıkan yeni bulgu (örnek verideki profil fotoğraflarının CSP yüzünden yüklenmemesi) PR #27 ile düzeltildi (bkz. Bulunan hatalar).

### Üçüncü tur (22 Aralık)

17 Aralık'tan sonra `main`'e kullanıcı adı kısıtları (Ceren, PR #37), CSP ve frontend düzeltmeleri (Yunus, PR #36), veritabanı değişiklikleri (Ahmet, PR #30–#35) ve Dependabot güncellemeleri girdi. Bu yüzden veritabanı `docker rm -f mavi-db` ile silinip aşağıdaki kurulum adımlarıyla baştan kuruldu ve 24 senaryo sırayla yeniden denendi: 23'ü geçti, yeni eklenen T24'ün son adımı kaldı. Örnek veri yüklemesi önceki turlarla aynı sayıları verdi (15 kullanıcı, 145 tweet, 500 bildirim, 47 mesaj).

- Önceki turlarla aynı sonuçlar: akış 20 → 39 gönderi (T07), `testci01`'in Ayşe'yi takip edince akışa 7 gönderi gelmesi (T08), yanıt sayısı 4 → 5 (T12), gönderi sayısı 14 → 13 (T13), beğeni 3 → 4 → 3 ve çift tıklamada en fazla 1 artış (T15), takipçi 5 → 6 → 5 (T19), mesaj rozeti 2 → 1 hem Ayşe'de hem Mehmet'te (T21), bildirim rozeti 8 → 0 (T22).
- Değişenler: T17'de `javascript:alert(1)` web sitesi artık backend tarafından reddediliyor ("website geçerli bir http:// veya https:// adresi olmalıdır"), kayıt yine yapılmıyor. Keşfet sekmesi 20 gönderi gösterdi; ekrandaki örnek profil fotoğraflarının 8'i de yüklendi (PR #27'den sonra CSP engellemiyor).
- Yeni senaryo T24'te asıl değişiklik (bu adlarla kayıt olamama) çalışıyor; 3. adımda ise `#profile/search` adresi "bulunamadı" yerine genel hata mesajı gösterdi. Gerçek bir kullanıcı bu adı alamadığı için düşük önemli bir bulgu (bkz. Bulunan hatalar).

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
| T01 | Başarılı kayıt | Giriş yapılmamış | 1. Giriş sayfasında **Kayıt Ol**'a tıkla.<br>2. Görünen ad `Test Kullanıcı`, kullanıcı adı `testci01`, e-posta `testci01@example.com`, şifre `Test12345` gir.<br>3. **Kayıt Ol**'a tıkla. | Hesap oluşur, kullanıcı giriş yapmış olarak ana sayfaya geçer; "Takip ettiklerin" sekmesinde "Takip ettiğin kişilerin gönderisi yok. Keşfet sekmesinden…" yazar. | ✅ | Kayıttan sonra doğrudan ana sayfa açılıyor. 17 Aralık'ta `testci02` ile yeniden denendi: boş akış mesajı ve "Takip ettiklerin / Keşfet" sekmeleri görünüyor, Keşfet'te 20 gönderi var. |
| T02 | Aynı kullanıcı adıyla kayıt (büyük/küçük harf) | Giriş yapılmamış | 1. Kullanıcı adı `Ayse_Kaya`, e-posta `baska01@example.com`, şifre `Test12345` ile kayıt ol. | "Bu kullanıcı adı zaten kullanılıyor." mesajı görünür (kullanıcı adları büyük/küçük harf duyarsız). | ✅ | |
| T03 | Kısa şifre ve hatalı kullanıcı adı | Giriş yapılmamış | 1. Şifre `kisa123` (7 karakter) ile kayıt ol.<br>2. Kullanıcı adına `ali veli` (boşluklu) yaz.<br>3. Kullanıcı adına `ab` yaz. | 1. "Şifre en az 8 karakter ..." mesajı görünür, hesap oluşmaz.<br>2-3. Tarayıcı formu göndermez, kullanıcı adı alanında biçim uyarısı çıkar. | ✅ | Tarayıcı "Lütfen istenen biçimi eşleştirin." uyarısı veriyor. |
| T04 | Kullanıcı adı ve e-posta ile giriş | Giriş yapılmamış | 1. `ayse_kaya` / `Test1234` ile giriş yap.<br>2. Çıkış yapıp `AYSE_KAYA@EXAMPLE.COM` / `Test1234` ile giriş yap. | İki girişte de ana sayfa açılır; e-posta büyük harfle yazılsa da kabul edilir. | ✅ | |
| T05 | Yanlış şifre / olmayan kullanıcı | Giriş yapılmamış | 1. `ayse_kaya` / `yanlis123`.<br>2. `yok_boyle_biri` / `yanlis123`. | İkisinde de aynı "Giriş bilgileri hatalı." mesajı; kullanıcı adının var olup olmadığı belli olmaz. | ✅ | |
| T06 | Girişsiz erişim | Çıkış yapılmış | Adresin sonunu sırayla `#home`, `#profile/ayse_kaya`, `#messages` yap. | Üçünde de giriş sayfasına yönlendirilir. | ✅ | |
| T07 | Ana akış ve sayfalama | `ayse_kaya` ile giriş | 1. Ana sayfanın yüklenmesini bekle.<br>2. **Daha Fazla Gönderi Yükle**'ye düğme kaybolana kadar tıkla. | İlk yüklemede 20 gönderi; her tıklamada yenileri alta eklenir; aynı gönderi iki kez görünmez; yanıtlar ve silinmiş tweetler akışta yok. | ✅ | 20 → 39 gönderi, ikinci tıklamada düğme kayboldu, tekrar yok. |
| T08 | Boş akış ve önerilen kullanıcılar | Hiç kimseyi takip etmeyen hesap (`testci01`) | 1. Ana sayfaya bak.<br>2. "Önerilen Kullanıcılar"da `ayse_kaya` için **Takip Et**'e tıkla.<br>3. Sayfayı yenile. | 1. Boş akış mesajı, öneri listesi dolu.<br>2. Ayşe listeden çıkar.<br>3. Akışta Ayşe'nin gönderileri görünür. | ✅ | Yenileme sonrası akışta 7 gönderi. İlk turda mesaj "Henüz gönderi bulunmuyor." idi; `448ce22`'den beri "Takip ettiğin kişilerin gönderisi yok…" (bkz. T01). |
| T09 | Tweet atma | Giriş yapılmış | 1. Boş ve yalnızca boşluklu metinde **Paylaş**'a bak.<br>2. `Manuel test tweeti 1` yazıp paylaş.<br>3. Sol menüde **Gönderi Oluştur**'a tıkla. | 1. **Paylaş** pasif.<br>2. Sayaç artar, alan temizlenir, tweet en üstte görünür.<br>3. Yazma alanına odaklanır. | ✅ | |
| T10 | 280 karakter sınırı ve emoji sayımı | Giriş yapılmış | 1. 280 `a` yapıştırıp paylaş.<br>2. 281 karakter yaz.<br>3. `😀` yazıp sayaca bak.<br>4. 200 `😀` paylaş. | 1. `280/280`, paylaşılır.<br>2. Gönderilemez.<br>3. `1/280` (emoji tek karakter).<br>4. Paylaşılır. | ✅ | 281. karakter alana yazılabiliyor; sayaç `281/280` gösteriyor ve **Paylaş** pasifleşiyor. 280 emoji de `280/280` sayılıyor. |
| T11 | XSS: tweet içeriği düz metin görünmeli | Giriş yapılmış | 1. `<img src=x onerror=alert(1)>` paylaş.<br>2. `<b>kalın mı?</b>` paylaş.<br>3. `cem_ozturk` profilinde `<script>alert("merhaba")</script> ...` tweetine bak. | Üçü de yazıldığı gibi düz metin; uyarı penceresi açılmaz, yazı kalın olmaz. | ✅ | [Ekran görüntüsü](../images/manuel-test/t11-xss-tweetler.jpg) |
| T12 | Yanıt yazma | `ayse_kaya` ile giriş | 1. Başkasının tweetinde **Yanıtla**'ya tıkla.<br>2. `Manuel test yanıtı` yazıp gönder. | Yanıt alanı açılır; gönderince kapanır, yanıt sayısı 1 artar, yanıt yazar adıyla listelenir; ana akışa ayrı gönderi olarak düşmez. | ✅ | Yanıt sayısı 4 → 5. |
| T13 | Kendi tweetini silme | `ayse_kaya` ile giriş | 1. Yeni bir tweet at, **Sil** → **Vazgeç**.<br>2. **Sil** → **Sil**.<br>3. Profildeki gönderi sayısına bak.<br>4. Başka kullanıcıyla aynı profile bak. | 1. Tweet yerinde kalır.<br>2. Akıştan kalkar.<br>3. Sayı 1 azalır.<br>4. Silinen tweet başkasına da görünmez. | ✅ | Uygulamanın kendi onay penceresi: "Gönderi silinsin mi? Bu işlem geri alınamaz." Sayı 8 → 7. |
| T14 | Başkasının tweetini silememe | `ayse_kaya` ile giriş | Akıştaki ve `mehmet_demir` profilindeki tweetlere bak. | **Sil** yalnızca kendi tweetlerinde var. | ✅ | Akışta kendi 3 tweetinde var, diğer 17 tweette ve Mehmet'in 7 tweetinde yok. |
| T15 | Beğenme ve geri alma | Giriş yapılmış | 1. ♡'ye tıkla, sayfayı yenile.<br>2. Tekrar tıkla.<br>3. Hızlıca iki kez tıkla, yenile. | 1. Sayı 1 artar, yenileyince korunur.<br>2. Sayı 1 azalır.<br>3. Sayı en fazla 1 artar; yenileme sonrası sayı ve simge uyumlu. | ✅ | 3 → 4 → 3; çift tıklamada 4, yenileme sonrası 4 ve dolu kalp. |
| T16 | Profil görüntüleme | `ayse_kaya` ile giriş | 1. **Profil**'e tıkla.<br>2. Akışta başkasının adına tıkla.<br>3. Adresi `#profile/yok_boyle_biri` yap. | 1. Bilgiler, sayılar, gönderiler; **Profili Düzenle** var, **Takip Et** yok.<br>2. **Takip Et/Takibi Bırak** ve **Mesaj** var, **Profili Düzenle** yok.<br>3. Sayfa çökmez, menü yerinde kalır, profilin bulunamadığını söyleyen anlaşılır bir mesaj görünür. | ✅ | İlk turda ❌: 3. adımda menü ve bütün sayfa kayboluyordu, yalnızca "Profil yüklenemedi: Profil isteği başarısız. HTTP 404" yazıyordu ([önce](../images/manuel-test/t16-olmayan-profil.jpg)). PR #25'te düzeltildi; 17 Aralık'ta menü yerinde, profil alanında "Bu kullanıcı bulunamadı." ([sonra](../images/manuel-test/t16-duzeltildi.jpg)). |
| T17 | Profil düzenleme | `ayse_kaya`, kendi profilinde | 1. Ad, bio, konum, web sitesini değiştirip kaydet.<br>2. Web sitesini `javascript:alert(1)` yapıp kaydet.<br>3. Ada `<b>Ayşe</b>` yazıp kaydet, tweet kartlarına bak.<br>4. Bir alanı değiştirip **İptal**. | 1. Profil güncellenir, `PUT /api/users/me` bir kez gider.<br>2. "http:// ya da https://" uyarısı, kayıt yapılmaz.<br>3. Ad her yerde düz metin.<br>4. Değişiklik kaydedilmez. | ✅ | İlk turdaki küçük bulgu (sol alttaki kullanıcı kartının eski adı göstermesi) PR #25'te düzeltildi; 17 Aralık'ta kart kaydın hemen ardından yeni adı gösterdi. |
| T18 | Profil fotoğrafı dosya türü kontrolü | Düzenleme formu açık | `.txt` ya da `.pdf` seçip **Kaydet**. | "Yalnızca JPEG, PNG ve WebP dosyaları kabul edilir." ve istek gönderilmez. | ✅ | İlk turdaki küçük bulgu ("Fotoğraf yükleniyor..." yazısının kalması, [ekran görüntüsü](../images/manuel-test/t18-dosya-turu.jpg)) PR #25'te düzeltildi; 17 Aralık'ta yalnızca hata mesajı görünüyor. |
| T19 | Takip, bırakma ve listeler | `ayse_kaya` ile giriş | 1. `#profile/yeni_uye` → **Takip Et**.<br>2. **Takipçi** listesini aç.<br>3. Yenile.<br>4. **Takibi Bırak**, listeyi tekrar aç.<br>5. Kendi **Takip edilen** listesinden birine tıkla. | 1. Düğme değişir, sayı 1 artar.<br>2. Ayşe listede.<br>3. Korunur.<br>4. Sayı 1 azalır, Ayşe listede yok.<br>5. O kişinin profili açılır. | ✅ | 5 → 6 → 5. |
| T20 | Çıkış yapma | Giriş yapılmış | 1. Profilde **Çıkış Yap**'a tıkla.<br>2. Adresi `#home` yap. | Giriş sayfasına dönülür; oturum silinir, korumalı sayfalar açılmaz. | ✅ | Eski plandaki "henüz bağlanmamış menü öğeleri" senaryosunun yerine geldi (sayfalar artık var). |
| T21 | Mesajlaşma | `ayse_kaya` ve `mehmet_demir` | 1. **Mesajlar** → `cem_ozturk` sohbetini aç.<br>2. `mehmet_demir` sohbetinde `Manuel test mesajı <img src=x onerror=alert(2)>` gönder.<br>3. `mehmet_demir` ile giriş yapıp sohbete bak.<br>4. Bir profilde **Mesaj** düğmesine tıkla.<br>5. Boş ya da boşluklu mesaj göndermeyi dene. | 1. Mesajlar düz metin, okunmamış sayısı 1 azalır.<br>2. Mesaj ve liste önizlemesi düz metin.<br>3. Mehmet'te okunmamış görünür, açınca okundu olur.<br>4. O kişiyle sohbet açılır.<br>5. Mesaj gönderilmez. | ✅ | Mesajlar sayacı 2 → 1 (Ayşe), 2 → 1 (Mehmet). Boş mesajda **Gönder** aktif görünüyor ama istek gitmiyor. |
| T22 | Bildirimler | `mehmet_demir` → `ayse_kaya` | 1. Mehmet, Ayşe'nin bir tweetini beğenir (T08 ve T19'daki takipler de bildirim üretir).<br>2. Ayşe **Bildirimler**'e bakar.<br>3. **Tümünü okundu işaretle**. | 1-2. "Mehmet Demir gönderini beğendi", "… seni takip etmeye başladı" en üstte, menüde sayaç.<br>3. Sayaç sıfırlanır, sayfa değişince de sıfır kalır. | ✅ | Sayaç 10 → 0. |
| T23 | Tweet detay, Paylaş ve kullanıcı arama | Giriş yapılmış | 1. Bir tweetin `#tweet/<id>` adresini aç.<br>2. Bir tweette **Paylaş**'a bas.<br>3. Sağdaki arama kutusuna `meh` yaz, sonuca tıkla.<br>4. Olmayan bir ad ve `<img src=x onerror=alert(9)>` yaz. | 1. Tweet ve yanıtları görünür.<br>2. Bağlantı kopyalanır, "Bağlantı kopyalandı" yazar.<br>3. Eşleşen kullanıcılar listelenir, tıklayınca profil açılır.<br>4. "Kullanıcı bulunamadı.", kod çalışmaz. | ✅ | İlk turda ❌ (arama kutusu çalışmıyordu). `448ce22`'de İpek'in kullanıcı aramasıyla geçti: `meh` → "Mehmet Demir @mehmet_demir", tıklayınca profil açıldı; olmayan adda "Kullanıcı bulunamadı."; XSS denemesi çalışmadı. 2. adım 22 Aralık'ta (`19c2bea`) denendi: Burak Çelik'in tweetinde **Paylaş**'a basınca butonun yanında "Bağlantı kopyalandı" yazdı ve 2 saniye sonra kayboldu; panoda `http://localhost:5173/#tweet/<id>` adresi vardı. Bu adres açılınca tweet ve 5 yanıtı göründü. "Gündem" bölümü hâlâ "Çok yakında". |
| T24 | Ayrılmış kullanıcı adları | Giriş yapılmamış | 1. Kullanıcı adı `search` ile kayıt ol.<br>2. Kullanıcı adı `Suggestions` ile kayıt ol.<br>3. Giriş yapıp adresi `#profile/search` ve `#profile/suggestions` yap. | 1-2. "Bu kullanıcı adı kullanılamaz." mesajı, hesap oluşmaz (bu adlar API'de `/api/users/search` ve `/api/users/suggestions` ile çakışır).<br>3. Sayfa çökmez, profilin bulunamadığı anlaşılır. | ❌ | 22 Aralık'ta eklendi (PR #37). 1-2. adımlar geçti. 3. adımda menü yerinde kaldı ama mesaj "Bu kullanıcı bulunamadı." yerine "Profil yüklenemedi. Lütfen daha sonra tekrar deneyin." (bkz. Bulunan hatalar). |

## Bulunan hatalar

| Senaryo | Ne oldu | Beklenen | Kaynak | Durum |
|---------|---------|----------|--------|-------|
| T16 | Olmayan profil açılınca menü ve sayfa tamamen kayboluyordu; yalnızca "Profil yüklenemedi: Profil isteği başarısız. HTTP 404" yazısı kalıyordu. | Menü yerinde kalsın, anlaşılır bir mesaj görünsün. | `profileController.js`: hata durumunda `app.textContent = ...` bütün sayfayı siliyordu. | Düzeltildi (Yunus, PR #25), 17 Aralık'ta doğrulandı |
| T23 | **Ara** kutusu çalışmıyordu. | Kullanıcı araması. | Arayüzde kutu vardı, işlevi yoktu. | Düzeltildi (İpek, `448ce22`), 17 Aralık'ta doğrulandı |
| T17 | Ad değiştirildikten sonra sol alttaki kullanıcı kartı eski adı gösteriyordu. | Kart yeni adı göstersin. | Giriş sırasında saklanan kullanıcı bilgisi güncellenmiyordu. | Düzeltildi (Yunus, PR #25), 17 Aralık'ta doğrulandı |
| T18 | Desteklenmeyen dosyada hata mesajının üstünde "Fotoğraf yükleniyor..." yazısı kalıyordu. | Hata durumunda bu yazı gizlensin. | Profil düzenleme formu. | Düzeltildi (Yunus, PR #25), 17 Aralık'ta doğrulandı |
| Genel (17 Aralık) | Örnek verideki profil fotoğrafları yüklenmiyor, yerlerinde kırık resim simgesi görünüyor. Tarayıcı `img-src` ihlali bildiriyor (`https://i.pravatar.cc/...`). | Örnek veriyle de fotoğraflar görünsün. | PR #25'te eklenen CSP (`index.html`) fotoğrafları yalnızca `'self'` ve `https://*.supabase.co`'dan yüklemeye izin veriyor; `database/seed.sql`'deki avatarlar `i.pravatar.cc`'de. Gerçek yüklenen fotoğraflar Supabase'den geldiği için canlıda etkilenmeyebilir; demo ve sunumda kırık görünür. | Düzeltildi: CSP'deki `img-src`'ye `https://i.pravatar.cc` eklendi, 17 Aralık'ta doğrulandı |
| Genel (22 Aralık) | `#profile/search` ve `#profile/suggestions` açılınca "Bu kullanıcı bulunamadı." yerine "Profil yüklenemedi. Lütfen daha sonra tekrar deneyin." yazıyor. | Olmayan diğer profillerdeki gibi "Bu kullanıcı bulunamadı." | Bu adresler profil yerine arama ve öneri uç noktalarına gidiyor (`/api/users/search` → `[]`, `/api/users/suggestions` → liste); frontend profil beklediği için genel hatayı gösteriyor. PR #37 bu adlarla kaydı engellediği için gerçek bir kullanıcı etkilenmiyor; yalnızca elle yazılan adreste mesaj yanlış. | Açık (düşük önem): frontend bu iki adı doğrudan "bulunamadı" sayabilir ya da profil uç noktası ayrı bir yola taşınabilir |

Güvenlik açısından önemli bir hata bulunmadı. Tweet, profil, mesaj ve bildirimlerde denenen HTML ve `<script>` girişlerinin hepsi düz metin olarak göründü, hiçbir uyarı penceresi açılmadı.
