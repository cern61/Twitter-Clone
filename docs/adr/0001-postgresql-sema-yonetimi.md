# ADR-0001 — PostgreSQL şemasını sürümlü SQL dosyalarıyla yönetmek

- **Durum** · Uygulanıyor
- **Kayıt tarihi** · 22 Aralık 2026
- **Sorumlu** · Ahmet Yasin Geldi

Bu kayıt, ilk veri modeli (`4ddedf1`) ve mesajlar ile bildirimlerin eklenmesi (`cc08d7b`) sırasında kullanılan yaklaşımı belgeler.

## Bağlam

Yeni bir geliştirici boş bir veritabanı kurabilmeli. Ekip ise kayıtlı kullanıcıları, gönderileri ve ilişkileri koruyarak aynı sürüme geçebilmeli. PostgreSQL 15+ üzerinde `citext`, kısmi indeksler, satır düzeyi güvenlik (RLS) ve `UNIQUE NULLS NOT DISTINCT` kullanıyoruz. Örneğin takip bildirimlerinde `tweet_id` boş olduğundan standart bir benzersizlik kısıtı tekrarlanan olayları engellemez.

## Karar

[Şema dosyası](../../database/schema.sql) yeni kurulumun tamamını tanımlar. Mevcut ortamlar için her değişiklik aynı PR içinde [numaralı bir SQL dosyası](../../database/changes/) olarak da yayımlanır. Uygulanmış dosyalar korunur. Düzeltmeler yeni bir numara alır.

EF Core, [AppDbContext](../../Backend/Data/AppDbContext.cs) üzerinden mevcut tablolara eşlenir. Üretimde uygulama açılışı şemayı değiştirmez. [DBML](../../database/schema.dbml) diyagram içindir. Demo verileri kurulumdan ayrı tutulur.

## Alternatifler

| Yaklaşım | Avantaj | Bu proje için maliyet |
|---|---|---|
| EF Core migrations | Uygulanan sürümleri izler ve model değişikliklerinden betik üretir. | Mevcut SQL şemasına başlangıç sürümü tanımlamak ve RLS, izinler, tetikleyiciler gibi ayrıntıları ayrıca yönetmek gerekir. |
| Yalnızca Supabase panelinde elle düzenleme | Küçük denemeler hızlıdır. | Boş bir ortamı aynı kurallarla kurmak ve değişikliği PR üzerinden incelemek zorlaşır. |
| Güncel şema ve numaralı SQL değişiklikleri | Veritabanı kuralları doğrudan incelenebilir. Backend dağıtımı ile şema değişikliği ayrı planlanabilir. | Aynı karar iki dosyada tutulur. Uygulanan sürümlerin kaydı ve iki yolun uyumu ekip sorumluluğundadır. |

## Uygulama ve geri dönüş

1. Önce hedef ortamın sürümünü ve yedeğini doğrula. Boş ortamda yalnızca `schema.sql` çalıştır.
2. İlk sürümdeki dört tablo mevcutsa ve iki yeni tablo da yoksa [001](../../database/changes/001_mesajlar_bildirimler.sql) değişikliğini bir kez uygula. Kısmi kurulum görülürse işlemi durdur ve şema farkını incele.
3. `001` tek işlem içinde çalışır. Hata halinde işlem geri alınır. Başarılı uygulamadan sonra sorun çıkarsa yeni kayıtları koruyan ileri düzeltme planla. Tablo silerek geri dönme.
4. Sonucu [kurulum kaydına](../database.md#kurulum-sırası) işle. Paylaşılan ortama örnek veri yükleme.

## Doğrulama ve sonuçlar

Depo kökünde `python database/tests/run.py` çalıştırılır. [Test aracı](../../database/tests/run.py) ayrı ortamlarda güncel şemayı ve örnek veri içeren ilk sürüm üzerine `001` yükseltmesini kurar. Şema dökümlerini karşılaştırır. Ardından her iki ortamda kısıtları, bildirimlerin kaynak olaylarla tutarlılığını ve erişim izinlerini sınar.

İlk sürümden sonraki her yeni değişiklikte testin yükseltme zinciri de genişletilmelidir. Bu test, ortak Supabase ortamında hangi betiğin uygulandığını tespit etmez. Ortam sayısı arttığında veya elle sürüm takibi hataya yol açtığında otomatik bir değişiklik günlüğü ve migration aracı yeniden değerlendirilecektir.
