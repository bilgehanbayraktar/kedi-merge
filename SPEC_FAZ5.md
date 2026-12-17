# Faz 5 – Harita, Görevler ve Mağaza v2 (mini Travel Town)

MVP'nin üstüne küçük ölçekli meta-oyun. Çekirdek merge döngüsü ve mevcut kurallar (core saf TS, event tabanlı, JSON veri + zod, migrasyon, placeholder-first sprite, config'ten ayarlanabilir süreler) aynen geçerli.

## 1. Döngü
Birleştir → sipariş teslim et → coin + XP + yıldız → yıldızla (ve biraz coin ile) harita görevlerini tamamla → dekor sahnede görünür → lokasyon tamamlanınca ödül ve sıradaki lokasyon açılır.

## 2. Mimari
- Yeni core modülü `core/map.ts` (MapProgress). Game'e: `completeTask(taskId)`, `unlockCell(cellId)`. Lokasyon açılışı seviye atlayınca otomatik.
- Yeni event'ler: `StarsChanged`, `TaskCompleted`, `LocationUnlocked`, `LocationCompleted`, `CellUnlocked`. Animasyon, ses ve kayıt bunlara abone olur.
- Yeni veri: `map.json` (lokasyonlar, görevler, slot koordinatları), `shop.json` genişler, `config.json` → `board.lockedCells`, `features.map`, `features.shopV2`, `features.lockedCells`, `features.dailyReward`. Hepsi zod ile doğrulanır.
- Kayıt: saveVersion artır, migrasyon yaz: `stars`, `completedTasks[]`, `unlockedLocations[]`, `unlockedCells[]`, `shopState` (günlük hediye zamanı vb.). Eski kayıtlar bozulmasın.
- Placeholder-first: tüm yeni görsellerin registry anahtarı olsun, dosya yoksa placeholder çizilsin: `map:{id}`, `bg:{id}`, `bg:harita`, `decor:{id}`, `ui:star`, `ui:key`, `ui:gift`, `ui:tab_oyun`, `ui:tab_harita`, `ui:energy_pack_s`, `ui:energy_pack_l`.

## 3. İçerik (varsayılan, hepsi JSON'da)
Lokasyonlar (id, ad, açılış seviyesi): `ev` Ev (1), `kafe` Kafe (3), `bar` Bar (6), `balkon` Balkon (9). Her birinde 5 dekor görevi:
- ev: koltuk, sehpa, hali, bitki, lamba
- kafe: tezgah, masa, vitrin, makine, tabela
- bar: fici, tabure, disko, dart, neon
- balkon: sandalye, hamak, isik, mangal, saksi
Dekor id'leri `{lokasyon}_{ad}` biçiminde (ör. `ev_koltuk`). Her görev: `{id, locationId, name, costStars, costCoins, decorId, slot:{x,y}}`. İsimler Türkçe karakterli görünür.

## 4. Yıldız ve görev ekonomisi
- Sipariş ödülüne `stars` ekle. İstenen en yüksek seviyeye göre: sv1 → 1, sv2-3 → 2, sv4-6 → 4, sv7 → 5 (M19'da kolaylaştırıldı; önceden temel 1, ≥5 ise 2, ≥7 ise 3).
- Maliyetler `map.json`'da. Hedef sipariş sayısı: Ev ~14, Kafe ~20, Bar ~20, Balkon ~21 (±%15, testle korunur). costCoins küçük bir coin gideri olsun (coin'in enerji dışında da harcanacağı yer).
- Ekonomi testleri: her görev ulaşılabilir (yıldız kaynağı yeterli, soft lock yok), toplam yıldız ihtiyacı / sipariş başına ortalama yıldız = tahmini sipariş sayısı (raporla), lokasyon açılış seviyeleri ilerlemeyle uyumlu.

## 5. Kilitler
- Lokasyon: `unlockLevel`. Kilitliyken haritada gri tonlu, kilit ikonlu ve "Seviye N" etiketli.
- Tahta: `config.board.lockedCells: [{cell:[c,r], unlockLevel, coinCost}]`. Hücre unlockLevel'e gelince otomatik açılır, daha erken coin ile satın alınabilir. Kilitli hücreye item bırakılamaz, üretici oraya spawn etmez, başlangıç yerleşimi kilitli hücre kullanmaz. Varsayılan: ~10 kilitli hücre (üst satırlar).

## 6. Mağaza v2
Sekmeler: Enerji (mevcut paketler, mevcut cömert fiyatı değiştirme), Kaynaklar (item paketi: seçili zincirden 3 rastgele sv1-2 item; Şömine: tek seferlik üretici, §13), Tahta (kilitli hücre aç), Hediye (günlük ücretsiz hediye, `features.dailyReward`, ~20 saat bekleme).
`shop.json`: `{id, tab, type: energy|itemPack|generator|cellUnlock|dailyGift, price, payload, requiresLevel}`.
Ekonomi testleri (mevcutlar kalsın, genişlet): paket fiyatı > içindeki item'ların toplam satış değeri; sat + satın al döngüsüyle sınırsız coin üretilemez; Şömine fiyatı makul bir coin gideridir (seviye 3'ten sonra 6-16 siparişte biriktirilir, haritayı 2 siparişten fazla geciktirmez).

