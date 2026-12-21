# Olsun: Hayal Panosu

İnteraktif hayal panosu (Expo / React Native, Türkçe + İngilizce). Üyelik yok, panolar telefonda durur. Tek sunucu parçası fotoğraf araması aracısıdır.

- **Ana fikir:** Adımları olan fotoğraflar soluk başlar, adımlar tamamlandıkça polaroid gibi renklenir (`src/BoardView.tsx` › `Developing`).
- **Pano:** 10 şablon, serbest + 6 ızgara düzeni, çıkartma, washi bant, çerçeve, 7 yazı tipi (`Editor.tsx`, `templates.ts`, `layouts.ts`). Hazır fotoğraflar `assets/photos` (Pixabay), çıkartmalar `stickerData.ts` (kodla çizildi).
- **Hedef kartı:** neden, adımlar, olumlama, kendi sesi, Gerçekleşti damgası (`GoalCard.tsx`).
- **Odak modu:** 60 sn slayt + müzik (`Focus.tsx`); müzikler `scripts/muzik.py` ile üretilir.
- **Video:** `modules/board-video` (iOS AVAssetWriter, Android MediaCodec + OpenGL).
- **Widget:** expo-widgets; görseller uygulamada çizilip ortak klasöre yazılır (`widgetSync.tsx`).
- **Bildirim:** telefonda planlanır, 10 gün ileri (`notify.ts`).
- **Pro:** `olsun_aylik`, `olsun_yillik`; ödüllü reklam 24 saat Pro açar. Ücretsiz: 1 pano.
- **Stok fotoğraf:** Pixabay, `supabase/functions/stok-foto` aracılığıyla (pazar-fiyati projesinde, gizli değer `PIXABAY_KEY`).

## Deneme
Actions › **Deneme derlemesi** (mağaza anahtarı gerekmez).
