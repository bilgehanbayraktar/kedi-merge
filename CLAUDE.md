# Kedi Merge

Merge City tarzı 2D web oyunu. iPhone Safari'de PWA olarak oynanır, kişisel hediye. Tüm UI metinleri Türkçe.
Durum: **Faz 1 (MVP) ve Faz 5 (harita, görevler, mağaza v2: M11–M18) bitti, canlıda.** M19 (Yılbaşı zinciri + Şömine) ve M20 (sezon teması, kar, karakterlerin yılbaşı sürümü) tamam. Faz 3, 4 ve 6'nın geri kalanı implemente edilmez.

Teknik spesifikasyon ve yol haritası: `SPEC.md` (MVP) ve `SPEC_FAZ5.md` (şu anki faz; çelişirse Faz 5 geçerli). Gerçek final mesajı ve fotoğrafı repoya yazılmaz, yalnızca GitHub secret'ında durur.

## Teknoloji

Vite + TypeScript (strict) + Phaser 3, vite-plugin-pwa, Vitest, ESLint + Prettier, GitHub Pages (Actions, Vite `base`).

## Mimari özeti

Katmanlar tek yönlüdür: `core` hiçbir şeye bağımlı değil; diğerleri core'u çağırır ve olaylarını dinler.

| Klasör          | Rol                                                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/`     | Saf TS oyun mantığı (board, merge, generator, energy, orders, economy, progression). Phaser/DOM/tarayıcı API YOK. Zaman → `now: number` parametresi. Rastgelelik → enjekte edilen RNG (testte seed'li). |
| `src/data/`     | Tüm içerik ve denge JSON'da (`chains`, `generators`, `orders`, `config`, ...). Kodda sabit içerik yok.                                                                                                  |
| `src/scenes/`   | Phaser sahneleri; sadece core'u çağırır, olayları dinler.                                                                                                                                               |
| `src/render/`   | Item, üretici, UI bileşenleri (Button, Panel, Popup, Toast).                                                                                                                                            |
| `src/fx/`       | `Animator` arayüzü; `BasicAnimator` (MVP), `JuicyAnimator` (Faz 3).                                                                                                                                     |
| `src/audio/`    | `AudioService` arayüzü; `SilentAudio` (MVP).                                                                                                                                                            |
| `src/assets/`   | `registry.ts` + `AssetLoader`.                                                                                                                                                                          |
| `src/platform/` | localStorage, kayıt/migrasyon, PWA, görünürlük olayları.                                                                                                                                                |
| `src/debug/`    | Geliştirici paneli.                                                                                                                                                                                     |

## Konvansiyonlar

- **Event'ler:** Core durum değişikliklerini tipli domain event olarak yayınlar. Tüm isim ve payload tipleri yalnızca `src/core/events.ts` içinde. Yeni özellik = yeni abone; core değişmez.
- **Core animasyonu beklemez.** Durum anında güncellenir, animasyon sadece görseldir.
- **Asset registry:** anahtarlar `item:kedi:3`, `generator:kahve_makinesi`, `ui:coin`, `char:sevgilim`. Görsel `assets.texture(anahtar)` ile istenir: sezon teması → varsayılan → `null` (placeholder); hepsi aynı boyut/hizayı kullanır.
- **Sprite dosyaları:** `public/sprites/items/{zincirId}_{seviye}.png`, `generators/{id}.png`, `ui/{isim}.png`, `characters/{id}.png`. 128x128 (karakter dahil), şeffaf, pixel art. `npm run sprites:manifest` manifesti üretir. Eksik dosya hata vermez.
- **JSON şemaları:** açılışta doğrulanır (zod); dev modda net hata mesajı.
- **Kayıt:** localStorage, `saveVersion`. Yeni kayıt alanı = `src/platform/save/migrations.ts`'e migrasyon. 500 ms debounce + `visibilitychange`'de anında kayıt. Bozuk kayıtta `save_backup`, o da bozuksa sıfırdan.
- **Feature flag'ler:** `config.json` → `features` (`shop`, `finalScreen`, `city`, `dailyReward`...).
- Phaser: `pixelArt: true`, `roundPixels: true`, 720×(1280–1560), `Scale.FIT`.
- `prefers-reduced-motion` açıksa animasyonlar kısalır.
- **Büyük harf:** yalnızca `upper()` (`src/render/format.ts`, `toLocaleUpperCase('tr-TR')`); `toUpperCase` ESLint ile yasak (ŞANTİ, İPEK).

## Faz 5 çalışma şekli

- Milestone'lar: M11 UI altyapısı → M12 yıldız ekonomisi + kayıt → M13 `map.json` + core `MapProgress` → M14 harita/lokasyon ekranları → M15 kilitli hücreler → M16 mağaza v2 → M17 sprite entegrasyonu → M18 cila + deploy.
- Her milestone: `lint`, `test`, `build`, commit, push, kısa özet.
- **M13 ve M16 sonunda dur:** ekonomi tablolarını (yıldız/maliyet, fiyat) özetle, onay bekle. Ekonomi ya da tasarım kararı gerektiğinde sor.
- `main`'e her push canlıya gider: yarım özellik feature flag'le kapalı girer (`features.map`, `shopV2`, `lockedCells`, `dailyReward`).
- Sprite'lar henüz yok: her yeni görselin registry anahtarı olur, dosya yoksa placeholder çizilir.
- Final koşulu (4 zincirin max seviyesi; `yilbasi` sayılmaz) ve mevcut enerji paketi fiyatı değişmez.

## Komutlar

```
npm run dev              # geliştirme sunucusu
npm run build            # tsc + vite build
npm run lint             # eslint
npm test                 # vitest
npm run sprites:manifest # public/sprites/manifest.json üret
npm run icons            # placeholder PWA ikonları
tools/.venv/bin/python tools/slice_sheet.py tools/sheets/{zincir}.jpeg --chain {zincir}   # sheet → item sprite (venv: tools/requirements.txt)
tools/.venv/bin/python tools/slice_sheet.py tools/sheets/{ad}.jpeg --names a,b --out-dir public/sprites/{klasör}   # seviyesiz (üretici: --fill 1.0; ui: --size 64)
tools/.venv/bin/python tools/slice_sheet.py tools/sheets/yilbasi.jpeg --chain yilbasi --dilate 0.02 --colors 96 --foliage 1   # ince yeşil iğneler grileşirse --foliage
tools/.venv/bin/python tools/slice_sheet.py tools/sheets/somine.jpeg --names somine --out-dir public/sprites/generators --fill 1.0 --colors 64
tools/.venv/bin/python tools/slice_sheet.py tools/sheets/karakter_yilbasi.jpeg --names ipek,bilgehan,domino --out-dir public/sprites/themes/yilbasi/characters --fill 1.0 --colors 64 --dilate 0.02 --solo   # --solo: çevredeki kopuk kar tanelerini atar
```

Her milestone sonunda `lint`, `test`, `build` geçmeli ve git commit atılmalı.

## Deploy

`main`'e push → `.github/workflows/deploy.yml` (lint, test, build, GitHub Pages). Canlı: https://bilgehanbayraktar.github.io/kedi-merge/
Statik dosyalar her zaman `import.meta.env.BASE_URL` üzerinden yüklenir.

- PWA: `vite.config.ts` (manifest, precache). `registerType: 'prompt'` ve hiç sormadan: yeni sürüm bir sonraki açılışta devreye girer. İkonlar `npm run icons` ile `kedi_7` sprite'ından `public/icons/` altına üretilir (commit'li).
- Final mesajı: `VITE_FINAL_MESSAGE` (workflow `FINAL_MESSAGE` secret'ından alır), yoksa `config.json`'daki genel placeholder. Secret repoyu korur, ama mesaj yayınlanan JS'te okunabilir. Secret değişince workflow yeniden çalıştırılmalı.

## Render ve sahneler (Milestone 4)

- `main.ts` `AppContext`'i (`src/scenes/context.ts`: game, bus, config, animator, ui, selection, assets) kurar; sahneler `getContext(this)` ile okur.
- `GameScene` tahtayı çizer, sürükle/dokun girdisini core çağrısına çevirir, görselleri yalnızca domain event'leriyle günceller. `UIScene` sipariş kartları ve bilgi çubuğu + "Sat".
- `GameScene`'de `setGlobalTopOnly(false)` gerekli: yoksa HUD butonunun üstünde bırakılan sürükleme tahtaya ulaşmaz.
- Item (128px), üretici (128px, `--fill 1.0`) ve UI ikonu (coin, energy 64px; xp ve sonrakiler 96px) sprite'ları hazır; karakter portreleri (128px: ipek, bilgehan, domino; `--fill 1.0 --colors 48`) hazır. Ekrandaki siparişlerde karakter tekrar etmez; eski kayıttaki karakterleri `fitCharacters` dönüştürür.

## Harita (M13)

- `src/data/map.json`: `locations` (unlockLevel, node, reward) ve `tasks` (costStars, costCoins, decorId, slot). `src/core/map.ts` `MapProgress` salt okur; değişiklik `game.completeTask(id, now)` ile. Lokasyon seviye atlayınca açılır; yeni/yüklenen oyunda sessizce eşitlenir.
- `src/data/mapEconomy.test.ts` gerçek core'da sipariş oynatıp lokasyon başına sipariş/coin/enerji tahminini raporlar ve hedefi korur: Ev 14, Kafe 20, Bar 20, Balkon 21 sipariş (±%15), coin hiç bekletmez. Maliyet, yıldız veya coin değerini değiştirirken bunu geçir (rapor için `npx vitest run --reporter=verbose src/data/mapEconomy.test.ts`).

## Harita ekranları (M14)

- `MapScene` iki görünüm çizer (harita / lokasyon), `src/render/map/`. Harita 720×1280 `bg:harita` üzerinde dikey kayar, alttan (Ev) açılır. Düğüm konumu = kaidenin alt-orta noktası (`map.json` `node`); slotlar lokasyon arka planı koordinatında.
- Kutlama popup'ları `ShellScene` kuyruğundan sırayla açılır.
- Sprite klasörleri: `map/` (192), `decor/` (160), `backgrounds/` (harita 720×1280, odalar 720×960, lineer filtre), `ui/` yeni ikonlar 96. Tüm lokasyon dekorları ve arka planları hazır.
- Komutlar: `slice_sheet.py ... --dilate 0.02` (yeni sheet'lerde nesneler birbirine yakın). `ev_lamba` pembe hüzme yüzünden `--tolerance 180` çalıştırmasından alındı (diğer dekorlar varsayılan 110). `tools/make_ui_art.py` harita arka planını üretir. `ui:xp` `ikon.jpeg`'den gelen pembe yıldızdır.

## Lokasyon sahneleri

- Arka planlar `backgrounds/{lokasyon}.png` 720×960 (kaynak `tools/backgrounds/`), HUD ile tab bar arasında ortalanır (`roomTop`); boşluk üst/alt piksel satırı uzatılarak dolar. Frame eklenen dokuda resmi `'__BASE'` ile iste.
- `map.json` `slot`: `x/y` sprite'ın **alt-orta** noktası (arka plan koordinatı), `scale`, `flipX`, `layer` (`ground` halı → `wall` asılı → `floor` y sırasıyla). Gölge yalnızca satın alınmış `floor` dekorlarda.
- `tools/.venv/bin/python tools/room_overlay.py` → `tools/out/rooms.png`: tüm dekorlar yerinde, slot ayarlamak için (çizim matematiği `locationView.ts` ile aynı).

## Kilitli hücreler (M15)

- `config.json` → `board.lockedCells` (`cell:[c,r]`, `unlockLevel`, `coinCost`); `features.lockedCells` kapalıysa `validateContent` listeyi boşaltır (değerler onaylı, açık).
- Kilit `Cell` türü değil: `game.lockAt(i)` (config eksi `unlockedCells`). Core kilitli hücreye taşımaz/spawn etmez; `unlockCell("c_r")`. Eski kayıtta dolu olan hücre açık sayılır (item kaybolmaz).

## Mağaza v2 (M16)

- `shop.json`: `{id, name, tab, type, price, payload, requiresLevel}`; tipler `energy | itemPack | generator | cellUnlock | dailyGift`. `validateContent` kapalı özelliğin ürününü listeden çıkarır (`shopV2`, `lockedCells`, `dailyReward`). Fiyatlar onaylı, üçü de açık. Hiçbir enerji paketi temel paketten (2 coin/enerji) ucuz olmaz.
- Core: `buyShopItem(id, now, choice?)`, `shopStatus`, `shopPrice` (hücre fiyatı `lockedCells`'ten), `giftWaitMs`, `nextLock`. Yeni event: `GeneratorPlaced`.
- Rozet noktaları: `src/render/shopNews.ts` (hediye hazır; alınmamış tek seferlik ürün henüz görülmedi ya da coin'i yetiyor). Görülen ürünler `settings.seenProducts`'ta.

## Yılbaşı zinciri ve Şömine (M19)

- `generator` tipi ürün = oyunun başında olmayan, **tek seferlik** üretici (`payload.generatorId`; şu an yalnızca `somine`, 250 coin, Sv 3). Ek Üretici kalktı; eski kayıttaki ikinci üretici tahtada kalır.
- Sahiplik `state.ownedGenerators` (kayıt sürüm 4; tahtadaki üreticiler yüklenirken kendiliğinden eklenir). `game.grantGenerator(id)` tekrar çağrılabilir, üreticiyi okuma sırasındaki son boş açık hücreye koyar; yer yoksa `board_full`, coin düşmez.
- Siparişler ve Eşya Paketi yalnızca `game.availableChains()` (sahip olunan üreticilerin zincirleri) kullanır. Zincir ağırlığı: `orders.json` → `chainWeights` (yazılmayan 1).
- `chains.json`: `countsForFinal: false` zincir finale sayılmaz; `maxMessage` varsa zincirin son seviyesi ilk kez üretilince kutlama popup'ı açılır (`ShellScene.celebrateChain`).

## Animasyon ve debug (M18)

- `starFly`, `unlock`, `decorPop`, `popup` süreleri `config.animator.durations`'ta. Kilit kırılması, lokasyon popup'ı kapanınca haritada oynar (`ctx.freshUnlocks`).
- Debug paneli: yıldız ekle, seviye ayarla (yalnızca yukarı), tüm lokasyonları aç, Şömine'yi ver, sezon modu, kar yoğunluğu.

## Konum ayarlama (M17)

- Dev modda harita sekmesinde 📍 araç çubuğu (`src/debug/positions.ts`): düğüm ve slotları sürükle, "JSON kopyala" ile `map.json`'a aktar. `bg:` ve `ui:` dokuları lineer filtreli, diğerleri nearest.

## Tema (M16b)

- Tüm renkler `src/render/palette.ts` (açık + koyu); kod `COLORS`, `shade()` (placeholder) ve `dimBackground()` kullanır, sabit renk yazılmaz. Sprite'lar boyanmaz; koyu temada arka planlara `config.theme.darkDim` (0.35) katmanı gelir.
- Tercih `kedi-merge:theme` anahtarında (kayıttan bağımsız): `auto | light | dark`, `src/platform/theme.ts`. `index.html` aynı anahtarı oyundan önce okur.
- Tema değişince sahneler durdurulup yeniden başlatılır. Bu yüzden sahneler `AppScene`'den türer: dış abonelikler `this.listen` / `this.own` / `this.onScene` ile yapılır, alanlar `create` içinde sıfırlanır.

## Sezon teması (M20)

- `config.json` → `season`: `id`, `mode` (varsayılan tercih), `start`/`end` (`MM-DD`, iki uç dahil, yıl geçişi olur), `snow`. Açık/koyu temadan bağımsız ve onunla birleşir. Tercih `kedi-merge:season` anahtarında (`auto | on | off`), `src/platform/season.ts`; öne gelince tarih yeniden bakılır.
- `index.html` tarih aralığını ve `bg` renklerini tekrar eder (pembe parlama olmasın diye); `palette.test.ts` eşleşmeyi korur. Tarih, id veya `bg` değişirse orayı da güncelle.
- Renkler `palette.ts` → `SEASONS[id][light|dark]` (`SeasonLook`: tam palet + kar, buz, ışık, kıvılcım, sis renkleri). Kod `seasonLook()` ile okur, sezon dışında `null`. Sezon paletinde tüm yazılar ≥ 4.5:1 (testli).
- Tema görselleri `public/sprites/themes/{id}/` altında varsayılanla aynı alt yollarda; manifest scripti tarar. Şu an yalnızca `characters/`.
- `src/render/winterBoard.ts`: kar birikintisi, buz hücre ve ışık zinciri; bir kez canvas dokusuna çizilir (her karede Graphics çizmekten ucuz).
- `src/fx/SnowOverlay.ts`: Shell sahnesinde, derinlik 900 (popup 1000). Uzunluklar oyun pikseli (telefonda yaklaşık yarısı). `FrameWatch` iki ardışık 2 sn'lik pencerede `minFps` altını görürse taneyi ×0.6 azaltır (`minCount`'a kadar). `prefers-reduced-motion` açıksa kar yok, ışıklar sabit.

## Sekmeler ve kabuk (M11)

- Sahne sırası (sonraki üstte): `Boot`, `Game`, `UI`, `Shop`, (`Map`), `Shell`. `ShellScene` her sekmede açık: HUD, tab bar, toast, **tüm popup'lar**, enerji `tick`'i. Sekme geçişi sahneleri sleep/wake eder (`src/render/nav.ts`; kapalı özelliğin sekmesi yoktur).
- Popup'lar her zaman Shell sahnesinde açılır; alttaki buton sahneleri `UiState.onChange` ile girişi kapatır (`setGlobalTopOnly(false)` yüzünden gerekli). Kısa mesaj: `ctx.toast()`.
- Tuval genişliği 720, yüksekliği açılışta cihaza göre 1280–1560 (`gameHeightFor`, `LAYOUT`). Ana ekrandaki iPhone'da 6×7 hücre 116 px kalır; 1280'de 105 px.

## Kayıt (Milestone 7)

- `src/platform/save/`: `codec` (zod + içerikle uyum kontrolü), `migrations`, `store` (`kedi-merge:save`, `save_backup`; okunamayan kayıt `save_unreadable` altında saklanır), `session` (500 ms debounce, dışa/içe aktarma, sıfırlama). Yeni domain event eklenince `session.ts`'teki `EVENTS` listesine de eklenir (derleme zorlar).
- Sürüm 3 (Faz 5): `stars`, `completedTasks`, `unlockedLocations`, `unlockedCells` ("col_row"), `shopState`, siparişte `rewardStars`.
- Sürüm 4 (M19): `ownedGenerators`. Açık siparişlerin yıldızı yüklenirken güncel kurala yükseltilir, hiç düşürülmez (`fitStars`).
- `GameState` veya `Settings` değişirse: `SAVE_VERSION`'ı artır, `migrations.ts`'e adım ve test ekle.

## Yükleme ekranı ve uyarılar

- Yükleme ekranı `index.html`'de düz HTML (`#splash`, İpek portresi, sahte dolan bar); `BootScene` yükleme bitince `hideSplash()` çağırır (en az 2,2 sn görünür).
- Kapalı düğmeye dokununca neden kapalı olduğu toast ile söylenir (`Button` → `onDisabled`). Yeni kapalı düğmeye de ekle.

