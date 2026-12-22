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

## Arama için karar

10.015 kullanıcı arasında tek sonuç veren aramada `lower(username)` ve `lower(display_name)` üzerindeki iki GIN indeksinin toplam boyutu 744 kB oldu. İkinci plan daha hızlıydı. Önbellek ve veri dağılımı ölçümü etkileyebilir. Bir ve iki karakterli aramalarda yeterli trigram oluşmayabilir. İki indeks her kullanıcı ekleme ve ilgili alan güncellemesinde ek yazma maliyeti getirir.

Demo veri seti 15 kullanıcı içeriyor. Bu ölçüme dayanarak ortak şemaya yeni bir eklenti veya indeks eklemedik. Gerçek kullanıcı sayısı büyüdüğünde sık ve seyrek terimleri, kısa sorguları ve yazma sürelerini aynı ortamda tekrarlı ölçerek karar yeniden değerlendirilebilir. CI süre eşiği uygulamaz, planlar inceleme için günlüğe yazılır.
