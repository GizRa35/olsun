import { File, Paths } from 'expo-file-system';

import { boardFromGoals } from './templates';
import { achieve, getState, openGoals, patchGoal, saveBoard, setState } from './store';

/** Yalnızca deneme derlemesinde (EXPO_PUBLIC_DENEME=1): uygulama ekranları kendi kendine gezer, ekran görüntüsü alınır. */
export type Tour = { tab: (t: 'board' | 'today' | 'done' | 'settings') => void; goal: (g: { boardId: string; itemId: string } | null) => void; edit: (on: boolean) => void; focus: (on: boolean) => void; share: (on: boolean) => void; video: () => Promise<string> };
let lines = '';
/** iPhone'da konsol günlüğü okunamadığı için dosyaya da yazılır */
export const say = (...a: unknown[]) => {
  console.log(...a);
  lines += a.map(String).join(' ') + '\n';
  try { new File(Paths.document, 'deneme.txt').write(lines); } catch {}
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function runTour(t: Tour) {
  say('OLSUN tur basladi');
  if (!getState().boards.length) saveBoard(boardFromGoals(['deniz', 'ev', 'kosu', 'dukkan', 'patili', 'mezun']));
  setState({ onboarded: true });
  await wait(1500);
  const g = openGoals(getState().boards);
  patchGoal(g[0].board.id, g[0].item.id, { steps: g[0].goal.steps.map((s, i) => ({ ...s, done: i < 2 })) });
  achieve(g[1]);
  const mark = async (name: string) => { say('OLSUN ekran ' + name); await wait(7000); };
  t.tab('board'); await mark('pano');
  t.goal({ boardId: g[0].board.id, itemId: g[0].item.id }); await mark('kart'); t.goal(null); await wait(900);
  t.edit(true); await mark('duzenle'); t.edit(false); await wait(900);
  t.focus(true); await mark('odak'); t.focus(false); await wait(900);
  t.tab('today'); await mark('bugun');
  t.tab('done'); await mark('basari');
  t.tab('settings'); await mark('ayar');
  t.tab('board'); t.share(true); await mark('paylas');
  const t0 = Date.now();
  await t.video().then((r) => say('OLSUN video tamam', Date.now() - t0, r), (e) => say('OLSUN video HATA', String(e)));
  t.share(false);
}
