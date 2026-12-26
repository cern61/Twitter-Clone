# Backend API

ASP.NET Core 8 minimal API; Supabase PostgreSQL'e EF Core/Npgsql ile bağlanır. Veritabanı tablolarını oluşturmaz veya migration çalıştırmaz. Önce [`database/schema.sql`](../database/schema.sql) Supabase'de uygulanmış olmalıdır.

## Yerel kurulum

PowerShell'de depo kök klasöründeyken:

```powershell
dotnet restore Backend\Backend.csproj
dotnet user-secrets --project Backend\Backend.csproj set "ConnectionStrings:Default" "Host=<session-pooler-host>;Port=5432;Database=postgres;Username=postgres.<project-ref>;Password=<database-password>;SSL Mode=Require;Trust Server Certificate=true;Maximum Pool Size=3"
dotnet user-secrets --project Backend\Backend.csproj set "Jwt:Secret" "<at-least-32-random-bytes>"
dotnet user-secrets --project Backend\Backend.csproj set "Supabase:Url" "https://<project-ref>.supabase.co"
dotnet user-secrets --project Backend\Backend.csproj set "Supabase:SecretKey" "<supabase-secret-key>"
dotnet run --project Backend\Backend.csproj
```

Bağlantı dizesinde Supabase **Session pooler** bilgilerini kullanın. `Supabase:Url` ve `Supabase:SecretKey` yalnızca avatar yükleme (`POST /api/users/me/avatar`) için gerekir; Supabase Storage'da herkese açık (public) `avatars` adlı bir bucket bulunmalıdır. Bu iki değer tanımlı değilse uygulama yine açılır, ancak avatar yükleme isteği `500` döner. Gerçek veritabanı şifresini veya JWT sırrını repoya, `appsettings.json` dosyasına ya da yapay zeka sohbetlerine koymayın. JWT sırrı en az 32 bayt olmalı ve tahmin edilmesi zor seçilmelidir. Değerler `user-secrets` ile yerel makinede saklanır.

Geliştirme ortamında Swagger UI `/swagger` adresindedir; `/health` veritabanına bağlanmadan API durumunu döndürür. Frontend için yerel CORS izinleri `localhost:3000` ve `localhost:5173`'tür. Dağıtımda `Cors:AllowedOrigins` yapılandırma dizisini gerçek frontend adresleriyle ayarlayın.

## Uçlar

| Yöntem | Yol | Kimlik doğrulama | Açıklama |
|---|---|---|---|
| `POST` | `/api/auth/register` | Hayır | Kullanıcı oluşturur ve JWT verir |
| `POST` | `/api/auth/login` | Hayır | Kullanıcı adı/e-posta ve şifreyle giriş |
| `GET` | `/api/users/{username}` | Hayır | Profil ve sayaçlar |
| `GET` | `/api/users/search?q=` | Hayır | Kullanıcı adında veya görünen adda geçen kullanıcılar; harf duyarsız, en fazla 10, kullanıcı adına göre sıralı. Boş arama boş liste, 50 karakterden uzun arama `400` döner |
| `GET` | `/api/users/suggestions` | Evet | Takip edilmeyen en fazla 5 kullanıcı önerisi (kullanıcı adına göre sıralı) |
| `PUT` | `/api/users/me` | Evet | Görünen ad ve profil alanlarını günceller |
| `POST` | `/api/users/me/avatar` | Evet | Profil fotoğrafı yükler (`multipart/form-data`, alan adı `file`); güncel profili döndürür |
| `GET` | `/api/users/{username}/tweets` | Hayır | Varsayılan olarak gönderiler ve yanıtlar. Profil sekmesi `?includeReplies=false` ile sayfalamadan önce yanıtları dışarıda bırakır. |
| `GET` | `/api/users/{username}/followers` | Hayır | En fazla 100 takipçi |
| `GET` | `/api/users/{username}/following` | Hayır | En fazla 100 takip edilen |
| `POST` / `DELETE` | `/api/users/{username}/follow` | Evet | Takip et / takipten çık |
| `GET` | `/api/tweets/{id}` | Hayır | Tweet veya silinmiş tweet yer tutucusu |
| `POST` | `/api/tweets` | Evet | Tweet veya yanıt oluşturur (`content`, isteğe bağlı `parentId`) |
| `DELETE` | `/api/tweets/{id}` | Evet | Yalnızca kendi tweetini soft delete eder |
| `GET` | `/api/tweets/{id}/replies` | Hayır | Yanıtları listeler |
| `PUT` / `DELETE` | `/api/tweets/{id}/like` | Evet | Beğen / beğeniyi kaldır |
| `GET` | `/api/feed/public` | Hayır | Genel akış |
| `GET` | `/api/feed/home` | Evet | Kendi tweetleri ve takip edilenlerin akışı |
| `GET` | `/api/messages` | Evet | Sohbet listesi: her kişi için son mesaj ve okunmamış sayısı, en yeni sohbet önce (en fazla 50) |
| `GET` | `/api/messages/unread-count` | Evet | Toplam okunmamış mesaj sayısı (`{ "count": n }`) |
| `GET` | `/api/messages/{username}` | Evet | O kişiyle sohbetin mesajları, yeniden eskiye, cursor ile 20'şer; karşı tarafın okunmamış mesajlarını okundu yapar |
| `POST` | `/api/messages/{username}` | Evet | Mesaj gönderir (`content`, 1-1000 karakter); `201` döner |
| `GET` | `/api/notifications` | Evet | Bildirimler (beğeni, yanıt, takip), yeniden eskiye, cursor ile 20'şer |
| `GET` | `/api/notifications/unread-count` | Evet | Okunmamış bildirim sayısı (`{ "count": n }`) |
| `PUT` | `/api/notifications/read` | Evet | Tüm bildirimleri okundu yapar; `204` döner |
| `PUT` | `/api/notifications/{id}/read` | Evet | Tek bildirimi okundu yapar; başkasının bildirimi için `404` döner |

