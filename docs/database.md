# Veritabanı

Sorumlu: Ahmet Yasin Geldi · Supabase (PostgreSQL) · Şema: [`database/schema.sql`](../database/schema.sql) · Diyagram: [`database/schema.dbml`](../database/schema.dbml) ([dbdiagram.io](https://dbdiagram.io)'ya yapıştırılır)

## Dosyalar

| Dosya | Ne işe yarar |
|-------|--------------|
| `database/schema.sql` | Şemanın **tek doğru kaynağı**. Boş veritabanında bir kez çalıştırılır. |
| `database/seed.sql` | İsteğe bağlı örnek veri: 15 kullanıcı, 145 tweet, takip ve beğeniler. Tüm şifreler `Test1234`. Yalnızca boş veritabanına yüklenir. |
| `database/seed_mesaj_bildirim.sql` | İsteğe bağlı örnek mesaj ve bildirim verisi. `seed.sql`'den sonra çalıştırılır. Bildirimler mevcut beğeni, yanıt ve takiplerden türetilir. |
| `database/changes/` | Kurulu veritabanına sonradan uygulanan şema değişiklikleri. Her dosya bir kez, numara sırasıyla çalıştırılır. Aynı değişiklik `schema.sql`'e de işlenir, bu yüzden yeni kurulumda bu klasör çalıştırılmaz. |
| `database/schema.dbml` | Yalnızca çizim içindir. Supabase'de **çalışmaz**. |

## Kurulum sırası

PostgreSQL 15 veya üzeri gerekir. Takip bildirimlerinde boş `tweet_id` değerlerini eşit sayan `UNIQUE NULLS NOT DISTINCT` kullanılır. Supabase'de `anon` ve `authenticated` rolleri hazırdır. Yerel test aracı bu rolleri kendi geçici sunucusunda oluşturur.

| Başlangıç durumu | Yapılacak işlem |
|---|---|
| Yeni boş proje | Yalnızca [schema.sql](../database/schema.sql) çalıştırılır. `001` ve `002` bu dosyaya dahil. |
| Ayrı ve boş demo ortamı | Şema kurulduktan sonra sırasıyla [seed.sql](../database/seed.sql) ve [seed_mesaj_bildirim.sql](../database/seed_mesaj_bildirim.sql) bir kez çalıştırılabilir. |
| Mesaj ve bildirim tabloları bulunmayan ilk sürüm | Veriyi yedekleyip [001](../database/changes/001_mesajlar_bildirimler.sql) ardından aşağıdaki 002 uygulanır. Mevcut kullanıcılar ve gönderiler korunur. |
| Güncel ortak veritabanı | Kurulum veya örnek veri betiği tekrar çalıştırılmaz. Tablolardan yalnızca biri varsa önce şema farkı incelenir. |

Örnek hesapların parolası herkese açıktır. Demo verilerini yalnızca izole geliştirme ortamında kullanın. Ortak verileri silmeyin. `seed.sql`, BCrypt için `pgcrypto` eklentisini `extensions` şemasında kurar. Önceden başka bir şemada kuruluysa önce eklentinin konumunu kontrol edin. Mesaj betiği örnek kullanıcıları ve boş mesaj/bildirim tablolarını bekler. Eksik eşleşmede işlemi geri alır.

| Değişiklik | Ne ekler | Ortak veritabanında |
|------------|----------|---------------------|
| `001_mesajlar_bildirimler.sql` | `messages`, `notifications` tabloları | 13 Kasım 2026 tarihli `7f1b462` kaydına göre uygulandı |
| `002_reserved_usernames.sql` | Profil yollarıyla çakışan kullanıcı adlarını engeller | Uygulama durumu doğrulanmadı |

### 001 kuruluysa

Önce veriyi yedekleyin. Tüm kullanıcıları görebilen bir rolle şu salt okunur kontrolü çalıştırın.

```sql
select id, username from public.users
where lower(username::text collate "C") in ('search', 'suggestions');
```

Satır dönerse yükseltmeyi durdurun ve hesap sahibiyle yeni adı belirleyin.
[002](../database/changes/002_reserved_usernames.sql) mevcut adları değiştirmez.
Çakışma varsa işlem geri alınır. Kısıt henüz yoksa betiği bir kez çalıştırın,
ardından `database/verify_version.sql` ile kontrol edin. ASCII kullanıcı adları
için C sıralaması, Türkçe yerel ayarda da SUGGESTIONS yazımını yakalar.
API'deki ayrılmış adlar değiştiğinde kısıt ve testleri de güncelleyin.

## Yeni SQL değişikliği ekleme

1. [Değişiklik klasörüne](../database/changes/) bir sonraki üç basamaklı numarayla, örneğin `003_ornek.sql` adıyla tek bir işlem ekleyin. Eski dosyaları değiştirmeyin. Aynı değişikliği temiz kurulum için `schema.sql` içine işleyin.
2. Depo kökünde aşağıdaki komutu kendi dosyanızın adıyla çalıştırın. Çıktıyı [manifest.sha256](../database/changes/manifest.sha256) sonuna ekleyin. UTF-8 metnin satır sonları LF olarak hesaplanır.

```bash
python -c "from pathlib import Path; import hashlib; p=Path('database/changes/003_ornek.sql'); print(hashlib.sha256(p.read_text(encoding='utf-8').encode()).hexdigest(), p.name, sep='  ')"
```

3. [Sürüm kontrolüne](../database/verify_version.sql) yeni değişikliğin doğrulanabilir sonuçlarını ekleyin. Bu dosya yalnızca şemayı okur. Mevcut 001 kontrolü tabloların RLS ayarlarını, bildirim benzersizliğini ve altı indeksin ve benzersiz olay indeksinin tablo, yöntem, sütun sırası, sıralama yönü ve kısmi filtre tanımlarını sınar. Bir betiğin hangi tarihte uygulandığını kanıtlamaz.
4. CI eksik, yinelenen, sırası bozuk veya içeriği kayıtla uyuşmayan değişiklikleri reddeder. Betikler geçici yükseltme veritabanında sırayla çalışır. Kurulumların şema dökümleri eşleşmelidir. PR incelemesinde önceki sürümlerin kayıtlarının değiştirilmediğini ayrıca kontrol edin.

## Otomatik kontroller

Python 3.10+, tam Git geçmişi ve PostgreSQL 15+ araçları (`initdb`, `pg_ctl`, `createdb`, `psql`, `pg_dump`) PATH üzerinde olmalı. PostgreSQL kurulumunda `citext`, `pgcrypto` ve performans deneyi için `pg_trgm` bulunmalı. Linux'ta normal kullanıcıyla çalıştırın. Sığ klonda önce `git fetch --unshallow` gerekir.

```bash
python database/tests/run.py
```

[Test aracı](../database/tests/run.py) yalnızca localhost üzerinde geçici bir PostgreSQL sunucusu açar. Projenin bağlantı dizesini okumaz. Her çalıştırmada iki veritabanı kurar ve sonunda sunucuyu kapatıp geçici dosyaları kaldırır.

1. Güncel şema ile `4ddedf1` sürümünün örnek veri yüklendikten sonra numaralı değişikliklerle yükseltilmiş halini `pg_dump --schema-only` üzerinden karşılaştırır. Fark varsa çıktıda gösterir.
2. İki kurulumda da örnek verilerin tekrar yüklenemediğini doğrular. [Bütünlük kontrolleri](../database/tests/integrity.sql) gönderi ve sohbet sayılarını, bildirimlerin kaynak olaylarla eşleşmesini, RLS durumunu ve REST rollerinin izinlerini denetler.
3. [Kısıt testleri](../database/tests/constraints.sql) 20 hatalı yazmanın beklenen kısıtla reddedildiğini doğrular. Ayrıca soft delete sonrasında yanıtın korunduğunu, fiziksel silmede ilişkili yanıtın kaldırıldığını sınar.
4. [Sorgu planlarını](database-performance.md) ölçer. Bu kontroller Docker gerektirmez. HTTP üzerinden PostgreSQL testleri ayrıca Testcontainers ile çalışır.

### Eş zamanlı yazmalar

[Eşzamanlılık testi](../database/tests/concurrency.py) geçici veritabanında iki ayrı PostgreSQL oturumu açar. İlk oturum kaydı ekler ve ikinci oturumun gerçekten kilit beklediğini `pg_blocking_pids` ile doğrulamadan işlemi tamamlamaz. Zaman aşımı testi başarısız kılar.

Harf farkıyla yinelenen kullanıcı adı, beğeni ve takip işlemlerinde ikinci yazma beklenen benzersizlik kısıtına takılmalıdır. Aynı takip bildirimi iki kez yazıldığında `ON CONFLICT DO NOTHING` tek kayıt bırakmalıdır. Geçersiz bir bildirimle aynı işlemdeki beğeninin geri alındığı ayrı oturumdan kontrol edilir. Bu deney SQL işlemlerini sınar. HTTP yanıt kodları ayrıca entegrasyon testlerinde değerlendirilir.

## Python test aracının kapsamı

CI, [altı hata senaryosunu](../database/tests/test_run.py) ve gerçek PostgreSQL çalışmasını aynı raporda birleştirir. Birim testleri sunucunun açılamamasını, hata sonrası temizliği, şema farkını ve beklenmedik örnek veri sonuçlarını denetler. Başarılı kurulumlar geçici PostgreSQL üzerinde çalışır. Bu ölçüm `run.py` ve `concurrency.py` satırlarını ve dallarını kapsar. SQL kuralları ayrıca bütünlük ve kısıt testleriyle doğrulanır.

Depo kökünde etkin bir Python sanal ortamıyla çalıştırın. Kapsam ölçümü yapmadan yalnızca SQL kontrollerini çalıştırmak için ek Python paketi gerekmez.

```bash
python -m pip install -r database/tests/requirements.txt
python -c "from pathlib import Path; Path('TestResults').mkdir(exist_ok=True)"
python -m coverage run -m unittest discover -s database/tests -v
python -m coverage run --append database/tests/run.py
python -m coverage report
python -m coverage xml
```

[Kapsam ayarları](../.coveragerc) dosya yollarını depo köküne göre kaydeder. GitHub Actions, `TestResults/python-coverage.xml` dosyasını `database-python-coverage` adıyla yedi gün saklar. [SonarQube taramasında](test.md#taramayı-tekrarlama) aynı commit'in raporunu kullanın.

## Tasarım kararları

[ADR-0001](adr/0001-postgresql-sema-yonetimi.md) şema yönetimi seçeneklerini, yükseltme sırasında veri korumasını ve kararın yeniden değerlendirileceği koşulları açıklar.

| Karar | Gerekçe ve maliyet |
|---|---|
| SQL dosyalarıyla şema yönetimi | Kısmi indeksler, RLS ve tetikleyiciler aynı kaynakta görülür. Mevcut kurulumlar için ayrı değişiklik betiği gerekir. İki yolu karşılaştıran test bu dosyaların ayrışmasını yakalar. |
| Kullanıcı adı ve e-posta için `citext` | Harf farkıyla ikinci hesap açılmasını benzersiz indeks engeller. Eşitlik sorgularında istemcinin doğru PostgreSQL tipini kullanması gerekir. |
| Soft delete | Yanıt zinciri korunur, silinen içeriğin NULL olması zorunludur. Liste sorguları silinen satırları dışarıda tutmalıdır. |
| Hesaplanan sayaçlar | Her yazmada ayrı sayaç güncellemek gerekmez. Okuma maliyeti veriyle büyüyebilir. Bu yüzden sorgu planları ayrıca ölçülür. |
| Tekil bildirim olayı | Takipte tweet kimliği boş kalır. Standart UNIQUE birden fazla boş değere izin verdiğinden bu kısıtta NULL değerleri eşit sayılır. |

## Tablolar

- **users**: `username` ve `email` büyük/küçük harf duyarsız ve benzersizdir (`citext`). Kullanıcı adı `^[A-Za-z0-9_]{3,15}$` kuralına uyar. `password_hash` yalnızca BCrypt hash kabul eder.
- **tweets**: Tweetler ve yanıtlar aynı tablodadır. `parent_id` doluysa kayıt yanıttır, yanıta da yanıt verilebilir. İçerik 1-280 karakterdir.
- **likes**: Birincil anahtar `(user_id, tweet_id)`, aynı tweet iki kez beğenilemez.
- **follows**: Birincil anahtar `(follower_id, following_id)`, kişi kendini takip edemez.
- **messages**: Özel mesajlar (`sender_id` → `recipient_id`). Ayrı sohbet tablosu yoktur, iki kişi arasındaki mesajların tamamı bir sohbettir. İçerik 1-1000 karakter, kişi kendine mesaj atamaz. `read_at` NULL ise okunmamıştır.
- **notifications**: `actor_id` kullanıcısının `recipient_id` kullanıcısına yaptığı hareket. `type` değerleri: `like` (`tweet_id` = beğenilen tweet), `reply` (`tweet_id` = yanıt tweeti), `follow` (`tweet_id` NULL). Kişi kendi hareketinden bildirim almaz, aynı hareket için ikinci bildirim oluşmaz. `read_at` NULL ise okunmamıştır.

## Bağlantı

Bağlantı için Supabase'in **Session pooler** adresi kullanılır (port 5432). Direct connection IPv6 gerektirir, transaction pooler ise Npgsql ile sorun çıkarır.

```bash
dotnet user-secrets --project Backend/Backend.csproj set "ConnectionStrings:Default" "Host=<host>;Port=5432;Database=postgres;Username=postgres.<proje-ref>;Password=<şifre>;SSL Mode=Require;Trust Server Certificate=true;Maximum Pool Size=3"
```

- Host ve şifre Ahmet Yasin'den birebir mesajla istenir. Bu bilgiler **repoya, PR'a, issue'ya ve yapay zekaya yapıştırılmaz.**
- `Maximum Pool Size=3` ayarı kaldırılmamalı. Ücretsiz planda toplam bağlantı sayısı sınırlıdır ve herkes aynı veritabanını kullanıyor.
- PostgreSQL bağlantısı için Supabase API anahtarı gerekmez. Avatar yükleme için backend ayrıca [Storage ayarlarını](backend.md) kullanır. Frontend veritabanına doğrudan bağlanmaz.

## Backend (EF Core) kuralları

```csharp
// Paketler: Npgsql.EntityFrameworkCore.PostgreSQL 8.x, EFCore.NamingConventions 8.x
options.UseNpgsql(connStr).UseSnakeCaseNamingConvention();   // CreatedAt <-> created_at

modelBuilder.Entity<User>(e =>
{
    e.Property(u => u.Username).HasColumnType("citext");   // ZORUNLU, aşağıdaki uyarıya bakın
    e.Property(u => u.Email).HasColumnType("citext");
});
modelBuilder.Entity<Tweet>().HasQueryFilter(t => t.DeletedAt == null);   // soft delete
modelBuilder.Entity<Like>().HasKey(l => new { l.UserId, l.TweetId });
modelBuilder.Entity<Follow>().HasKey(f => new { f.FollowerId, f.FollowingId });
```

- **Migration yok.** `dotnet ef migrations` / `database update` kullanılmaz. Şema değişikliği gerekiyorsa Ahmet Yasin'e iletilir ve `schema.sql` güncellenir.
- **citext uyarısı:** `HasColumnType("citext")` unutulursa parametre `text` olarak gider ve arama harfe duyarlı olur. Sonuç: `Ahmet@Example.com` ile kayıt olan kişi `ahmet@example.com` ile giriş yapamaz. Benzersizlik kuralı yine çalıştığı için bu hata kolay fark edilmez.
- **Soft delete:** Tweet silmek için `DeletedAt = DateTime.UtcNow` ve `Content = null` birlikte atanır. Biri eksik kalırsa veritabanı kaydı reddeder. Silinmiş tweete yanıt veya beğeni API'de engellenmelidir. Silinmiş tweete yazılmış eski yanıtlar listede kalır, arayüz bunlar için "yanıtlanan tweet silindi" gösterir.
- **Sayaçlar saklanmaz.** Beğeni, yanıt, takipçi ve takip sayıları `Count()` ile hesaplanır. Yanıt sayısına silinmiş yanıtlar dahil edilmez. Okunmamış mesaj ve bildirim sayıları da `read_at == null` ile sayılır.
- **Bildirimler:** Bildirimleri backend oluşturur. Veritabanındaki `trg_users_updated_at` tetikleyicisi yalnızca kullanıcı güncelleme zamanını tutar. Beğeni, yanıt ve takip kaydıyla aynı transaction içinde, `NotificationWriter` ile parametreli SQL (`insert ... on conflict do nothing`) olarak eklenir; kişi kendi tweetini beğenirse veya yanıtlarsa bildirim eklenmez. Aynı hareket tekrar edilirse (beğen-geri al-beğen) `notifications_unique_event` kısıtı ikinci kaydı reddeder; `on conflict do nothing` sayesinde bu durum hata üretmez ve kullanıcıya 409 dönmez. Beğeni veya takip geri alınınca bildirim silinmez.
- **Mesajlar:** Sohbet sorgusu `(SenderId == a && RecipientId == b) || (SenderId == b && RecipientId == a)` şeklinde yazılır, mesajlar da tweetler gibi `(created_at, id)` cursor'ı ile sayfalanır. Sohbet açılınca karşı tarafın gönderdiği okunmamış mesajların `ReadAt` alanı doldurulur.
- **Zaman:** Tüm tarihler `timestamptz` tipindedir. C# tarafında `DateTime.UtcNow` kullanılır.
- **Hatalar:** Veritabanı ihlallerini API kodlarına çevirin:

  | Postgres kodu | Anlamı | API kodu |
  |---------------|--------|----------|
  | `23505` | unique ihlali | `409` |
  | `23514` | check ihlali | `400` |
  | `23503` | olmayan kayda referans | `404` |

## Akış ve sayfalama

Akışlar 20'şerli sayfalanır. İstemci sunucudan aldığı `nextCursor` değerini sonraki istekte `?cursor=` ile gönderir. Sunucu tarihi ve kimliği çözer, devam sayfası olup olmadığını anlamak için bir fazla satır okur.

```sql
where deleted_at is null and parent_id is null
  and (created_at, id) < (@cursorCreatedAt, @cursorId)
order by created_at desc, id desc
limit 21
```

- **Takip akışı:** Benim tweetlerim ve takip ettiklerimin tweetleri (fan-out on read).
- **Yanıtlar** genel akışta, takip akışında ve profilin Gönderiler sekmesinde gösterilmez. Profil API'si eski istemciler için varsayılan olarak yanıtları da döndürür. Sekme `includeReplies=false` gönderir.
- **Sıralama:** `id` ikincil sıralama olarak zorunludur. Aynı anda atılmış iki tweet olursa sıra karışmasın diye.

## Test notları

- SQLite testleri PostgreSQL'e özgü `citext`, RLS ve `NULLS NOT DISTINCT` davranışını kapsamaz. Bunlar için yukarıdaki PostgreSQL kontrollerini kullanın.
- Ayrı bir demo ortamında elle doğrulama için örnek veride şu durumlar bulunur.
  - Boş profil: `yeni_uye`
  - Silinmiş tweete yanıtlar
  - `<script>` içeren tweet (XSS testi)
  - 272 karakterlik uzun tweet
  - `ayse_kaya`: 4 sohbet, 2'sinde okunmamış mesaj (rozet testi)
  - `<script>` içeren mesaj (`cem_ozturk` → `ayse_kaya`)
  - Mesajı olmayan kullanıcı: `yeni_uye`
- **Tek ortak veritabanı:** Elle test ederken başkalarının verisini silmeyin, kendi test kullanıcınızı açın.

## Yapay zeka ajanları için notlar

- Şemanın kaynağı `database/schema.sql` dosyasıdır. **EF migration üretme**, `Database.EnsureCreated()` veya `Migrate()` çağırma.
- Tablo ve sütun adları `snake_case`, C# tarafı `PascalCase` kullanır. Eşlemeyi `UseSnakeCaseNamingConvention()` yapar, `[Column]` / `ToTable` ile elle ad yazma.
- Kimlikler `uuid` (C#: `Guid`), varsayılan değerleri veritabanı üretir.
- `Username` / `Email` için `citext` eşlemesini kaldırma. `ToLower()` ile karşılaştırma yazma, `citext` bu işi zaten yapıyor.
- Tweet sorgularında `IgnoreQueryFilters()` yalnızca silinmiş tweetin yer tutucusu gerekiyorsa kullanılır.
- Sayaç sütunu (`like_count` vb.) ekleme önerme. Bu bir tasarım kararı (README → Veri Modeli).
- Bağlantı dizesi, şifre veya host'u koda, `appsettings.json`'a ya da örnek çıktılara yazma. Yalnızca `user-secrets` / ortam değişkeni kullanılır.
- RLS açıktır ve politika tanımlı değildir. Supabase REST/anon erişimi için politika **ekleme**.
