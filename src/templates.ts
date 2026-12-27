import { arrange, frameH } from './arrange';
import { goalById, GOALS, type Area, type GoalDef } from './goals';
import { L, pick } from './i18n';
import { FREE, LAYOUTS, scatter } from './layouts';
import { SCENE_AR } from './scenes';
import { uid } from './store';
import type { Board, Frame, Goal, Item, PhotoItem } from './types';

/** Şablonlardaki yıl: Aralık'ta gelecek yıl, diğer aylarda bu yıl */
const Y = new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0);

type T2 = [string, string];
export type Template = { id: string; name: T2; bg: string; layout: string; goals: string[]; tapes: string[]; stickers: string[]; frames?: Frame[]; pro?: boolean };

export const TEMPLATES: Template[] = [
  { id: 'y27', name: [`${Y} Hedefleri`, `${Y} Goals`], bg: 'adacayi', layout: FREE, goals: ['deniz', 'ev', 'kosu', 'dukkan'], tapes: ['mercan', 'hardal'], stickers: ['yildiz', 'kiraz'], frames: ['polaroid'] },
  { id: 'kariyer', name: ['Kariyer', 'Career'], bg: 'gok', layout: FREE, goals: ['masa', 'sahne', 'mezun'], tapes: ['hardal', 'krem'], stickers: ['kahve', 'ok'], frames: ['print', 'polaroid', 'print'] },
  { id: 'seyahat', name: ['Seyahat', 'Travel'], bg: 'mantar', layout: FREE, goals: ['deniz', 'sehir', 'dag', 'araba'], tapes: ['gok', 'mercan'], stickers: ['ucak', 'valiz'], frames: ['pul', 'polaroid'] },
  { id: 'saglik', name: ['Sağlık', 'Health'], bg: 'hardal', layout: 'dort', goals: ['kosu', 'saglik', 'huzur', 'bahce'], tapes: ['yesil'], stickers: ['yaprak', 'gunes'] },
  { id: 'izgara27', name: [`${Y} Izgara`, `${Y} Grid`], bg: 'kagit', layout: 'alti', goals: ['ev', 'deniz', 'masa', 'aile', 'kosu', 'birikim'], tapes: [], stickers: ['kalp'] },
  { id: 'ask', name: ['Aşk ve aile', 'Love & family'], bg: 'gul', layout: FREE, goals: ['ask', 'aile', 'patili'], tapes: ['krem', 'mercan'], stickers: ['kalp', 'cicek'], frames: ['polaroid', 'print'] },
  { id: 'ev', name: ['Ev', 'Home'], bg: 'kagit', layout: 'kapak', goals: ['ev', 'bahce', 'patili'], tapes: ['yesil'], stickers: ['anahtar'], pro: true },
  { id: 'ben', name: ['Kendime sözüm', 'Promise to me'], bg: 'lila', layout: FREE, goals: ['huzur', 'dil', 'kitap', 'muzik', 'bahce'], tapes: ['lila', 'pembe'], stickers: ['ay', 'isilti'], frames: ['kemer', 'polaroid'], pro: true },
  { id: 'para', name: ['Para', 'Money'], bg: 'orman', layout: 'bes', goals: ['birikim', 'araba', 'dukkan', 'ev', 'sehir'], tapes: [], stickers: ['tac'], pro: true },
  { id: 'gece', name: ['Büyük hayaller', 'Dream big'], bg: 'gece', layout: 'dokuz', goals: ['deniz', 'ev', 'kosu', 'dukkan', 'sahne', 'aile', 'kitap', 'muzik', 'dag'], tapes: [], stickers: ['isilti'], pro: true },
];

const DARK = ['gece', 'orman'];
export const inkFor = (bg: string) => (DARK.includes(bg) ? '#FFFFFF' : '#24382B');

