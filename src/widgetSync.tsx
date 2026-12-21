import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import { Platform } from 'react-native';

import { captureNode } from './capture';
import { BoardWidgetFrame, WidgetFrame } from './frames';
import { say } from './deneme';
import { L } from './i18n';
import { getState, openGoals, todaysGoal, uid, type GoalRef } from './store';
import { HedefWidget, PanoWidget, type WProps } from './widgets/OlsunWidgets';

/** Widget görsellerini hazırlar. iPhone'da önümüzdeki 7 gün için ayrı hedefler sıraya konur. */
let busy = false;
let again = false;
let lastKey = '';
const log = (...a: string[]) => { if (process.env.EXPO_PUBLIC_DENEME === '1') say(...a); };

export async function syncWidgets() {
  if (Platform.OS === 'web') return;
  if (!widgetsDirectory) return log('OLSUN widget HATA', 'ortak klasör yok');
  if (busy) {
    again = true;
    return;
  }
  const s = getState();
  const board = s.boards.find((b) => b.id === s.activeBoard) ?? s.boards[0];
  const list = openGoals(s.boards);
  const today = todaysGoal(s);
  const key = JSON.stringify([new Date().toDateString(), today?.item.id, board, list.map((g) => [g.item.src, g.item.caption, g.goal.title, g.goal.affirmation, g.goal.steps.find((x) => !x.done)?.text])]);
  if (key === lastKey) return;
  busy = true;
  try {
    const dir = new Directory(widgetsDirectory);
    if (!dir.exists) dir.create({ intermediates: true });
    const old = dir.list().filter((f): f is File => f instanceof File && f.name.startsWith('olsun-'));
    const keep = async (node: React.ReactNode, w: number, h: number, out: number) => {
      const tmp = await captureNode(node, w, h, out);
      const dst = new File(dir, `olsun-${uid()}.jpg`);
      const src = new File(tmp.startsWith('file:') ? tmp : `file://${tmp}`);
      await src.copy(dst);
      src.delete();
      return dst.uri;
    };
    const propsOf = async (g: GoalRef): Promise<WProps> => {
      const next = g.goal.steps.find((x) => !x.done)?.text ?? '';
      return {
        small: await keep(<WidgetFrame item={g.item} next={next} />, 340, 340, 420),
        wide: Platform.OS === 'ios' ? await keep(<WidgetFrame item={g.item} next={next} wide />, 728, 340, 760) : undefined,
        label: g.goal.title,
        url: `olsun://hedef/${g.board.id}/${g.item.id}`,
        empty: '',
      };
    };
    const empty = L('Olsun’u aç ve ilk hayalini as', 'Open Olsun and pin your first dream');
    if (!today) HedefWidget.updateSnapshot({ empty });
    else if (Platform.OS === 'ios') {
      const start = list.findIndex((g) => g.item.id === today.item.id);
      const n = Math.min(4, list.length);
      const made: WProps[] = [];
      for (let i = 0; i < n; i++) made.push(await propsOf(list[(start + i) % list.length]));
      HedefWidget.updateTimeline(
        // iPhone widget'lara 30 MB bellek verir ve bütün günlerin görselini birden açar: gün ve görsel boyu küçük tutulur
        Array.from({ length: Math.max(n, 5) }, (_, d) => {
          const date = new Date();
          if (d) {
            date.setDate(date.getDate() + d);
            date.setHours(0, 1, 0, 0);
          }
          return { date, props: made[d % n] };
        }),
      );
    } else HedefWidget.updateSnapshot(await propsOf(today));

    if (board) PanoWidget.updateSnapshot({ small: await keep(<BoardWidgetFrame board={board} />, 360, 380, 760), label: board.name, url: 'olsun://', empty });
    else PanoWidget.updateSnapshot({ empty });
    old.forEach((f) => { try { f.delete(); } catch {} });
    lastKey = key;
    if (process.env.EXPO_PUBLIC_DENEME === '1') log('OLSUN widget tamam', dir.uri);
  } catch (e) {
    if (process.env.EXPO_PUBLIC_DENEME === '1') log('OLSUN widget HATA', String(e));
  }
  busy = false;
  if (again) {
    again = false;
    syncWidgets();
  }
}