## 7. UI
- Alt tab bar: Oyun / Harita / Mağaza. iPhone safe-area'ya uy. Aktif sekme vurgulu. Rozetler: Harita (karşılanabilir görev var), Mağaza (günlük hediye hazır ya da alınmamış tek seferlik ürün yeni veya coin'i yetiyor).
- Mevcut tema bileşenlerini (buton, panel, popup, toast) yeniden stillendir: tutarlı yuvarlak köşe, gölge, pastel palet, okunur tipografi, mümkün olduğunda sprite ikonlar (`ui:*`). Tahta HUD'ına yıldız sayacı ekle.
- Ödül, görev tamamlama ve kilit açılma için kutlama popup'ları.

## 8. Ekranlar
- Harita: `bg:harita` arka plan, 4 düğüm (`map:{id}`), konumlar `map.json`'da. Kilitli düğüm tonlu + kilit, tamamlanan lokasyonda onay işareti, dokununca lokasyon ekranı.
- Lokasyon: `bg:{id}` sahne. Her görev slotunda: tamamlandıysa dekor sprite'ı, değilse silüet ve maliyet balonu. Dokununca onay popup'ı (yıldız + coin), onayla → animasyon.
- Dev modda konum ayarlama overlay'i: düğümleri ve slotları sürükle, koordinatları JSON olarak kopyala. Gemini arka planlarındaki boşluklar piksel hassasiyetinde olmayacak.
- Boş durumlar ve hata durumları: yıldız yetmiyorsa net uyarı, tüm lokasyonlar tamamlandıysa özel mesaj.

## 9. Animasyon
Yıldızların sayaca uçuşu, dekorun pop-in + partikül ile belirmesi, lokasyon açılırken kilidin kırılması, hücre açılma efekti. Süreler `config.json → animator.durations`.

## 10. Milestone'lar
- M11: UI altyapısı (tab bar, tema, navigasyon, yeni popup'lar, placeholder ikonlar)
- M12: Yıldız ekonomisi, kayıt migrasyonu, yeni event'ler, testler
- M13: `map.json` + zod + core MapProgress + ekonomi testleri. **Dur: yıldız/maliyet tablolarını özetle, onayımı bekle.**
- M14: Harita ekranı ve lokasyon ekranı (placeholder), görev satın alma akışı
- M15: Tahtada kilitli hücreler (config, render, kayıt, testler)
- M16: Mağaza v2 + günlük hediye + ekonomi testleri. **Dur: fiyat tablosunu özetle, onayımı bekle.**
- M17: Sprite entegrasyonu, konum ayarlama overlay'i, doku filtreleri
- M18: Animasyon cilası, debug paneli (yıldız ekle, seviye ayarla, tüm lokasyonları aç), dengeleme, deploy
- M19: Yılbaşı zinciri ve Şömine (§13), kolaylaşan yıldızlar, Şanti isimleri, Ek Üretici'nin kaldırılması
- M20: Sezon teması altyapısı (15 Aralık - 6 Ocak, Ayarlar'da Otomatik / Açık / Kapalı), kış tahtası, kar efekti, karakterlerin yılbaşı sürümü

## 11. Asset konvansiyonları
- `public/sprites/map/{ev,kafe,bar,balkon}.png` (128 px)
- `public/sprites/decor/{lokasyon}_{ad}.png` (160 px)
- `public/sprites/backgrounds/{harita,ev,kafe,bar,balkon}.png` (genişlik 720). Bu dokular pixel art değil, **lineer filtreyle** çizilsin (pixelArt nearest ölçeklemesi bulanık/tırtıklı yapar).
- `public/sprites/ui/{tab_oyun,tab_harita,star,energy_pack_s,energy_pack_l,key,gift}.png` (64 px)

## 12. Çalışma şekli
Her milestone sonunda lint/test/build geçsin, commit at, push et, kısa özet yaz. Yukarıdaki iki "dur" noktası dışında ve ekonomi/tasarım kararı gerekmedikçe onay bekleme. Mevcut final koşulunu (4 zincirin max seviyesi) değiştirme.

## 13. Yılbaşı zinciri ve Şömine (M19)
- `yilbasi` zinciri (7 seviye, `SPEC.md` §5) ve onu üreten `somine`; olasılıklar diğer üreticilerle aynı (%85 sv1, %15 sv2).
- Şömine mağazada, Kaynaklar sekmesinde: tek seferlik, seviye 3, 250 coin. Tahtanın okuma sırasındaki son boş açık hücresine (mümkünse alt satır) yerleşir. Boş açık hücre yoksa satın alma engellenir, coin düşmez, "Tahtada yer aç!" denir.
- Siparişler ve Eşya Paketi yalnızca sahip olunan üreticilerin zincirlerini kullanır. Sahiplik kayıttadır (`ownedGenerators`, sürüm 4).
- Siparişte zincir ağırlığı `orders.json` → `chainWeights` (varsayılan 1).
- Final koşuluna girmez. İlk Dev Yılbaşı Ağacı'nda küçük bir kutlama popup'ı çıkar.