## Güvenlik

- Final mesajı ekranı kapalı (`features.finalScreen: false`); açmak için `true`. Final koşulu core'da çalışmaya devam eder.
- `noindex` meta + `public/robots.txt`. Tüm depolama anahtarları `kedi-merge:` önekli (testle korunur).
- CSP yalnızca üretim derlemesine eklenir (`vite.config.ts`): dış kaynak, inline script (tema betiği hash ile hariç) ve `eval` yasak; yeni bir dış kaynak eklenirse politikayı güncelle. zod `jitless`.
- Debug paneli ve konum aracı yalnızca dev modda; üretim paketine girmez.
- Action'lar commit SHA'sına sabit; Dependabot güncelleme PR'ı açar.
- İçe aktarılan kayıt: boyut sınırı, zod doğrulaması, yeniden kodlanıp yazılır. `innerHTML`/`eval` ESLint ile yasak.
- `.gitignore`: `.env*`, anahtarlar ve `jpg/jpeg/heic` (yalnızca `tools/sheets`, `tools/backgrounds` izinli). Workflow izinleri iş bazında.

## Tahta boyutu

- `config.json` → `board` (varsayılan 6×7; 5×6 de denenebilir). Hücre boyutu `computeBoard` ile hesaplanır (yüksek tuvalde 6×7: 116 oyun px). Çizim 96px tasarım boyutunda yapılıp hücreye ölçeklenir.
- `start` içinde negatif `row`/`col` sondan sayar (-1 = son satır); `validateContent` mutlak konuma çevirir.
- Kayıt sürüm 2 tahta boyutunu da tutar; boyut değişirse `fitBoard` taşır, sığmayan en düşük seviyeli item'lar satılır.

