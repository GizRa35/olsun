import { BOARD_H, type PhotoItem } from './types';

/** Izgara düzenleri: [x, y, genişlik, yükseklik] 0..1 */
export const LAYOUTS: Record<string, [number, number, number, number][]> = {
  dort: [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  kapak: [[0, 0, 1, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  bes: [[0, 0, 0.6, 0.42], [0.6, 0, 0.4, 0.28], [0.6, 0.28, 0.4, 0.36], [0, 0.42, 0.6, 0.58], [0.6, 0.64, 0.4, 0.36]],
  alti: [[0, 0, 0.5, 1 / 3], [0.5, 0, 0.5, 1 / 3], [0, 1 / 3, 0.5, 1 / 3], [0.5, 1 / 3, 0.5, 1 / 3], [0, 2 / 3, 0.5, 1 / 3], [0.5, 2 / 3, 0.5, 1 / 3]],
  yedi: [[0, 0, 0.5, 0.25], [0.5, 0, 0.5, 0.25], [0, 0.25, 0.32, 0.4], [0.32, 0.25, 0.68, 0.4], [0, 0.65, 0.34, 0.35], [0.34, 0.65, 0.33, 0.35], [0.67, 0.65, 0.33, 0.35]],
  dokuz: Array.from({ length: 9 }, (_, i) => [(i % 3) / 3, Math.floor(i / 3) / 3, 1 / 3, 1 / 3] as [number, number, number, number]),
};
export const FREE = 'serbest';
export const LAYOUT_IDS = [FREE, ...Object.keys(LAYOUTS)];
export const PRO_LAYOUTS = ['yedi', 'dokuz'];

const PAD = 0.03;
export function cellRect(layout: string, cell: number) {
  const c = LAYOUTS[layout]?.[cell];
  if (!c) return null;
  const W = 1 - PAD;
  const H = BOARD_H - PAD;
  const w = c[2] * W - PAD;
  const h = c[3] * H - PAD;
  return { cx: PAD + c[0] * W + w / 2, cy: PAD + c[1] * H + h / 2, w, h };
}

/** Polaroid ölçüsü: fotoğraf kare, altta yazı payı */
export const polaroidH = (w: number) => w * 1.2;

/** Serbest düzende fotoğraf sayısına göre dağınık ama dengeli yerleşim [cx, cy, w, rot] */
export function scatter(n: number, top = 0.27): [number, number, number, number][] {
  const S: Record<number, [number, number, number, number][]> = {
    1: [[0.5, 0.52, 0.66, -3]],
    2: [[0.35, 0.3, 0.52, -5], [0.65, 0.74, 0.52, 4]],
    3: [[0.31, 0.24, 0.47, -5], [0.7, 0.45, 0.46, 4], [0.33, 0.8, 0.47, -2]],
    4: [[0.28, 0.25, 0.44, -5], [0.74, 0.31, 0.42, 4], [0.28, 0.82, 0.42, 3], [0.73, 0.86, 0.44, -4]],
    5: [[0.26, 0.18, 0.4, -5], [0.75, 0.2, 0.39, 5], [0.5, 0.59, 0.39, -2], [0.25, 0.98, 0.37, 4], [0.76, 0.98, 0.37, -5]],
    6: [[0.28, 0.185, 0.33, -4], [0.72, 0.185, 0.33, 3], [0.27, 0.59, 0.33, 3], [0.72, 0.595, 0.33, -3], [0.28, 1.0, 0.33, -3], [0.72, 1.0, 0.33, 3]],
  };
  const k = Math.min(6, Math.max(1, n));
  return S[k].map(([x, y, w, r]) => [x, y + top, w, r]);
}

/** Izgaradan serbeste geçerken fotoğraflar oldukları yerde kalır; tersi durumda boş hücrelere dizilir */
export function applyLayout(photos: PhotoItem[], from: string, to: string): PhotoItem[] {
  if (to === FREE) {
    return photos.map((p) => {
      const r = p.cell !== undefined ? cellRect(from, p.cell) : null;
      return r ? { ...p, ...r, rot: 0, cell: undefined } : { ...p, cell: undefined };
    });
  }
  return photos.map((p, i) => ({ ...p, cell: i, rot: 0 }));
}
