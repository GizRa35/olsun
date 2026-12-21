/** Hazır hayallerin gerçek fotoğrafları (Pixabay İçerik Lisansı: uygulamada ücretsiz ticari kullanım) */
export const SCENES: Record<string, number> = {
  deniz: require('../assets/photos/deniz.jpg'),
  sehir: require('../assets/photos/sehir.jpg'),
  dag: require('../assets/photos/dag.jpg'),
  masa: require('../assets/photos/masa.jpg'),
  dukkan: require('../assets/photos/dukkan.jpg'),
  sahne: require('../assets/photos/sahne.jpg'),
  mezun: require('../assets/photos/mezun.jpg'),
  kosu: require('../assets/photos/kosu.jpg'),
  saglik: require('../assets/photos/saglik.jpg'),
  huzur: require('../assets/photos/huzur.jpg'),
  ev: require('../assets/photos/ev.jpg'),
  bahce: require('../assets/photos/bahce.jpg'),
  patili: require('../assets/photos/patili.jpg'),
  ask: require('../assets/photos/ask.jpg'),
  aile: require('../assets/photos/aile.jpg'),
  birikim: require('../assets/photos/birikim.jpg'),
  araba: require('../assets/photos/araba.jpg'),
  dil: require('../assets/photos/dil.jpg'),
  kitap: require('../assets/photos/kitap.jpg'),
  muzik: require('../assets/photos/muzik.jpg'),
};
/** En/boy oranları */
export const SCENE_AR: Record<string, number> = { aile: 0.959, araba: 1.131, ask: 1.121, bahce: 0.948, birikim: 0.862, dag: 1.21, deniz: 0.998, dil: 1.005, dukkan: 1.008, ev: 1.01, huzur: 1.032, kitap: 1.0, kosu: 0.88, masa: 0.993, mezun: 1.087, muzik: 1.091, patili: 0.944, saglik: 1.021, sahne: 1.0, sehir: 0.977 };
export type SceneId = string;
