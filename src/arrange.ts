import { FREE } from './layouts';
import { fontOf } from './theme';
import { BOARD_H, textHeight, type Board, type Frame, type Item, type PhotoItem } from './types';

/** Çerçeve kenar payları (genişliğe oranlı): sol-sağ, üst, alt */
export const FRAMES: Record<Frame, { x: number; t: number; b: number; name: [string, string]; pro?: boolean }> = {
  polaroid: { x: 0.06, t: 0.06, b: 0.26, name: ['Polaroid', 'Polaroid'] },
  print: { x: 0.045, t: 0.045, b: 0.045, name: ['Beyaz kenar', 'White edge'] },
  plain: { x: 0, t: 0, b: 0, name: ['Çerçevesiz', 'No frame'] },
  round: { x: 0, t: 0, b: 0, name: ['Yuvarlak', 'Rounded'] },
  pul: { x: 0.085, t: 0.085, b: 0.085, name: ['Pul', 'Stamp'] },
  film: { x: 0.13, t: 0.04, b: 0.04, name: ['Film', 'Film'] },
  kose: { x: 0.08, t: 0.08, b: 0.08, name: ['Albüm', 'Album'], pro: true },
  yirtik: { x: 0.06, t: 0.06, b: 0.06, name: ['Yırtık kâğıt', 'Torn paper'], pro: true },
  altin: { x: 0.09, t: 0.09, b: 0.09, name: ['Altın', 'Gold'], pro: true },
  kemer: { x: 0.04, t: 0.04, b: 0.04, name: ['Kemer', 'Arch'], pro: true },
};
export const FRAME_IDS = Object.keys(FRAMES) as Frame[];

const clampAr = (ar?: number) => Math.min(2.4, Math.max(0.45, ar || 1));
/** Polaroidin altındaki pay: yazı yoksa küçülür */
export const capOf = (frame: Frame, caption?: string) => (frame === 'polaroid' && !caption ? 0.15 : (FRAMES[frame] ?? FRAMES.polaroid).b);
/** Fotoğraf kesilmeden sığsın diye çerçevenin yüksekliği */
export function frameH(frame: Frame, ar: number | undefined, w: number, caption = 'x') {
  const f = FRAMES[frame] ?? FRAMES.polaroid;
  return w * (f.t + capOf(frame, caption) + (1 - 2 * f.x) / clampAr(ar));
}
export const photoH = (p: Pick<PhotoItem, 'frame' | 'ar' | 'caption'>, w: number) => frameH(p.frame, p.ar, w, p.caption);

type Box = { cx: number; cy: number; w: number; h: number; rot: number };

