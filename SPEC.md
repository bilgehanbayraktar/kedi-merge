# Kedi Merge – Teknik Spesifikasyon ve Yol Haritası

Kişisel hediye olarak yapılan, Merge City tarzı 2D bir web oyunu. iPhone Safari'de
"Ana Ekrana Ekle" ile PWA olarak oynanacak. Mağazaya çıkmayacak.
Arayüz metinlerinin hepsi Türkçe.

Proje fazlar halinde geliştirilecek. İlk faz sprite'sız ve minimal animasyonlu bir MVP.
Sprite'lar, animasyonlar, ses ve yeni özellikler sonradan eklenecek. Bu yüzden mimari
**genişletilebilirlik** öncelikli kurulmalı: yeni bir özellik eklemek mevcut çekirdek
mantığı değiştirmeyi gerektirmemeli.

---

## 1. Teknoloji
- Vite + TypeScript (strict) + Phaser 3
- vite-plugin-pwa (manifest + service worker, offline çalışma)
- Vitest (çekirdek mantık testleri)
- ESLint + Prettier
- GitHub Pages'e deploy (GitHub Actions workflow, Vite `base` ayarı)

---

## 2. Mimari ilkeler

### 2.1 Katmanlar
- `src/core/`: Saf TypeScript oyun mantığı. Phaser'a, DOM'a ve tarayıcı API'lerine
  bağımlılık YOK. Board, birleştirme, üreticiler, enerji, siparişler, ekonomi,
  ilerleme. Zaman gerektiren her fonksiyon `now: number` parametresi alır.
  Rastgelelik enjekte edilebilir bir RNG üzerinden gelir (testte seed'li).
- `src/data/`: Tüm oyun içeriği ve denge değerleri JSON'da. Kodda sabit içerik yok.
- `src/scenes/`: Phaser sahneleri. Sadece core'u çağırır ve olayları dinler.
- `src/render/`: Görsel temsil (item, üretici, UI bileşenleri).
- `src/fx/`: Animasyon ve efekt katmanı.
- `src/audio/`: Ses katmanı (MVP'de boş implementasyon).
- `src/platform/`: Tarayıcıya özgü şeyler (localStorage, PWA, görünürlük olayları).
- `src/debug/`: Geliştirici paneli.

### 2.2 Olay tabanlı iletişim (en kritik genişleme noktası)
Core, durum değişikliklerini tipli **domain event**'leri olarak yayınlar. Render, fx,
audio ve kayıt katmanları bu olaylara abone olur. Core kimin dinlediğini bilmez.

Örnek olaylar:
`ItemMoved`, `ItemsSwapped`, `ItemsMerged`, `ItemSpawned`, `SpawnFailed`
(sebep: board_full / no_energy), `EnergyChanged`, `CoinsChanged`, `XpGained`,
`LevelUp`, `OrderCreated`, `OrderCompleted`, `ChainMaxReached`, `FinalUnlocked`.

Event isimleri ve payload tipleri tek bir `src/core/events.ts` dosyasında tanımlı
olsun. Yeni bir özellik (ör. ses) eklemek = yeni bir abone yazmak.

### 2.3 Sprite'lar sonradan eklenecek
- `src/assets/registry.ts`: Her görsel varlık için bir anahtar
  (`item:kedi:3`, `generator:kahve_makinesi`, `ui:coin`, `char:sevgilim`...).
- `ItemRenderer` önce registry'de yüklü bir texture arar. Varsa sprite çizer, yoksa
  **placeholder** çizer. İki yol da aynı boyut ve hizalamayı kullanır, sprite
  eklendiğinde yerleşim kaymaz.
- Dosya isimlendirme konvansiyonu (yükleyici bu konvansiyona göre otomatik tarasın):
  - `public/sprites/items/{zincirId}_{seviye}.png` (ör. `kedi_3.png`)
  - `public/sprites/generators/{uretciId}.png`
  - `public/sprites/ui/{isim}.png`
  - `public/sprites/characters/{karakterId}.png`
- Sprite özellikleri: 128x128 (item/üretici), 128x128 (karakter), şeffaf arka plan, pixel art.
  Phaser `pixelArt: true` ve `roundPixels: true` olsun, ölçeklemede bulanıklaşmasın.
- Bir manifest (`public/sprites/manifest.json`) hangi sprite'ların var olduğunu listelesin.
  Bu manifesti otomatik üreten bir script ekle (`npm run sprites:manifest`).
  Eksik dosya hata vermesin, sadece placeholder'a düşsün.
- İleride sprite atlas (tek PNG + JSON) desteği eklenebilecek şekilde yükleme
  tek bir `AssetLoader` içinde toplansın.

### 2.4 Animasyonlar sonradan eklenecek
- `src/fx/Animator.ts` arayüzü: `merge(...)`, `spawn(...)`, `deliver(...)`,
  `levelUp(...)`, `invalidDrop(...)` gibi metotlar, her biri `Promise<void>` döner.
- MVP'de `BasicAnimator`: kısa, basit tween'ler (pozisyon ve ölçek).
- İleride `JuicyAnimator` eklenecek (partikül, ekran sarsıntısı, squash/stretch).
  Hangi animator'ın kullanılacağı `config.json`'dan seçilebilsin.
- Oyun mantığı animasyonu beklemez. Core durumu anında günceller, animasyon sadece
  görseldir. Animasyon sırasında yeni girdi gelirse durum tutarlı kalmalı.
- `prefers-reduced-motion` açıksa animasyonlar kısaltılsın.

### 2.5 Ses sonradan eklenecek
- `src/audio/AudioService.ts` arayüzü + MVP'de `SilentAudio` (hiçbir şey yapmaz).
- İleride olaylara abone olan gerçek bir implementasyon gelecek.
- Ayarlar menüsünde ses ve müzik açma/kapama şimdiden olsun (durum kayda yazılsın).

### 2.6 İçerik veriye dayalı
- Yeni bir zincir eklemek = `chains.json`'a kayıt + (opsiyonel) sprite. Kod değişikliği yok.
- Yeni bir üretici, sipariş karakteri veya denge değeri de aynı şekilde.
- Uygulama açılışında JSON'lar bir şema doğrulamasından geçsin
  (ör. zod veya elle yazılmış validator). Hata varsa geliştirme modunda net bir mesaj.

### 2.7 Kayıt ve migrasyon
- localStorage, versiyonlu şema (`saveVersion`).
- `src/platform/save/migrations.ts`: v1→v2→... migrasyon fonksiyonları zinciri.
  Yeni özellik kayda alan eklediğinde migrasyon yazılır, eski kayıtlar bozulmaz.
- Her aksiyondan sonra debounce'lu (500 ms) otomatik kayıt, ayrıca sayfa gizlendiğinde
  (`visibilitychange`) anında kayıt.
- Bozuk kayıtta oyun çökmesin: yedeği (`save_backup`) dene, o da bozuksa sıfırdan başla.
- Ayarlarda: "Kaydı Dışa Aktar" (metin olarak kopyala), "Kaydı İçe Aktar", "Kaydı Sıfırla" (onaylı).

### 2.8 Özellik bayrakları
`config.json` içinde `features` alanı: `shop`, `finalScreen`, `city`, `dailyReward` vb.
Henüz bitmemiş özellikler kapalı halde koda girebilsin.

---

## 3. Ekran ve UI
- Dikey, 720x1280 temel çözünürlük, `Phaser.Scale.FIT`, ortalanmış.
  iPhone çentiği ve home bar için safe-area boşlukları.
- Üstte: coin, enerji (sayı + bir sonraki dolmaya geri sayım), seviye ve XP barı, ayarlar.
- Altında: 3 sipariş kartı.
- Ortada: 6 sütun x 7 satır tahta (`config.json` → `board`), kullanılabilir alanı dolduracak şekilde ölçeklenir.
- Altta: seçili item'ın adı ve seviyesi (bilgi çubuğu) + mağaza butonu.
- Pinch zoom, double-tap zoom, overscroll ve metin seçimi kapalı (CSS + meta).
- UI bileşenleri (buton, panel, popup, toast) tekrar kullanılabilir sınıflar olsun.
  Görünümleri sonradan sprite/9-slice ile değiştirilebilsin.

## 4. Placeholder görseller (Faz 1)
- Her zincirin kendi rengi var (`chains.json` içinde `color`).
- Item = yuvarlak köşeli renkli kare + ortada büyük seviye numarası + altta kısa Türkçe isim.
- Seviye arttıkça renk koyulaşsın ve kenarlık kalınlaşsın.
- Üreticiler daire şeklinde, üstünde üretici adının baş harfi ve belirgin bir işaret.
- UI ikonları (coin, enerji, XP) basit şekil + harf.

---

## 5. İçerik (başlangıç)
Zincirler (seviye 1 → max):
- kedi (kedinin adı Şanti): İplik Yumağı, Oyuncak Fare, Yavru Şanti, Şanti, Tombul Şanti, Şişko Şanti, Tanrı Şanti
- latte: Kahve Çekirdeği, Espresso, Sıcak Latte, Ice Latte, Venti Ice Latte, Latte Kovası, Latte Havuzu
- bira: Arpa Başağı, Bira Şişesi, Bira Bardağı, 6'lı Paket, Bira Fıçısı, Bira Fabrikası, Bira Gölü
- iqos: Tütün Yaprağı, Tütün Çubuğu, IQOS, Çift IQOS, Şarj İstasyonu, IQOS Dükkanı, IQOS İmparatorluğu
- yilbasi (M19, finale sayılmaz): Çam Dalı, Süs Topu, Mini Çam, Hediye Paketi, Hediye Yığını, Hediye Kızağı, Dev Yılbaşı Ağacı

Üreticiler: Kedi Yatağı → kedi, Kahve Makinesi → latte, Buzdolabı → bira, Priz → iqos.
Şömine → yilbasi (M19) başlangıçta yoktur, mağazadan alınır (`SPEC_FAZ5.md` §13).

Sipariş karakterleri: "İpek", "Bilgehan", "Domino" (`orders.json`'da). Ekrandaki siparişlerde aynı
karakter tekrar etmez (en az sipariş sayısı kadar karakter gerekir). Portreler
`public/sprites/characters/{id}.png` (128x128); yoksa baş harfli placeholder.

## 6. Mekanikler (Faz 1)
1. **Sürükle-bırak:**
   - Boş hücreye bırak → taşı.
   - Aynı zincir + aynı seviye → hedef hücrede seviye+1, iki item silinir. Max seviye birleşmez.
   - Farklı item → yer değiştir.
   - Tahta dışı → geri dön.
   - Dokunma ile seçme: tek dokunuş item'ı seçer ve bilgi çubuğunda gösterir.
2. **Üretici:** dokununca 1 enerji harcar, kendi zincirinden item üretir
   (olasılıklar `generators.json`'da, varsayılan %85 sv1, %15 sv2). Item en yakın boş hücreye
   gider. Tahta dolu veya enerji yoksa toast. Üreticiler taşınabilir, birleşmez.
   Veri modeli ileride üretici seviyelerine ve bekleme süresine (cooldown) izin versin.
3. **Enerji:** max 100, 2 dakikada 1 dolar (config). Timestamp ile hesaplanır, offline dolar.
4. **Siparişler:** aynı anda 3 sipariş, her biri 1–3 item ister. İstenen seviyeler oyuncu
   seviyesine göre artar (kurallar `orders.json`'da). Tahtada istenenlerin hepsi varsa
   "Teslim Et" aktif. Teslimde item'lar silinir, coin + XP verilir, yeni sipariş gelir.
   Tahtada bulunan istenen item'lar hafifçe vurgulansın.
5. **Seviye:** XP eşikleri config'den. Seviye atlayınca enerji dolar ve popup çıkar.
6. **Mağaza:** coin ile +50 enerji. İleride yeni ürünler JSON ile eklenebilsin.
7. **Gizli final:** 4 zincirin (kedi, latte, bira, iqos) max seviyesi en az bir kez üretilince final ekranı açılsın.
   Metin `config.json` → `finalMessage`. Daha sonra fotoğraf eklenebilsin
   (`finalImage` alanı, opsiyonel).
   - **Gerçek final mesajı ve fotoğrafı repoya girmez** (repo herkese açık): yalnızca GitHub
     secret'ında tutulur. Repodaki değer placeholder'dır. Deploy'da enjekte etme Milestone 10'da.

## 7. Başlangıç durumu
Tahtada 4 üretici + birkaç seviye 1 item. 100 enerji, 0 coin, seviye 1.
Basit bir ilk açılış ipucu: "Aynı iki şeyi üst üste sürükle!"

## 8. Debug paneli (sadece geliştirme modunda veya gizli bir hareketle açılır)
Enerji doldur, coin ekle, istenen item'ı spawn et, zamanı ileri sar (enerji testi),
siparişleri yenile, kaydı sıfırla, final ekranını tetikle.

## 9. PWA
- Manifest: name "Kedi Merge", display standalone, portrait, pastel tema rengi.
- Placeholder ikonlar (192, 512, apple-touch-icon 180) script ile üretilsin.
  Sonradan gerçek ikonla değiştirilebilsin.
- `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` meta etiketleri.
- Offline çalışsın. Yeni sürüm yayınlandığında oyunu kesmeden bir sonraki açılışta güncellensin.

## 10. Testler
`src/core` için Vitest: birleştirme, max seviye, swap, üretim (dolu tahta, enerji yok,
olasılıklar seed'li RNG ile), enerji dolumu (offline süre dahil), sipariş üretimi ve
teslim, seviye atlama, final koşulu, kayıt/yükleme, bozuk kayıt, migrasyon, JSON
şema doğrulama. Core için hedef: kritik kuralların hepsi testli.

---

## 11. Yol haritası

### Faz 1 – MVP (şimdi yapılacak)
Bölüm 2–10'un tamamı. Placeholder görseller, `BasicAnimator`, `SilentAudio`.
Milestone'lar:
1. İskelet: Vite + Phaser + TS, lint, test altyapısı, klasör yapısı, boş sahneler
2. Core + domain event'leri + testler
3. JSON içerik + şema doğrulama
4. Tahta, placeholder render, sürükle-bırak, birleştirme
5. Üreticiler ve enerji
6. Siparişler, seviye, mağaza, final ekranı
7. Kayıt, migrasyon altyapısı, ayarlar menüsü
8. Debug paneli
9. BasicAnimator
10. PWA ve GitHub Pages deploy

### Faz 2 – Sprite'lar (sonra)
Sprite'lar konvansiyona göre `public/sprites/` klasörüne eklenecek, manifest script'i
çalıştırılacak. Kod değişikliği gerekmemeli. Gerekirse sadece registry/loader ayarı.

### Faz 3 – Animasyon ve his (sonra)
Temel kısım Milestone 9'a taşındı (BasicAnimator'ın hafif sürümü yerine); kalan cila Faz 3'te.
`prefers-reduced-motion` desteği korunur.
- Sürükleme ve birleştirme şu an "boş" hissettiriyor; animasyonlar hızlı ve zayıf.
- Birleştirme tween'leri yavaşlatılır (~200-300 ms, ease-out); süreler `config.json` → `animator.durations` altında, kodda sabit değil.
- Birleştirme: iki item hedef hücreye kayıp birleşir, yeni item squash/stretch ile pop-in yapar, küçük partikül patlaması ve çok hafif ekran sarsıntısı.
- Sürükleme: item parmağın biraz üstünde, hafif büyük ve gölgeli; birleşebilecek hedefler parlar/nefes alır; geçersiz bırakmada kısa sallanma ve geri dönüş.
- Üreticiler: boştayken yavaş nefes, enerji yokken sönük, dokununca basılma hissi, üzerinde küçük `ui:energy` rozeti.

`JuicyAnimator`: partiküller, squash/stretch, ekran sarsıntısı, coin uçuşu, seviye
atlama kutlaması, boştaki item'larda hafif "nefes alma" animasyonu.

### Faz 4 – Ses (sonra)
Olaylara abone olan `AudioService`: birleştirme, üretim, teslim ve seviye sesleri +
arka plan müziği.

### Faz 5 – Şehir / dekorasyon (sonra, `features.city`)
Coin ile açılan ve dekore edilen ayrı bir sahne (ör. ev ve odalar). Kendi verisi
(`city.json`) ve kayıt alanı (migrasyonla eklenir).

### Faz 6 – Ek içerik ve cila (sonra)
Yeni zincirler, üretici seviyeleri, günlük ödül, kilitli tahta hücreleri, mini görevler,
final ekranına fotoğraf.

---

## 12. Çalışma şekli
- İlk iş olarak projenin kök dizinine bir `CLAUDE.md` oluştur: mimari özeti, klasör
  yapısı, konvansiyonlar (event'ler, registry, JSON şemaları, migrasyonlar), komutlar.
  Her fazda güncel tut.
- Önce Faz 1 için ayrıntılı bir plan çıkar ve onayımı bekle.
- Milestone milestone ilerle. Her milestone sonunda:
  `npm run lint`, `npm test` ve `npm run build` geçmeli, bir git commit at, neyi neden
  öyle yaptığını kısaca açıkla.
- Faz 1'de Faz 2–6'yı implemente etme, sadece genişleme noktalarını (arayüzler, bayraklar,
  konvansiyonlar) hazırla.