## Animasyon (Milestone 9)

- `BasicAnimator` (`src/fx/`): kayarak birleşme + squash/stretch pop-in, partikül, hafif sarsıntı, sürüklerken kaldırma/gölge, hedef parlaması, geçersiz bırakmada sallanma, üretici nefesi/basılması. Süreler `config.json` → `animator.durations`; `prefers-reduced-motion` süreleri kısaltır, döngü/partikül/sarsıntıyı kapatır.
- Animatörü `GameScene` kurar. Tek seferlik tween'ler container'da, sonsuz döngüler `EntityView.art`'ta (çakışmasınlar).
- Sürüklenen item parmağın `DRAG_LIFT` kadar üstünde; bırakma hücresi item'ın durduğu yere göre (`dropCell`).

## Bilinen eksikler / yapılacaklar

Faz 3 `JuicyAnimator`'a kalan cila: coin uçuşu, seviye atlama kutlaması, boştaki item'larda nefes alma.

## Yol haritası

Faz 1 MVP (bitti) → 5 Harita/görevler (bitti) → M19 Yılbaşı zinciri (bitti) → M20 Yılbaşı sezonu (bitti) → 3 Animasyon/his → 4 Ses → 6 Ek içerik. Sprite'lar (Faz 2) geldikçe eklenir. Bu dosyayı her fazda güncel tut.

