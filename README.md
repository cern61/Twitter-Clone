# TWITTER CLONE

**Ders:** Yapay Zeka Destekli Yazılım Geliştirme

**Takım:** Mavi Takım

## 👥 Mavi Takım Üyeleri

| Üye | Sorumluluk Alanı |
|-----|------------------|
| İpek Hellaçoğlu | Backend |
| Ahmet Yasin Geldi | Database |
| Ceren Naz Dervişoğlu | Backend| 
| Yusuf Ali Başer | Test |
| Yunus Emre Bulut | Frontend |

---

## 🎯 Genel Bakış

Mavi Takım'ın ürünü; kullanıcıların kısa mesaj paylaşabildiği, birbirini takip edebildiği ve
kişiselleştirilmiş bir zaman tünelinde içerik görebildiği bir Twitter klonudur.

---

## 🛠 Kullanılan Teknolojiler

| Katman | Teknoloji |
|--------|-----------|
| Ön yüz (Frontend) | Vanilla JavaScript (ES Modules), HTML, CSS — Vite |
| Arka yüz (Backend) | C# / ASP.NET Core 8 Minimal API |
| Veritabanı | Supabase PostgreSQL |
| ORM / PostgreSQL sürücüsü | EF Core / Npgsql |
| Kimlik doğrulama | JWT |
| Test | xUnit, ASP.NET Core WebApplicationFactory, SQLite (bellek içi), Testcontainers (PostgreSQL), Vitest (frontend) |
| Kod kalitesi | SonarQube |
| Versiyon kontrol | Git & GitHub |
| Mimari | Katmanlı istemci-sunucu: Vanilla JS SPA (pages → controllers → services) + ASP.NET Core 8 Minimal API (Endpoints → EF Core `DbContext`; ortak işler `Services` altında) + PostgreSQL |

---

## 🤖 Yapay Zeka Kullanımı

Yapay zeka bu projede **geliştirme aracı** olarak kullanılmıştır.

| Araç | Kullanım amacı | Projedeki örnek |
|------|----------------|-----------------|
| GitHub Copilot (Copilot SDK, VS Code) | Kod geliştirme, hata ayıklama ve dokümantasyon | ASP.NET Core backend'in oluşturulması, derleme hatalarının giderilmesi ve çalıştırma/API yönergelerinin hazırlanması |
| Claude ve Claude Code | Tasarım, test üretimi, hata ayıklama ve dokümantasyon | Veritabanı şeması, ayrı örnek veri betikleri, PostgreSQL entegrasyon testleri |
| Codex | Veritabanı doğrulaması ve performans analizi | Temiz kurulum ile yükseltme karşılaştırması, kısıt testleri ve profil sorgusunun iyileştirilmesi |
| Claude — Backend | Copilot ile kurulan altyapının geliştirilmesi, hata düzeltme ve mimari dokümantasyon | Mesaj ve bildirim uçları, akış ve emoji düzeltmeleri, ayrılmış kullanıcı adları, ADR-0002 ve diyagramlar |
| Claude (claude.ai) ve Claude Code (Opus 5.5) — Frontend | Kod inceleme, planlama, refactor, hata ayıklama ve doğrulama | Mesajlar ve bildirimler, modüllere bölme, CSP ve XSS koruması, CI'daki `%VITE_` kontrolü, üretim CSS'indeki `backdrop-filter` hatası |

[Yapay zekâ kullanım kaydı](docs/yapay-zeka.md) ekip kararlarını, değiştirilen önerileri ve doğrulama örneklerini içerir.

---

## 🗄 Veri Tabanı

