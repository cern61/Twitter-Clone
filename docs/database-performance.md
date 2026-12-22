# PostgreSQL sorgu planları ve indeks kararı

22 Aralık 2026 tarihinde Windows üzerinde PostgreSQL 18.0 ile ölçüldü. [Ölçüm betiği](../database/tests/plans.sql) uygulamadaki filtre ve sıralamaları küçük SQL sorgularına indirger. Süreler tek bir yerel çalışmaya aittir. HTTP, ağ, EF Core ve Supabase gecikmelerini içermez.

## Tekrar çalıştırma

Depo kökünde `python database/tests/run.py` komutunu çalıştırın. [Gereksinimler ve kurulum](database.md#otomatik-kontroller) sayfasında açıklanır. Tam planlar terminale yazılır. Betik örnek veriye 10.000 kullanıcı, 50.000 gönderi, 20.000 mesaj ve 10.000 bildirim ekler. İstatistikleri `ANALYZE` ile yeniler ve `EXPLAIN (ANALYZE, BUFFERS)` çalıştırır. Sonunda deneme indekslerini ve ek kayıtları geri alır.

## Gözlemler

| Sorgu | Planın kullandığı indeks | Süre |
|---|---|---:|
| En yeni 21 ana gönderi | `ix_tweets_live_created` | 0,566 ms |
| Profilin ana gönderileri | `ix_tweets_user_created` | 0,635 ms |
| İki yönlü sohbet | `ix_messages_pair_created` iki kez, sonuçlar BitmapOr ile birleşti | 0,175 ms |
| Okunmamış bildirim sayısı | `ix_notifications_recipient_unread` | 0,678 ms |
| Kullanıcı adı veya görünen adda `%9999%` | `users_username_key` ile sıralı tarama | 7,691 ms |
| Aynı arama, iki geçici trigram indeksiyle | `trial_username` ve `trial_display` | 0,615 ms |

Akışlar bir sonraki sayfanın varlığını görmek için 21 satır ister ve en fazla 20 satır döndürür. Profil ekranının gönderi sayacı ana gönderileri sayar. Bu yüzden profil sekmesinin sorgusunda `parent_id IS NULL` koşulu artık sayfalama öncesinde uygulanır. Kullanıcı son 21 hareketinde yalnızca yanıt yazmış olsa bile ana gönderisi ilk sayfada gelir. Bu durum [TweetFlowTests](../Backend.Tests/Endpoints/TweetFlowTests.cs) içinde doğrulanır.

## Tekrarlı ölçüm ve derin sayfalama

[Karşılaştırma betiği](../database/tests/benchmark.sql) iki ayrı işlemde 2.000 ve 20.000 kullanıcı ile sırasıyla 10.000 ve 100.000 gönderi ekler. Her senaryoda ilk iki çalışma ısınma içindir. Sonraki 25 örnekten medyan ve 95. yüzdelik hesaplanır. Süreler 22 Aralık 2026 tarihli yerel PostgreSQL 18 çalışmasından alınmıştır. Tablodaki her hücre medyan / P95 değerlerini milisaniye cinsinden verir.

| Sorgu | 2.000 ek kullanıcı | 20.000 ek kullanıcı |
|---|---:|---:|
| OFFSET 8.000 veya 80.000 | 29,346 / 35,768 | 462,064 / 617,687 |
| Aynı sayfa, bilinen cursor | 0,077 / 0,234 | 0,091 / 0,213 |
| Seyrek terim, temel indeksler | 1,332 / 2,019 | 7,250 / 10,077 |
| Seyrek terim, GIN eklenince | 1,530 / 2,267 | 8,275 / 11,257 |
| Yaygın terim, temel indeksler | 1,814 / 2,213 | 0,238 / 0,385 |
| Yaygın terim, GIN eklenince | 1,720 / 2,258 | 0,444 / 0,510 |
| 25 kullanıcıyı güncelleme | 2,892 / 4,015 | 2,204 / 3,187 |
| Aynı güncelleme, GIN eklenince | 6,091 / 7,066 | 4,738 / 5,919 |

Cursor deneyinde önceki sayfanın son anahtarı ölçüm dışında bulunur. Her tekrarda iki sorgunun aynı 20 kimliği aynı sırada getirmesi zorunludur. Bu sonuç, sayfalar arasında ilerleyen istemci için geçerlidir. Rastgele bir sayfaya doğrudan atlama maliyetini ölçmez. Deney PostgreSQL satır karşılaştırmasını kullanır ve tüm API sorgusunun süresini temsil etmez.

Arama deneyi %1999% ve %demo% desenlerini aynı oturumda sırayla çalıştırır. İndeksin bulunması, planlayıcının onu seçeceğini garanti etmez. Önbellek, güncellemeler, tetikleyiciler ve plan seçimi süreleri etkiler. Tek sorguluk ilk deneye göre bu seride okuma kazancı tutarlı çıkmadı ve yazma maliyeti arttı. CI süreleri kaydeder, makineye bağlı süreler için başarı eşiği koymaz.

## Arama için karar

10.015 kullanıcı arasında tek sonuç veren aramada `lower(username)` ve `lower(display_name)` üzerindeki iki GIN indeksinin toplam boyutu 744 kB oldu. İkinci plan daha hızlıydı. Önbellek ve veri dağılımı ölçümü etkileyebilir. Bir ve iki karakterli aramalarda yeterli trigram oluşmayabilir. İki indeks her kullanıcı ekleme ve ilgili alan güncellemesinde ek yazma maliyeti getirir.

Demo veri seti 15 kullanıcı içeriyor. Bu ölçüme dayanarak ortak şemaya yeni bir eklenti veya indeks eklemedik. Gerçek kullanıcı sayısı büyüdüğünde sık ve seyrek terimleri, kısa sorguları ve yazma sürelerini aynı ortamda tekrarlı ölçerek karar yeniden değerlendirilebilir. CI süre eşiği uygulamaz, planlar inceleme için günlüğe yazılır.