## Core API notu (Milestone 2)

- `Game` (`src/core/game.ts`) tek giriş noktası: `moveItem`, `tapGenerator(cell, now)`, `sellItem(itemId)`, `deliverOrder(id, now)`, `buyShopItem(id, now)`, `tick(now)`, `addItem` / `forceFinal` / `refreshOrders` (debug). Hücreler `kind: 'empty' | 'item' | 'generator'` discriminated union (ileride `'locked'`).
- Event'ler `src/core/events.ts`; `EventBus` abone hatalarını yutar (`onError`), core durumu bozulmaz.
- Enerji `max` üstüne çıkabilir (mağaza); yenilenme sadece `max` altındayken çalışır.
- Test içeriği `src/core/fixtures.ts` (src/data'dan bağımsız).

## İçerik ve ekonomi (Milestone 3)

- JSON dosyaları `src/data/`: `chains`, `generators`, `orders`, `shop`, `config`. Şema + çapraz referans doğrulaması `src/data/schema.ts` (`validateContent`, tüm hataları dosya/yol ile listeler → `ContentError`). Yükleme: `loadGameData()` (`src/data/index.ts`). Yeni zincir = `chains.json` kaydı (+ gerekirse `sellValues`/`coinByLevel`/`xpByLevel` tablolarını uzat; doğrulama uyarır).
- Kedi zincirindeki kedinin adı **Şanti** (yalnızca görünen isim; id'ler ve dosyalar `kedi_1..7`).
- Yıldız = `orders.json` → `starRules` (istenen en yüksek seviye: 1→1, 2→2, 4→4, 7→5). Sipariş ödülü = istenen item'ların `coinByLevel` / `xpByLevel` tablo değerlerinin toplamı. Bir seviye-L item'ın enerji maliyeti ≈ 2^(L-1).
- Ekonomi kuralları `src/data/economy.test.ts` ile korunur: satış değeri < 2^(L-1) × mağaza enerji fiyatı (sat + satın al döngüsüyle sınırsız coin yok); sipariş ödülünün enerji başına getirisi seviyeyle azalmaz. Denge değeri değiştirirken bu testi geçir.