Kimlik doğrulamalı istekler `Authorization: Bearer <token>` başlığı kullanır. Token 30 dakika geçerlidir; yenileme (refresh) token'ı yoktur, süre dolunca yeniden giriş gerekir.

`/api/auth` uçları IP başına dakikada 10 istekle sınırlıdır (giriş ve kayıt aynı sayacı paylaşır). Sınır aşılınca `429`, `Retry-After` başlığı ve Türkçe hata mesajı döner. Değerler `RateLimiting:Auth:PermitLimit` ve `RateLimiting:Auth:WindowSeconds` ayarlarıyla değiştirilebilir.

Akış, tweet, yanıt, mesaj ve bildirim listeleri `(created_at, id)` sıralı cursor ile 20 kayıt döndürür; devam etmek için yanıtın `nextCursor` değerini `?cursor=` parametresine verin. Son sayfada `nextCursor` `null` olur. Bozuk veya 512 karakterden uzun bir cursor `400` (`cursor: "Cursor biçimi geçersiz."`) döner.

## Davranış ve güvenlik

- Şifreler BCrypt ile hash'lenir; ham şifre veya hash yanıt gövdesinde dönmez.
- Kullanıcı adı ve e-posta PostgreSQL `citext` eşlemesiyle harf duyarsız aranır.
- Tweet, profil, takip ve beğeni doğrulamaları API'de yapılır; veritabanı kısıtları da korunur.
- Silinen tweetler içerik ve silinme durumu ile yer tutucu olarak dönebilir; akışlarda listelenmez. Silinmiş tweetlere yanıt/beğeni oluşturulamaz.
- Kişi kendini takip edemez ve kendine mesaj gönderemez; ikisi de `400` döner.
- Kullanıcı aramasında baştaki `@` yok sayılır. Arama `lower(...) LIKE ... ESCAPE` ile yapılır; `%` ve `_` joker karakter değil düz metin olarak aranır (kullanıcı adlarında `_` sık geçer).
- `search` ve `suggestions` kullanıcı adı olarak alınamaz (büyük/küçük harf fark etmez); kayıt `400` döner. Bu adlar `/api/users/search` ve `/api/users/suggestions` yollarıyla çakışır ve profil sayfası açılamazdı. Liste `UserEndpoints.ReservedUsernames` içindedir; `/api/users` altına yeni bir sabit `GET` yolu eklenirse oraya da yazılmalıdır.
- Mesaj içeriği, tweet ve profil alanları gibi `EnumerateRunes()` ile sayılır; emoji tek karakterdir.
- `GET /api/messages/{username}` sohbeti açan kişiye karşı tarafın gönderdiği okunmamış mesajları okundu yapar. Okunma zamanı SQL tarafında üretilir, bu sayede `read_at >= created_at` kısıtı bozulmaz.
- Bildirimler yalnızca sahibine görünür. Başkasının bildirimini okundu yapma girişimi, bildirimin varlığını sızdırmamak için `403` değil `404` döner.
- Avatar yükleme: yalnızca JPEG, PNG ve WebP kabul edilir, dosya en fazla 4 MB olabilir. `Content-Type` başlığına güvenilmez; dosyanın ilk baytları (imza) ayrıca kontrol edilir. Gövde 4 MB + 64 KB'tan büyükse form okunmadan `413` döner.
- Veritabanı hataları genel hata yanıtlarına çevrilir; ayrıntılar yalnızca sunucu loglarına yazılır. PostgreSQL kodları şöyle eşlenir: `23505` (unique) → `409`, `23514` (check) → `400`, `23503` (foreign key) → `404`. Aynı anda gelen iki kayıt veya takip isteği bu sayede `500` yerine `409` alır.