/** Aynı sayı aynı sonucu verir; "başka yerleşim" için sayı değişir */
function random(seed: number) {
  let t = seed * 7919 + 1013;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

type Line = { idx: number[]; h: number };
type Plan = { score: number; lines: Line[]; total: number };
/** Genişliği W, yüksekliği H olan alanı satırlara böler. Sütunlu düzende alan ve oranlar yan çevrilip aynı yol kullanılır. */
function plan(aspects: number[], W: number, H: number, g: number, perLine: number, maxLen: number, tries: number, noise: number, rnd: () => number): Plan | null {
  const n = aspects.length;
  let best: Plan | null = null;
  for (let k = 0; k < tries; k++) {
    const order = aspects.map((_, i) => i);
    if (k % 4) for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const lines: Line[] = [];
    // fotoğraflar satırlara rastgele bölünür, en iyi dolduran bölünme kalır
    for (let at = 0; at < n; ) {
      const c = Math.min(n - at, 1 + Math.floor(rnd() * perLine));
      const idx = order.slice(at, at + c);
      const sum = idx.reduce((t, i) => t + aspects[i], 0);
      lines.push({ idx, h: Math.min((W - g * (c - 1)) / sum, ...idx.map((i) => (maxLen * W) / aspects[i])) });
      at += c;
    }
    const gaps = g * (lines.length - 1);
    const raw = lines.reduce((t, r) => t + r.h, 0);
    const f = Math.min(1, (H - gaps) / raw);
    if (f <= 0) continue;
    const sizes = lines.flatMap((r) => r.idx.map((i) => (r.h * f) ** 2 * aspects[i]));
    const area = sizes.reduce((a, b) => a + b, 0) / (W * H);
    const even = Math.min(...sizes) / Math.max(...sizes);
    // aynı sayıda fotoğraf içeren art arda satırlar tekdüze durur
    const dull = lines.filter((r, i) => i && lines[i - 1].idx.length === r.idx.length).length / lines.length;
    const score = area + (n > 8 ? 0.3 * Math.min(0.5, even) : 0.65 * Math.min(0.85, even)) - 0.03 * dull + rnd() * noise;
    if (!best || score > best.score) best = { score, lines: lines.map((r) => ({ ...r, h: r.h * f })), total: raw * f + gaps };
  }
  return best;
}

/** Fotoğrafları kendi oranlarıyla, kesmeden ve üst üste bindirmeden, alanı en iyi dolduracak biçimde yerleştirir */
export function pack(aspects: number[], top: number, bottom: number, loose: boolean, seed = 0): Box[] {
  const n = aspects.length;
  if (!n) return [];
  const many = n > 8;
  const m = loose ? (many ? 0.045 : 0.055) : 0.035;
  const g = loose ? (many ? 0.032 : 0.05) : 0.022;
  const W = 1 - 2 * m;
  const H = Math.max(0.3, bottom - top);
  const rnd = random(seed + 1);
  const noise = seed ? 0.05 : 0.005;
  const tries = n === 1 ? 1 : n < 5 ? 160 : 1100;
  const rows = plan(aspects, W, H, g, n > 24 ? 6 : n > 14 ? 5 : 4, n === 1 ? 0.92 : n === 2 ? 0.74 : 0.88, tries, noise, rnd)!;
  const cols = n > 3 ? plan(aspects.map((a) => 1 / a), H, W, g, n > 24 ? 9 : n > 14 ? 7 : 5, 0.7, tries, noise, rnd) : null;
  // "başka yerleşim"de satırlı ve sütunlu kolaj sırayla gelir
  const turn = !!cols && (seed % 2 ? cols.score > rows.score - 0.09 : cols.score > rows.score + 0.02);
  const { lines, total } = turn ? cols! : rows;
  const [A, B] = turn ? [H, W] : [W, H]; // satır boyu, satırların dizildiği yön
  const asp = turn ? aspects.map((a) => 1 / a) : aspects;
  const out: Box[] = [];
  const spare = Math.max(0, B - total);
  const extra = lines.length > 1 ? Math.min(spare / (lines.length + 1), 0.07) : 0;
  let y = (spare - extra * (lines.length - 1)) / 2;
  const max = many ? 2.2 : 3.4;
  const s = loose ? 0.975 : 1;
  lines.forEach((r, ri) => {
    const used = r.idx.reduce((t, i) => t + r.h * asp[i], 0);
    const free = A - used - g * (r.idx.length - 1);
    const pad = r.idx.length > 1 ? Math.min(free / (r.idx.length + 1), 0.05) : 0;
    let x = (free - pad * (r.idx.length - 1)) / 2;
    r.idx.forEach((i, k) => {
      const len = r.h * asp[i];
      const jog = loose && r.idx.length > 1 ? (k % 2 ? 0.007 : -0.007) : 0;
      const a = x + len / 2;
      const b = y + r.h / 2 + jog;
      const tilt = [-1, 0.8, 0.65, -0.85, -0.55, 0.95][(ri * 2 + k + seed) % 6] * max;
      out[i] = turn
        ? { cx: m + b, cy: top + a, w: r.h * s, h: len * s, rot: loose ? tilt : 0 }
        : { cx: m + a, cy: top + b, w: len * s, h: r.h * s, rot: loose ? tilt : 0 };
      x += len + g + pad;
    });
    y += r.h + g + extra;
  });
  return out;
}

export type Area = { H: number; top: number; bottom: number };
const BOARD_AREA: Area = { H: BOARD_H, top: 0.05, bottom: BOARD_H - 0.045 };

/**
 * Panodaki fotoğrafları verilen alana yeniden dizer. Yazılar ortalanıp en üste ya da en alta alınır,
 * fotoğrafların üstündeki bant ve çıkartmalar onlarla birlikte taşınır.
 */
export function arrange(b: Board, mode: 'loose' | 'neat', seed = 0, area: Area = BOARD_AREA): Board {
  const photos = b.items.filter((i): i is PhotoItem => i.type === 'photo');
  const same: Board = { ...b, layout: FREE, manual: false, arr: mode };
  if (!photos.length) return same;
  const free = b.layout === FREE;
  let { top, bottom } = area;
  const texts = new Map<string, { cx: number; cy: number; w: number }>();
  const TW = 0.88; // yazı mümkünse tek satıra sığsın
  const lines = b.items.filter((i) => i.type === 'text').sort((p, q) => p.cy - q.cy);
  for (const i of lines) {
    const h = textHeight(i.text, TW, i.fs, fontOf(i.font).ratio);
    if (i.cy < 0.8) {
      texts.set(i.id, { cx: 0.5, cy: top + h / 2, w: TW });
      top += h + 0.02;
    }
  }
  for (const i of [...lines].reverse()) {
    if (texts.has(i.id)) continue;
    const h = textHeight(i.text, TW, i.fs, fontOf(i.font).ratio);
    texts.set(i.id, { cx: 0.5, cy: bottom - h / 2, w: TW });
    bottom -= h + 0.02;
  }
  const boxes = pack(photos.map((p) => 1 / photoH(p, 1)), top, bottom, mode === 'loose', seed);
  const now = new Map(photos.map((p, k) => [p.id, { old: p, box: boxes[k] }]));
  const all = [...now.values()];
  const items = b.items.map((i): Item => {
    const hit = now.get(i.id);
    if (hit) return { ...hit.old, ...hit.box, cell: undefined };
    if (i.type === 'text') return { ...i, ...texts.get(i.id)! };
    if (i.type === 'photo') return i;
    const slack = i.type === 'tape' ? 0.05 : -0.04;
    const near = free
      ? all
          .filter(({ old }) => Math.abs(i.cx - old.cx) < old.w / 2 + slack && Math.abs(i.cy - old.cy) < old.h / 2 + slack)
          .sort((p, q) => Math.hypot((i.cx - p.old.cx) / p.old.w, (i.cy - p.old.cy + p.old.h / 2) / p.old.h) - Math.hypot((i.cx - q.old.cx) / q.old.w, (i.cy - q.old.cy + q.old.h / 2) / q.old.h))[0]
      : undefined;
    const stuck = near ?? (i.type === 'sticker' ? all.reduce((p, q) => (Math.hypot(i.cx - q.old.cx, i.cy - q.old.cy) < Math.hypot(i.cx - p.old.cx, i.cy - p.old.cy) ? q : p)) : undefined);
    if (!stuck) return { ...i, cy: Math.min(i.cy < 0.75 ? i.cy : i.cy + area.H - BOARD_H, area.H - i.h / 2) };
    const { old, box } = stuck;
    if (i.type === 'sticker') {
      // çıkartma fotoğrafın ortasını kapatmasın: en yakın köşesine iliştirilir
      const sx = i.cx < old.cx ? -1 : 1;
      const sy = i.cy < old.cy ? -1 : 1;
      const z = Math.min(1, Math.max(0.1, box.w * 0.42) / i.w);
      return { ...i, w: i.w * z, h: i.h * z, cx: Math.min(0.93, Math.max(0.07, box.cx + sx * box.w * 0.46)), cy: box.cy + sy * box.h * 0.44 };
    }
    const z = Math.min(1, (box.w * 0.6) / i.w);
    return { ...i, w: i.w * z, h: i.h * z, cx: box.cx + ((i.cx - old.cx) * box.w) / old.w, cy: box.cy + ((i.cy - old.cy) * box.h) / old.h, rot: i.rot + box.rot - old.rot };
  });
  return { ...same, items };
}
