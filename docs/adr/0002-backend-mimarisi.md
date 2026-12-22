# ADR-0002 — Backend'de Minimal API ve doğrudan `DbContext` kullanmak

- **Durum** · Uygulanıyor
- **Kayıt tarihi** · 22 Aralık 2026
- **Sorumlu** · Ceren Naz Dervişoğlu

Bu kayıt, backend'in ilk sürümünde (`75ea164`, 29 Ekim 2026) kurulan ve mesajlar ile bildirimler eklenirken (`ea0409c`, `b276b96`) korunan yapıyı sonradan belgeler.

## Bağlam

Backend altı modülden oluşur: kimlik doğrulama, kullanıcılar, tweetler, akış, mesajlar ve bildirimler. İşlerin çoğu aynı kalıptadır: isteği doğrula, EF Core ile sorgula veya kaydet, DTO döndür. Veritabanı kuralları ayrıca `schema.sql` içindeki kısıtlarla korunur ([ADR-0001](0001-postgresql-sema-yonetimi.md)). Aynı kod üzerinde birden fazla kişi çalıştığı için bir isteğin izlediği yolun kolay bulunması gerekir.

## Karar

1. Her modül `Endpoints/` altında statik bir sınıftır. Yollar `MapGroup` ile tanımlanır, `Program.cs` içinde kaydedilir.
2. Endpoint metotları `AppDbContext`'i parametre olarak alır ve sorguyu kendisi yazar. Araya ayrı bir iş katmanı veya repository konmaz.
3. Birden fazla yerde gereken ya da dış sisteme giden kod `Services/` altına çıkar: `ApiHelpers`, `TweetPaging`, `NotificationWriter`, `JwtTokenService`, `SupabaseStorageService`. `Services/` her isteğin geçtiği zorunlu bir katman değildir.
4. Varlıklar (`Models/`) yanıt olarak dönmez, `Contracts/` içindeki DTO'lara çevrilir. Böylece `password_hash` gibi alanlar dışarı çıkmaz.

## Alternatifler

| Yaklaşım | Avantaj | Bu proje için maliyet |
|---|---|---|
| Controller sınıfları (MVC) | Yaygın bilinen yapı; filtre ve model doğrulama altyapısı hazır gelir. | Kullanmadığımız altyapı ve modül başına ek sınıf kodu gelir. Yollar, yetki ve bağımlılıklar Minimal API'de de aynı dosyada görülebiliyor. |
| Servis + repository katmanları | İş kuralları HTTP'den ve EF Core'dan ayrı birim testiyle sınanabilir. | `DbContext` zaten unit of work, `DbSet` repository görevi görür. Metotların çoğu çağrıyı bir alt katmana aktarmaktan ibaret kalırdı. |
| Clean Architecture (ayrı projeler) | Bağımlılık yönü derleyiciyle zorlanır, veritabanı değiştirmek kolaylaşır. | Altı tablo için dört proje ve çok sayıda arayüz gerekir. PostgreSQL'e özgü `citext` ve `on conflict` bilinçli kullanıldığı için veritabanından bağımsızlık hedefimiz değil. |
| **Minimal API + doğrudan `DbContext`** | Bir isteğin tamamı tek metotta okunur, dosya sayısı azdır. | Aşağıdaki sonuçlar kabul edilir. |

## Sonuçlar

**Kazanç:** Yeni bir uç eklemek için genellikle bir endpoint metodu ve bir DTO yeterlidir. Hata çevirisi ve yetki tek yerde, `Program.cs` içinde kurulur.

**Bedel:**

- İş kuralları endpoint içinde olduğu için çoğu, birim testiyle değil HTTP üzerinden entegrasyon testiyle sınanır. Bunun için `WebApplicationFactory`, SQLite ve Testcontainers kullanılır ([test.md](../test.md)).
- Endpoint'ler EF Core'a bağlıdır. ORM değişirse hepsi değişir.
- `UserEndpoints.cs` 400 satırı geçti; profil, avatar, arama ve takip aynı dosyada.

**Ne zaman yeniden değerlendirilir?** Aynı iş kuralı ikinci bir endpoint'te gerekirse o kural `Services/` altına taşınır. Bir kuralı HTTP dışından (ör. zamanlanmış görev) çalıştırmak gerekirse ayrı bir servis katmanı açılır. `UserEndpoints.cs` büyümeye devam ederse önce takip ve avatar uçları ayrı dosyalara bölünür. Bu geçişler modül modül yapılabilir; API adresleri değişmez.
