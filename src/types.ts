export type Step = { id: string; text: string; done: boolean; doneAt?: number };
export type Goal = {
  title: string;
  why: string;
  steps: Step[];
  affirmation: string;
  voice?: string; // ses kaydı dosya adı
  achievedAt?: number;
};
export type Frame = 'polaroid' | 'print' | 'plain' | 'round' | 'pul' | 'film' | 'kose' | 'altin' | 'yirtik' | 'kemer';
type Base = { id: string; cx: number; cy: number; w: number; h: number; rot: number };
export type PhotoItem = Base & {
  type: 'photo';
  src: string; // "scene:deniz" ya da fotoğraf dosya adı
  credit?: { name: string; url: string };
  frame: Frame;
  caption: string;
  ar?: number; // fotoğrafın kendi en/boy oranı
  // ızgara hücresinde görünen kısım: 0..1 konum ve yakınlaştırma
  fx?: number;
  fy?: number;
  fz?: number;
  cell?: number; // ızgara düzeninde hücre
  goal?: Goal;
};
export type TextItem = Base & { type: 'text'; text: string; font: string; color: string; fs: number };
export type StickerItem = Base & { type: 'sticker'; sticker: string };
export type TapeItem = Base & { type: 'tape'; tape: string };
export type Item = PhotoItem | TextItem | StickerItem | TapeItem;
/** Ölçüler pano genişliğine oranlıdır: genişlik 1, yükseklik 1.5 */
export type Board = { id: string; name: string; bg: string; layout: string; items: Item[]; manual?: boolean; arr?: 'loose' | 'neat'; createdAt: number; updatedAt: number };
export const BOARD_H = 1.5;

/** Yazı kutusunun yaklaşık yüksekliği (satır sayısına göre) */
export function textHeight(text: string, w: number, fs: number, ratio = 0.46) {
  const per = Math.max(1, Math.floor(w / (fs * ratio)));
  const lines = text.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / per)), 0);
  return lines * fs * 1.25;
}