## Tehditler ve önlemler

| Tehdit | Önlem | Doğrulayan test |
|---|---|---|
| Art arda şifre deneme | `/api/auth` için IP başına istek sınırı | `AuthRateLimitTests` |
| Hesap var mı diye yoklama (giriş) | Olmayan kullanıcı ve yanlış şifre aynı `401` yanıtını alır | `AuthFlowTests` |
| Veritabanı sızarsa şifrelerin okunması | BCrypt (work factor 12); şifre ve hash yanıtlarda dönmez | `AuthFlowTests` |
| Sahte veya süresi dolmuş token | İmza, issuer, audience ve süre doğrulanır | `TweetEndpointsTests`, `JwtTokenServiceTests` |
| Başkasının verisini değiştirme veya okuma | Kullanıcı kimliği istek gövdesinden değil token'dan alınır; tweet silmede sahiplik kontrol edilir (`403`), bildirim ve sohbetler yalnızca sahibine açıktır | `TweetFlowTests`, `SocialFlowPostgresTests` |
| SQL injection | EF Core sorguları ve `ExecuteSqlInterpolatedAsync` değerleri parametre olarak gönderir | Kod incelemesi |
| Zararlı bağlantı (`javascript:`, `data:`) | Web sitesi ve avatar için yalnızca `http/https` | `ProfileAndFollowEndpointsTests` |
| Görsel gibi gösterilen dosya | Tür, boyut ve dosya imzası kontrolü | `AvatarAndSuggestionTests` |
| Gizli bilgilerin repoya girmesi | `user-secrets` / ortam değişkeni; eksik veya 32 bayttan kısa JWT sırrında uygulama açılmaz | Kod incelemesi |

**Bilinen sınırlar**

- Çıkış yalnızca tarayıcıdaki oturumu siler. Çalınan bir token süresi dolana kadar (en fazla 30 dakika) geçerli kalır; sunucuda iptal listesi yoktur.
- İstek sınırı doğrudan bağlanan IP'ye bakar. API bir ters vekil sunucu (reverse proxy) arkasına konursa tüm kullanıcılar aynı IP'den gelmiş görünür; o durumda `ForwardedHeaders` ayarı gerekir.
- Kayıt ucu, kullanıcı adının veya e-postanın kullanımda olduğunu söyler. Kullanıcıya anlaşılır hata vermek için bilinçli olarak böyledir; toplu yoklamayı istek sınırı yavaşlatır.
- Uygulamanın içinde bir dil modeli çalışmaz. Bu yüzden prompt injection riski üründe yoktur; yapay zekâ yalnızca geliştirme aracıdır.

## Bildirimlerin oluşturulması

Veritabanında trigger yoktur; bildirimleri backend `Services/NotificationWriter.cs` ile yazar.