Veritabanı Supabase üzerinde PostgreSQL'dir. Şemanın tek kaynağı `database/schema.sql` dosyasıdır.
EF Core tablo oluşturmaz (migration kullanılmaz), yalnızca mevcut tablolara eşlenir.
Diyagram kaynağı: `database/schema.dbml` ([dbdiagram.io](https://dbdiagram.io) ile açılır).

[Kurulum ve veri modeli](docs/database.md) · [ADR-0001 — Şema yönetimi](docs/adr/0001-postgresql-sema-yonetimi.md) · [Sorgu planları ve indeks ölçümleri](docs/database-performance.md)

Yeni kurulumda yalnızca `database/schema.sql` gerekir. `001` aynı tabloları eski kurulumlara ekler. `002`, `search` ve `suggestions` kullanıcı adlarını engeller. Örnek veriler ayrı bir demo ortamı içindir. Ortak ortama yüklemeyin.

```mermaid
erDiagram
    USERS ||--o{ TWEETS : yazar
    USERS ||--o{ LIKES : begenir
    TWEETS ||--o{ LIKES : begeni_alir
    USERS ||--o{ FOLLOWS : takip_eder
    USERS ||--o{ FOLLOWS : takip_edilir
    TWEETS ||--o{ TWEETS : yanitlanir
    USERS ||--o{ MESSAGES : gonderir
    USERS ||--o{ MESSAGES : alir
    USERS ||--o{ NOTIFICATIONS : bildirim_alir
    USERS ||--o{ NOTIFICATIONS : tetikler
    TWEETS ||--o{ NOTIFICATIONS : ilgili

    USERS {
        uuid id PK
        citext username UK
        varchar display_name
        citext email UK
        text password_hash
        varchar bio
        varchar location
        varchar website
        varchar avatar_url
        timestamptz created_at
        timestamptz updated_at
    }
    TWEETS {
        uuid id PK
        uuid user_id FK
        uuid parent_id FK
        varchar content
        timestamptz created_at
        timestamptz deleted_at
    }
    LIKES {
        uuid user_id PK
        uuid tweet_id PK
        timestamptz created_at
    }
    FOLLOWS {
        uuid follower_id PK
        uuid following_id PK
        timestamptz created_at
    }
    MESSAGES {
        uuid id PK
        uuid sender_id FK
        uuid recipient_id FK
        varchar content
        timestamptz created_at
        timestamptz read_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid recipient_id FK
        uuid actor_id FK
        varchar type
        uuid tweet_id FK
        timestamptz created_at
        timestamptz read_at
    }
```

| Tablo | İçerik | Kurallar |
|-------|--------|----------|
| `users` | Kullanıcılar | Kullanıcı adı 3-15 karakter (`a-z`, `0-9`, `_`), kullanıcı adı ve e-posta büyük/küçük harf duyarsız benzersiz, şifre BCrypt hash olarak saklanır |
| `tweets` | Tweetler ve yanıtlar | `parent_id` doluysa kayıt yanıttır, yanıta da yanıt verilebilir. İçerik 1-280 karakter |
| `likes` | Beğeniler | `(user_id, tweet_id)` birincil anahtar: aynı tweet iki kez beğenilemez |
| `follows` | Takip ilişkileri | `(follower_id, following_id)` birincil anahtar, kişi kendini takip edemez |
| `messages` | Özel mesajlar | İki kişi arasındaki mesajların tamamı bir sohbettir. İçerik 1-1000 karakter, kişi kendine mesaj atamaz, `read_at` boşsa okunmamıştır |
| `notifications` | Beğeni, yanıt ve takip bildirimleri | `type`: `like`, `reply`, `follow`. Kişi kendi hareketinden bildirim almaz, aynı hareket için ikinci bildirim oluşmaz |

**Tasarım kararları**

- **Kimlikler UUID:** Tahmin edilemez, C# `Guid` tipine birebir karşılık gelir.
- **Soft delete:** Silinen tweetin `deleted_at` alanı dolar ve içeriği silinir (`NULL`). Satır kalır, böylece başkalarının yazdığı yanıtlar kaybolmaz.
- **Akış: fan-out on read.** Akış, istek anında takip edilenlerin tweetlerinden tek sorguyla üretilir. Bu ölçekte doğru indekslerle yeterince hızlıdır ve ek tablo gerektirmez. Takipçi sayıları çok büyüdüğünde, tweetin takipçilerin zaman tüneline yazıldığı fan-out on write yaklaşımına geçilebilir.
- **Sayaçlar saklanmaz:** Beğeni, yanıt ve takipçi sayıları `COUNT` ile hesaplanır. Her zaman doğrudur ve indeksler sayesinde hızlıdır.
- **Cursor tabanlı sayfalama:** Akışlar `(created_at, id)` çiftine göre 20'şerli gelir. Yeni tweet geldiğinde kayma olmaz, derin sayfalarda hız düşmez.
- **Kurallar iki katmanda:** Kurallar API'de doğrulanır, veritabanında da `CHECK`, `UNIQUE` ve yabancı anahtar kısıtlarıyla korunur.
- **Güvenlik:** Tüm tablolarda RLS açıktır ve politika tanımlı değildir. Bu yüzden Supabase'in otomatik REST API'si verilere erişemez. Veriye yalnızca backend erişir.

**İndeksler:** genel akış `tweets(created_at, id)` (yalnızca silinmemişler), profil ve takip akışı `tweets(user_id, created_at, id)`,
yanıtlar `tweets(parent_id, created_at)`, beğeni sayısı `likes(tweet_id)`, takipçi sayısı `follows(following_id)`,
sohbet `messages(sender_id, recipient_id, created_at, id)`, gelen kutusu `messages(recipient_id, created_at, id)`,
bildirim listesi `notifications(recipient_id, created_at, id)`, okunmamış bildirim sayısı `notifications(recipient_id)` (yalnızca okunmamışlar).

---

## 💻 Frontend

Frontend, herhangi bir framework kullanılmadan **Vanilla JavaScript (ES Modules), HTML ve CSS** ile yazılmıştır. Geliştirme sunucusu ve derleme için **Vite** kullanılır. Tüm veriler backend API'sinden gelir; sayfalar tarayıcıda hash tabanlı bir router ile değişir.

### ✨ Özellikler

- **Hesap:** kayıt, giriş ve çıkış; oturum süresi dolunca (sunucu `401` döndürünce) otomatik olarak çıkış yapılıp giriş ekranına dönülür.
- **Gönderiler:** 280 karakterlik gönderi paylaşma (emoji tek karakter sayılır), beğeni, yanıt ve kendi gönderisini silme.
- **Akışlar:** ana sayfada iki sekme vardır: "Takip ettiklerin" (kendi ve takip edilenlerin gönderileri) ve "Keşfet" (herkesin gönderileri). Seçilen sekme oturum boyunca hatırlanır.
- **Kullanıcı arama:** sağ paneldeki kutuya yazınca kullanıcı adı veya görünen ada göre arama yapılır (yazmayı bıraktıktan 300 ms sonra); Enter ilk sonucun profilini açar, Escape aramayı temizler.
- **Paylaşma ve detay:** paylaş butonu gönderi bağlantısını panoya kopyalar (dokunmatik cihazlarda paylaşım menüsü açılır); gönderi metnine tıklayınca gönderi detay sayfası açılır.
- **Profil:** profil görüntüleme ve düzenleme, avatar yükleme (JPEG/PNG/WebP, en fazla 4 MB), takipçi / takip edilen listeleri, takip etme ve önerilen kullanıcılar.
- **Mesajlar ve bildirimler:** özel mesajlaşma (1-1000 karakter), beğeni / yanıt / takip bildirimleri; menüde okunmamış mesaj ve bildirim sayısı rozetleri.
- **Otomatik yenileme:** açık sohbet, sohbet listesi ve menü rozetleri sayfa yenilenmeden güncellenir.
- **Planlananlar:** gündem kartı "Çok yakında" olarak gösterilir.

### 📁 Klasör Yapısı

```text
Frontend/
├── src/
│   ├── main.js          # Giriş noktası: stil, ortak dinleyiciler, rozet yenileme ve router'ı başlatır
│   ├── router.js        # Hash tabanlı rotalar ve giriş kontrolü (requireAuth, isLoggedIn)
│   ├── controllers/     # Sayfa olaylarını yönetir: giriş/kayıt, ana sayfa, profil, gönderi detayı, gönderi butonları
│   ├── pages/           # Sayfaların HTML'ini üretir: giriş, kayıt, ana sayfa, profil, gönderi detayı, mesajlar, bildirimler
│   ├── components/      # Tekrar kullanılan parçalar: menü, gönderi kartı ve listesi, gönderi kutusu, rozetler, toast, onay penceresi, ikonlar
│   ├── services/        # Backend API çağrıları (auth, akış, profil, gönderi, mesaj, bildirim) ve oturum
│   │   └── apiClient.js # Tüm isteklerin geçtiği ortak fonksiyon: token, hata mesajları, 401'de çıkış
│   ├── utils/           # Yardımcılar: tarih biçimleme, HTML kaçışlama, güvenli bağlantı kontrolü, DOM yardımcıları
│   │   └── poller.js    # Otomatik yenileme zamanlayıcısı
│   └── style.css        # Tüm arayüz stilleri (koyu/açık tema değişkenleri)
├── tests/               # Vitest testleri: services/, components/, pages/, utils/
├── .env.example         # Örnek ortam değişkenleri (VITE_API_BASE_URL, VITE_SUPABASE_URL)
└── index.html
```

### 🧭 Sayfalar ve Rotalar

| Rota | Sayfa | Giriş gerekir mi |
|------|-------|------------------|
| `#login` | Giriş | Hayır |
| `#register` | Kayıt | Hayır |
| `#home` | Ana sayfa (akış, gönderi paylaşma, önerilen kullanıcılar) | Evet |
| `#profile/{kullanıcı}` | Profil (`#profile` tek başına kendi profilini açar) | Evet |
| `#tweet/{id}` | Gönderi detayı ve yanıtları | Evet |
| `#messages` | Mesajlar | Evet |
| `#notifications` | Bildirimler | Evet |

Tanımsız bir adres, giriş yapılmışsa `#home`'a, yapılmamışsa `#login`'e yönlendirilir.

### 🖼 Ekran Görüntüleri

![Giriş ekranı](images/arayuz/giris.png)

Giriş: kullanıcı adı veya e-posta ve şifreyle oturum açılır; buradan kayıt ekranına geçilir.

![Kayıt ekranı](images/arayuz/kayit.png)

Kayıt: görünen ad, kullanıcı adı, e-posta ve şifreyle yeni hesap oluşturulur.

![Ana sayfa](images/arayuz/anasayfa.png)

Ana sayfa: "Takip ettiklerin" ve "Keşfet" sekmeleri, gönderi kutusu (280 karakter sayacıyla), sağda kullanıcı arama, gündem kartı ve önerilen kullanıcılar.

![Gönderi ayrıntısı](images/arayuz/gonderiayrinti.png)

Gönderi ayrıntısı (`#tweet/{id}`): gönderi ve altında yanıtları.

![Profil sayfası](images/arayuz/profil.png)

Profil: avatar, bio, konum, katılma tarihi, gönderi / takip edilen / takipçi sayıları; kendi profilinde "Profili Düzenle" ve "Çıkış Yap".

![Mesajlar sayfası](images/arayuz/mesaj.png)

Mesajlar: solda aranabilir sohbet listesi, sağda seçilen kişiyle sohbet ve mesaj yazma alanı.

![Bildirimler sayfası](images/arayuz/bildirim.png)

Bildirimler: yanıt ve takip bildirimleri; yanıtlarda gönderinin metni de görünür.

### 🏗 Mimari

- **Router:** adres çubuğundaki `#` kısmına göre sayfa seçilir; giriş gerektiren sayfalar `requireAuth()` ile korunur.
- **Katmanlar:** `pages` HTML üretir → `controllers` olayları yönetir → `services` API çağrılarını yapar.
- **Tek API istemcisi:** tüm istekler `apiClient.js` içindeki `apiRequest` üzerinden geçer; token eklenir, backend hata mesajları tek yerde ayrıştırılır, `401` cevabında oturum kapatılır.
- **Event delegation:** beğeni, yanıt, paylaş ve silme butonları her kart için ayrı değil, uygulama kökündeki tek bir dinleyiciyle yönetilir.
- **XSS koruması:** kullanıcı verileri `escapeHTML` veya `textContent` ile basılır; avatar ve web sitesi bağlantılarında yalnızca `http`/`https` adreslerine izin verilir.
- **Otomatik yenileme:** açık sohbet 5 sn, sohbet listesi 15 sn, menü rozetleri 30 sn'de bir yenilenir; sekme gizliyken durur, sayfadan çıkınca kapanır.
- **Bildirim ve onay:** `alert()` / `confirm()` yerine toast mesajları ve klavyeyle kullanılabilen, erişilebilir bir onay penceresi kullanılır.

### 🧪 Kalite

- **ESLint** ile kod kalitesi kontrol edilir.
- **Vitest** ile 32 dosyada 429 test çalışır. Testler gerçek backend'e gitmez, `fetch` taklit edilir.
- Lint, testler ve üretim derlemesi **GitHub Actions** CI hattında otomatik çalışır.

```powershell
npm run lint    # ESLint
npm test        # Vitest
npm run build   # Üretim derlemesi (dist/)
```

### ▶️ Frontend'i Çalıştırma

> **Not:** Frontend tek başına çalışmaz; önce backend'in [Backend'i Çalıştırma](#backendi-çalıştırma) adımlarıyla başlatılması gerekir. Sıra: **1)** veritabanı şeması → **2)** backend → **3)** frontend.

Gereksinimler: **Node.js 20.19+ veya 22.12+** ve çalışan backend. PowerShell'de depo kök klasöründen:

```powershell
cd Frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Başlatma tamamlandığında http://localhost:5173 adresini açın.

Ortam değişkenleri `Frontend/.env.local` dosyasından okunur. Bu dosya `.gitignore` ile dışarıda tutulur; repoya yalnızca `.env.example` eklenir. Bir değeri değiştirince geliştirme sunucusunu yeniden başlatın.

| Değişken | Ne işe yarar? | Örnek değer | Eksik olursa |
|----------|---------------|-------------|--------------|
| `VITE_API_BASE_URL` | İsteklerin gönderildiği backend adresi | `http://localhost:5080` | İstekler gönderilmez, "Backend API adresi tanımlanmamış." hatası görünür |
| `VITE_SUPABASE_URL` | CSP'de profil fotoğraflarına izin verilen Supabase adresi. Supabase panelinde **Project Settings > API > Project URL**'de bulunur | `https://proje-kimligi.supabase.co` | Build uyarı verir, Supabase'deki profil fotoğrafları yüklenmez |

`.env.example`'daki Supabase adresi yalnızca örnektir; profil fotoğraflarının görünmesi için kendi projenizin adresini yazın.

**Sık karşılaşılan sorun:** Uygulama "Backend API adresi tanımlanmamış." hatası veriyorsa `Frontend/.env.local` dosyası eksiktir; `.env.example` dosyasını `.env.local` olarak kopyalayıp geliştirme sunucusunu yeniden başlatın.

#### Üretim paketini denemek

Önce `npm run dev` açıksa kapatın (aynı portu kullanır). Backend çalışırken `Frontend` klasöründe:

```powershell
npm run build
npm run preview -- --port 5173 --strictPort
```

Ardından http://localhost:5173 adresini açın. Önizleme 5173 portunda açılmalıdır: backend'in CORS ayarı (`Backend/Program.cs`) geliştirme ortamında varsayılan olarak yalnızca `http://localhost:3000` ve `http://localhost:5173` adreslerine izin verir; Vite'ın varsayılan önizleme portu 4173'te API istekleri CORS hatası verir. `--strictPort`, 5173 doluysa başka porta geçmek yerine hata verip durur. Ortam değişkenleri pakete build sırasında yazılır; `.env.local` değişirse yeniden build alın.

---

## 🚀 Backend

Backend, ASP.NET Core 8 Minimal API ile modüler bir klasör yapısında geliştirilmiştir:

```text
Backend/
├── Contracts/   # İstek ve yanıt DTO'ları
├── Data/        # EF Core DbContext ve PostgreSQL eşlemeleri
├── Endpoints/   # Authentication, kullanıcı, tweet, akış, mesaj ve bildirim uçları
├── Models/      # User, Tweet, Like, Follow, Message ve Notification varlıkları
├── Services/    # JWT, ortak API yardımcıları, cursor sayfalama, bildirim oluşturma, istek sınırı, hata yönetimi ve Supabase Storage
├── Program.cs   # DI, JWT, CORS, ara katman sırası ve endpoint kaydı
└── appsettings.json
```
<img src="images/api.png" alt="Backend Api" width="600" height="400">

### Backend Mimarisi

Endpoint'ler isteği doğrular ve `AppDbContext`'i doğrudan kullanır; arada zorunlu bir servis veya repository katmanı yoktur. `Services/` yalnızca birden fazla uçta gereken veya dış sisteme giden kodu içerir.

```mermaid
flowchart TB
    SPA["Frontend (Vanilla JS)"] -->|"HTTP + JSON, Bearer JWT"| PIPE

    subgraph API["Backend — ASP.NET Core 8"]
        PIPE["Program.cs<br/>hata yönetimi → CORS → istek sınırı → JWT → yetki"]
        PIPE --> EP["Endpoints/<br/>Auth · User · Tweet · Feed · Message · Notification"]
        EP <-->|"istek / yanıt DTO'ları"| DTO["Contracts/"]
        EP -->|"ortak işler"| SVC["Services/<br/>ApiHelpers · TweetPaging · NotificationWriter<br/>JwtTokenService · SupabaseStorageService<br/>AuthRateLimiting · ApiExceptionHandler"]
        EP -->|"sorgu ve kayıt"| DB["Data/AppDbContext<br/>Models/ varlıkları"]
        SVC --> DB
    end

    DB -->|"EF Core + Npgsql"| PG[("Supabase PostgreSQL")]
    SVC -->|"avatar, HTTPS"| ST[("Supabase Storage")]
```

Gerekçe ve değerlendirilen alternatifler: [ADR-0002 — Backend mimarisi](docs/adr/0002-backend-mimarisi.md). Bir isteğin adım adım akışı: [`docs/backend.md`](docs/backend.md#örnek-istek-akışı-yanıt-yazma).

### Modüller ve Görevler

| Modül | Görev |
|-------|------------|
| Authentication | Kayıt/giriş, BCrypt parola hash'leme ve JWT üretimi |
| Users | Profil görüntüleme/güncelleme, avatar yükleme (Supabase Storage), tweet listesi, takip ilişkileri, kullanıcı arama ve önerileri |
| Tweets | Tweet/yanıt oluşturma, görüntüleme ve sahibinin soft delete işlemi |
| Feed | Genel akış ve takip edilen kullanıcıların akışı |
| Likes | Tweet beğenme ve beğeniyi kaldırma |
| Messages | Özel mesajlaşma, sohbet listesi ve okunmamış mesaj sayısı |
| Notifications | Beğeni, yanıt ve takip bildirimleri, okundu işaretleme |

EF Core, Npgsql üzerinden Supabase PostgreSQL'e bağlanır. `UseSnakeCaseNamingConvention()` ve `citext` eşlemeleri mevcut veritabanı şemasına uyum sağlar. Tablolar [`database/schema.sql`](database/schema.sql) ile yönetilir; backend migration çalıştırmaz veya otomatik tablo oluşturmaz. Akışlar `(created_at, id)` cursor sıralamasıyla 20 kayıtlık sayfalar döndürür.

### Backend'i Çalıştırma

Gereksinimler: **.NET 8 SDK**, Supabase PostgreSQL bağlantısı ve önceden uygulanmış veritabanı şeması. Önce Supabase SQL Editor'de [`database/schema.sql`](database/schema.sql) dosyasını çalıştırın. PowerShell'de depo kök klasöründen:

```powershell
dotnet restore Backend\Backend.csproj
dotnet user-secrets --project Backend\Backend.csproj set "ConnectionStrings:Default" "Host=<session-pooler-host>;Port=5432;Database=postgres;Username=postgres.<project-ref>;Password=<database-password>;SSL Mode=Require;Trust Server Certificate=true;Maximum Pool Size=3"
dotnet user-secrets --project Backend\Backend.csproj set "Jwt:Secret" "<en-az-32-bayt-uzunlugunda-rastgele-bir-sir>"
dotnet user-secrets --project Backend\Backend.csproj set "Supabase:Url" "https://<project-ref>.supabase.co"
dotnet user-secrets --project Backend\Backend.csproj set "Supabase:SecretKey" "<supabase-secret-key>"
dotnet run --project Backend\Backend.csproj
```

Bağlantı değerlerini Supabase **Session pooler** ayarlarından alın; `<...>` alanlarını gerçek değerlerle değiştirin. Gerçek veritabanı şifresini veya JWT sırrını kaynak koduna, `appsettings.json` dosyasına ya da GitHub'a eklemeyin. Başlatma tamamlandığında terminalde gösterilen `/swagger` adresini açın. API uçları, istek biçimleri ve güvenlik ayrıntıları için [`docs/backend.md`](docs/backend.md) dosyasına bakın.

---

## 🧩 Karşılaşılan Zorluklar ve Çözümler

### Frontend

- **CSP ve avatarlar:** PR #25'te eklenen CSP, örnek verideki `i.pravatar.cc` avatarlarını engelliyordu ve Supabase için her projeye izin veren `*.supabase.co` joker karakterini kullanıyordu. → İlki Yusuf'un manuel testinde, ikincisi SonarQube taramasında bulundu. → `i.pravatar.cc` CSP'ye eklendi; joker karakterin yerine `VITE_SUPABASE_URL`'den gelen tek proje adresi geldi, değişken tanımsızsa Supabase kaynağı hiç yazılmıyor. → `808fee6` (PR #27), `5f99e97`
- **CI'da doldurulmamış değişken:** CI'daki build ortam değişkeni almadığı için CI'ın ürettiği `dist/index.html`'deki CSP'de `%VITE_API_BASE_URL%` metni olduğu gibi kalıyordu. → Yerelde `.env` olmadan build alınıp `dist/index.html` incelenerek doğrulandı. → Build adımına örnek değerler verildi; `%VITE_` kalırsa CI'ı kıran bir kontrol adımı eklendi. → `33ad551`
- **lightningcss ve `backdrop-filter`:** Üretim paketinde yarı saydam başlıklar (Ana Sayfa, profil, mobil alt menü) bulanıklaşmıyor, arkadaki yazı okunuyordu; `npm run dev`'de sorun yoktu. → Üretim paketinin tarayıcı kontrolündeki ekran görüntülerinde fark edildi; küçültülmüş CSS'te standart `backdrop-filter` satırının silindiği görüldü. lightningcss bu satır `-webkit-` satırından önce yazılınca onu siliyordu. → Satırların sırası değiştirildi, küçültmeden sonra standart satırların korunduğunu kontrol eden test eklendi. → `e7a5fd2`

### Backend

- **Silinen tweetler akışta görünüyordu:** `ProjectTweets` içindeki `IgnoreQueryFilters()` yalnızca alt sorgunun değil, tüm sorgunun soft delete filtresini kapatıyordu. → Yusuf'un tweet akışı testi yakaladı. → `TweetPaging.ReadAsync` içine açık `DeletedAt == null` şartı eklendi. → `2e611bd`
- **Tekrarlanan bildirimler:** Beğen, geri al, tekrar beğen sırası ikinci bir bildirim eklemeye çalışıp veritabanındaki benzersizlik kısıtına takılırdı. → Bildirim `on conflict do nothing` ile, asıl kayıtla aynı transaction içinde yazılıyor; tekrar eden kayıt sessizce atlanıyor. → `bfe968c`, `3e88278`
- **Kullanıcı adı ve adres çakışması:** `search` adıyla kayıt olunabiliyordu, ama `/api/users/search` arama ucuna gittiği için bu kişinin profili açılamıyordu (`suggestions` için de aynı). → Frontend'in kullandığı adresleri değiştirmek yerine bu iki ad kayıtta reddediliyor.

### Test

- **Testler ortak veritabanına dokunmamalıydı:** Ekibin tek bir ortak Supabase veritabanı var; testler oraya yazsaydı herkesin verisi bozulurdu. Bellekte SQLite ise PostgreSQL'e özgü `citext` ve `NULLS NOT DISTINCT` gibi davranışları kapsamıyor. → Uç nokta testleri bellekte SQLite ile, bildirim ve mesaj akışları Testcontainers ile Docker'da `database/schema.sql`'den kurulan geçici bir PostgreSQL'de çalışıyor; test bitince ikisi de siliniyor. → `d0e37f5`
- **Testlerde `Jwt:Secret` hatası:** İlk uç nokta testleri, `Jwt:Secret` ayarı bulunamadığı için uygulama açılmadan düşüyordu. → Testler ilk kez çalıştırılınca görüldü. → Test ayarları `ConfigureAppConfiguration` yerine `UseSetting` ile verildi. → `af9ebb0`
- **SonarQube Reliability C:** Taramada beklenmeyen Promise çağrıları (`javascript:S9383`) bug olarak sayıldı. → Çağrılan fonksiyonların hatalarını kendi içinde yakaladığı kontrol edildi. → Çağrılar `void` ile "bilerek beklenmiyor" olarak işaretlendi; Reliability A oldu, davranış değişmedi. → `87f7793` (PR #21)
- **Metin değişince eski test CI'ı kırdı:** `448ce22` ile boş akış mesajı değişti, ama `homeFeed.test.js` eski metni beklediği için `main` ve açık PR'ların hepsi kırmızıya döndü. → CI kaydından tek kalan testin bu olduğu görüldü. → Test yeni metne göre güncellendi, Keşfet sekmesi için ayrı test eklendi. → `e88b7e1` (PR #26)
- **Manuel testte açık port:** Codespace, Docker'ın açtığı 5432 portunu kendiliğinden herkese açık (Public) yaptı. → Manuel test sırasında Ports sekmesinde fark edildi. → Port Private yapıldı; uygulama VS Code port yönlendirmesiyle `localhost`'tan açılıyor ve test planına bu uyarı eklendi. → `d13dda0` (PR #24)

<!-- Veritabanı alt başlığını ilgili üye ekleyecek -->

---

## 🧪 Test

[Final kalite raporu ve SonarQube sonuçları](docs/test.md#final-kalite-raporu)

Backend testleri `Backend.Tests` projesindedir (xUnit). Testler uygulamayı bellekte ayağa kaldırır ve API'ye gerçek HTTP istekleri gönderir. **Ortak Supabase veritabanına hiç bağlanmaz:** veritabanı gerektiren testler bellekte geçici bir SQLite veritabanı, bildirim ve mesaj akışları ise Docker'da `database/schema.sql` ile kurulan geçici bir PostgreSQL kullanır; test bitince ikisi de silinir. Frontend servisleri Vitest ile test edilir. Tüm testler GitHub Actions CI hattında her pull request'te otomatik çalışır.

Depo kök klasöründen:

```bash
python database/tests/run.py       # bağımsız PostgreSQL kontrolleri (Python ve PostgreSQL 15+)
dotnet test Backend.Tests          # backend (PostgreSQL testleri için Docker gerekir)
cd Frontend && npm ci && npm test  # frontend
```

| Test grubu | Ne doğrulanır |
|------------|---------------|
| [Veritabanı kontrolleri](docs/database.md#otomatik-kontroller) | Temiz kurulum ve yükseltme uyumu, örnek veriler, tekrarlı kurulum koruması, kısıtlar, RLS ve sorgu planları |
| Servis birim testleri | Cursor kodlama/çözme, sayfalama filtresi, JWT içeriği ve imzası |
| Yetki kontrolü | Giriş gerektiren tüm uçlar token olmadan, sahte veya süresi dolmuş token ile `401` döner |
| Girdi doğrulama | Tweet (1-280), mesaj (1-1000), profil alanları ve URL'ler; emojiler tek karakter sayılır |
| Kayıt ve giriş akışı | Başarılı kayıt/giriş, tekrarlanan kullanıcı adı/e-posta, BCrypt ile saklanan şifre |
| Sosyal akışlar (PostgreSQL) | Takip, beğeni, yanıt, bildirimler ve mesajlaşma; bildirimlerin oluşması ve okundu işaretlenmesi |
| Frontend (Vitest) | Servisler ve `apiClient`: istek adresi, gövdesi, token'ı, query, `401`'de çıkış, hata mesajları, avatar dosya türü/boyut kontrolleri; bileşenler: gönderi kartı, menü, toast, onay penceresi, rozet yenileme; sayfalar: bildirimler, çıkış butonu; otomatik yenileme zamanlayıcısı |
| Hatalı istekler | Bozuk cursor `400`, geçersiz id biçimi `404` döner; sunucu çökmez |

Test dosyaları, kapsanan senaryolar ve bilinen eksikler için [`docs/test.md`](docs/test.md) dosyasına bakın.