export const goalFrom = (d: GoalDef): Goal => ({
  title: pick(d.title),
  why: '',
  affirmation: pick(d.aff),
  steps: d.steps.map((s) => ({ id: uid(), text: pick(s), done: false })),
});
export const photoFrom = (d: GoalDef): PhotoItem => ({
  id: uid(), type: 'photo', src: `scene:${d.scene}`, frame: 'polaroid', caption: pick(d.short), ar: SCENE_AR[d.scene], cx: 0.5, cy: 0.75, w: 0.42, h: frameH('polaroid', SCENE_AR[d.scene], 0.42), rot: 0, goal: goalFrom(d),
});

export function buildBoard(t: Omit<Template, 'id' | 'name' | 'pro'> & { name: T2 }, title?: string): Board {
  const items: Item[] = [];
  const free = t.layout === FREE;
  const defs = t.goals.map(goalById);
  if (free) {
    const pos = scatter(defs.length);
    items.push({ id: uid(), type: 'text', text: title ?? pick(t.name), font: 'el', color: inkFor(t.bg), fs: 0.118, cx: 0.45, cy: 0.13, w: 0.82, h: 0.15, rot: -2 });
    defs.slice(0, pos.length).forEach((d, i) => {
      const [cx, cy, w, rot] = pos[i];
      const p = photoFrom(d);
      const frame = t.frames?.[i % t.frames.length] ?? 'polaroid';
      const h = frameH(frame, p.ar, w);
      items.push({ ...p, frame, cx, cy, w, h, rot });
      if (t.tapes.length && i < 3) {
        items.push({ id: uid(), type: 'tape', tape: t.tapes[i % t.tapes.length], cx: cx + (i % 2 ? 0.05 : -0.05), cy: cy - h / 2 + 0.005, w: 0.2, h: 0.052, rot: rot + (i % 2 ? 6 : -4) });
      }
    });
    const spots: [number, number, number, number][] = [[0.905, 0.085, 0.12, 10], [0.5, 0.93, 0.13, -8]];
    if (defs.length === 3) spots[1] = [0.8, 1.2, 0.18, -8];
    if (defs.length === 5) spots[1] = [0.13, 0.87, 0.14, -8];
    t.stickers.slice(0, 2).forEach((s, i) => items.push({ id: uid(), type: 'sticker', sticker: s, cx: spots[i][0], cy: spots[i][1], w: spots[i][2], h: spots[i][2], rot: spots[i][3] }));
  } else {
    const n = LAYOUTS[t.layout].length;
    defs.slice(0, n).forEach((d, i) => items.push({ ...photoFrom(d), frame: 'plain', cell: i }));
    t.stickers.slice(0, 1).forEach((s) => items.push({ id: uid(), type: 'sticker', sticker: s, cx: 0.5, cy: t.layout === 'kapak' ? 0.75 : t.layout === 'dokuz' ? 0.51 : 0.75, w: 0.16, h: 0.16, rot: -8 }));
  }
  const made: Board = { id: uid(), name: title ?? pick(t.name), bg: t.bg, layout: t.layout, items, createdAt: Date.now(), updatedAt: Date.now() };
  // farklı çerçeveli şablonlarda alt yazılar birbirinin altında kalmasın
  return t.frames ? arrange(made, 'loose') : made;
}

export const emptyBoard = (): Board => ({ id: uid(), name: L('Yeni panom', 'My new board'), bg: 'adacayi', layout: FREE, items: [], createdAt: Date.now(), updatedAt: Date.now() });

/** İlk kurulumda seçilen hedeflerden pano kurar */
export function boardFromGoals(ids: string[]): Board {
  return buildBoard({ name: [`${Y} benim yılım`, `${Y} is my year`], bg: 'adacayi', layout: FREE, goals: ids.slice(0, 6), tapes: ['mercan', 'hardal', 'gok'], stickers: ['kiraz', 'yildiz'], frames: ['polaroid'] });
}
export const goalsOf = (a: Area) => GOALS.filter((x) => x.area === a);