- Beğeni, yanıt ve takip kaydı **aynı transaction içinde** eklenir: önce asıl kayıt `SaveChanges` ile yazılır, ardından bildirim eklenir, sonra transaction commit edilir. Biri başarısız olursa ikisi de geri alınır.
- Bildirim, EF yerine `ExecuteSqlInterpolatedAsync` ile parametreli SQL olarak (`insert ... on conflict do nothing`) yazılır. Böylece aynı hareket tekrarlandığında (beğen, geri al, tekrar beğen) `notifications_unique_event` kısıtı ikinci kaydı sessizce atlar; kullanıcıya `409` dönmez. EF ile `SaveChanges` kullanılsaydı bu durum bir hata olarak yakalanıp ayrıca ele alınmak zorunda kalırdı.
- Kişi kendi tweetini beğendiğinde veya yanıtladığında bildirim oluşmaz.
- Beğeni veya takip geri alınınca bildirim silinmez.

## Örnek istek akışı: yanıt yazma

Bir tweete yanıt yazıldığında (`POST /api/tweets`, `parentId` dolu) olanlar:

```mermaid
sequenceDiagram
    autonumber
    actor K as Kullanıcı (frontend)
    participant P as Program.cs (JWT, yetki)
    participant E as TweetEndpoints.CreateAsync
    participant N as NotificationWriter
    participant D as PostgreSQL

    K->>P: POST /api/tweets { content, parentId }
    alt Token yok veya geçersiz
        P-->>K: 401
    end
    P->>E: Doğrulanmış istek
    alt İçerik boş veya 280 karakterden uzun
        E-->>K: 400 ValidationProblem
    end
    E->>D: Üst tweetin yazarını oku
    alt Üst tweet yok veya silinmiş
        E-->>K: 404
    end
    rect rgba(128, 128, 128, 0.15)
        Note over E,D: Tek transaction
        E->>D: Yanıtı ekle (SaveChanges)
        E->>N: AddAsync(yazar, yanıtlayan, reply)
        N->>D: insert ... on conflict do nothing
        E->>D: commit
    end
    E->>D: Yanıtı DTO olarak oku (ProjectTweets)
    E-->>K: 201 TweetResponse
```

Kişi kendi tweetini yanıtlarsa `NotificationWriter` kayıt eklemeden döner. Transaction içinde hata olursa yanıt da bildirim de yazılmaz; hata `Services/ApiExceptionHandler.cs` içindeki ortak hata yönetiminde HTTP koduna çevrilir.

## Mimari kararlar

Alternatifler ve kabul edilen bedeller [ADR-0002](adr/0002-backend-mimarisi.md) içindedir. Bileşen diyagramı README'nin [Backend Mimarisi](../README.md#backend-mimarisi) bölümündedir.

- **Minimal API:** Uç noktalar her modül için ayrı bir statik sınıfta (`AuthEndpoints`, `UserEndpoints`, `TweetEndpoints`, `FeedEndpoints`, `MessageEndpoints`, `NotificationEndpoints`) `MapGroup` ile tanımlanır ve `Program.cs`'te extension metotlarıyla kaydedilir. Proje küçük olduğu için controller sınıfları ve her isteğin geçtiği ayrı bir servis/repository katmanı kullanılmadı.
- **DbContext doğrudan enjekte edilir:** EF Core'un `DbContext`'i zaten bir unit of work ve repository görevi gördüğü için üzerine ayrı bir repository katmanı eklenmedi. Birden fazla uçta tekrar eden kod `Services/` altında toplandı: `ApiHelpers` (profil ve tweet projeksiyonu, cursor kodlama), `TweetPaging` (sayfalama) ve `NotificationWriter` (bildirim yazımı). Token üretimi (`JwtTokenService`) ve avatar yükleme (`SupabaseStorageService`) de buradadır. Giriş/kayıt istek sınırı (`AuthRateLimiting`) ve ortak hata yönetimi (`ApiExceptionHandler`) `Program.cs`'i sade tutmak için burada tanımlanır.
- **DTO'lar** `Contracts/ApiModels.cs` içinde `record` tipindedir; varlıklar (`Models/`) yanıt olarak doğrudan dönmez, bu sayede parola hash'i gibi alanlar dışarı çıkmaz.
- **`AppDbContext` içindeki `ProviderSql`:** Üretimde PostgreSQL (`citext`, `gen_random_uuid()`, `now()`) kullanılır. Bellek içi SQLite entegrasyon testleri bu özellikleri desteklemediği için eşlemede sağlayıcıya göre küçük farklar vardır. Gerçek PostgreSQL davranışı ayrıca Testcontainers testleriyle doğrulanır.
