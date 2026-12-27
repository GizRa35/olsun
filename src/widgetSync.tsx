import { Directory, File } from 'expo-file-system';
import { widgetsDirectory } from 'expo-widgets';
import ExpoWidgets from 'expo-widgets/build/ExpoWidgets';
import { Platform } from 'react-native';

import { captureNode } from './capture';
import { BoardWidgetFrame, PolaroidFrame, WidgetFrame, widgetLine } from './frames';
import { say } from './deneme';
import { L } from './i18n';
import { dreams, getState, todaysDream, uid, type GoalRef } from './store';
import { HedefWidget, PanoWidget, type WProps } from './widgets/OlsunWidgets';

/** Widget görsellerini hazırlar. iPhone'da önümüzdeki 7 gün için ayrı hedefler sıraya konur. */
let busy = false;
let again = false;
let lastKey = '';
/** Telefonda ne olduğunu görebilmek için son eşitlemenin özeti (Ana ekrana ekle ekranında gösterilir) */
export const widgetStatus: { at: string; step: string; error: string; dir: string; files: number; manifest: boolean } = { at: '', step: 'başlamadı', error: '', dir: '', files: 0, manifest: false };
export function resetWidgetSync() { lastKey = ''; }
const log = (...a: string[]) => { if (process.env.EXPO_PUBLIC_DENEME === '1') say(...a); };

export async function syncWidgets() {
  if (Platform.OS === 'web') return;
  if (!widgetsDirectory) { widgetStatus.step = 'ortak klasör yok'; return log('OLSUN widget HATA', 'ortak klasör yok'); }
  if (busy) {
    again = true;
    return;
  }
  const s = getState();
  const board = s.boards.find((b) => b.id === s.activeBoard) ?? s.boards[0];
  const list = dreams(s.boards);
  const today = todaysDream(s);
  const key = JSON.stringify([new Date().toDateString(), today?.item.id, board, list.map((g) => [g.item.src, g.item.caption, g.goal.title, g.goal.affirmation, g.goal.steps.find((x) => !x.done)?.text])]);
  if (key === lastKey) return;
  busy = true;
  widgetStatus.at = new Date().toLocaleTimeString();
  widgetStatus.error = '';
  widgetStatus.dir = widgetsDirectory;
  try {
    widgetStatus.step = 'klasör';
    const dir = new Directory(widgetsDirectory);
    if (!dir.exists) dir.create({ intermediates: true });
    const old = dir.list().filter((f): f is File => f instanceof File && f.name.startsWith('olsun-') && f.name.endsWith('.jpg'));
    widgetStatus.step = 'görsel hazırlanıyor';
    const keep = async (node: React.ReactNode, w: number, h: number, out: number) => {
      const tmp = await captureNode(node, w, h, out);
      const dst = new File(dir, `olsun-${uid()}.jpg`);
      const src = new File(tmp.startsWith('file:') ? tmp : `file://${tmp}`);
      await src.copy(dst);
      src.delete();
      return dst.uri;
    };
    type Texts = { cap: string; title: string; aff: string; next: string };
    const textsOf = (g: GoalRef): Texts => ({
      cap: g.item.caption || g.goal.title || '',
      title: g.goal.title,
      aff: (g.goal as { affirmation?: string }).affirmation ?? '',
      next: g.goal.steps.find((x) => !x.done)?.text ?? '',
    });
    const propsOf = async (g: GoalRef): Promise<WProps & { t: Texts }> => {
      const t = textsOf(g);
      if (Platform.OS === 'ios') {
        // iPhone: görselde yalnız polaroid; yazıları widget kendisi yazar (bazı telefonlarda görsele çizilen yazı kayboluyordu)
        const pic = await keep(<PolaroidFrame item={g.item} />, 340, 340, 420);
        return { small: pic, wide: pic, label: g.goal.title, url: `olsun://hedef/${g.board.id}/${g.item.id}`, empty: '', t };
      }
      return {
        small: await keep(<WidgetFrame item={g.item} next={t.next} title={g.goal.title} />, 340, 340, 420),
        label: g.goal.title,
        url: `olsun://hedef/${g.board.id}/${g.item.id}`,
        empty: '',
        t,
      };
    };
    const empty = L('Olsun’u aç ve ilk hayalini as', 'Open Olsun and pin your first dream');
    const name = (u?: string) => (u ? u.split('/').pop() : undefined);
    // iPhone'daki yerli widget bu dosyayı okur (scripts/widget-yerli)
    const manifest: { empty: string; hedef: object[]; pano: object | null } = { empty, hedef: [], pano: null };
    let timeline: { date: Date; props: WProps }[] | null = null;
    let snap: WProps | null = null;
    if (today && Platform.OS === 'ios') {
      const start = list.findIndex((g) => g.item.id === today.item.id);
      const n = Math.min(4, list.length);
      const made: (WProps & { t: Texts })[] = [];
      for (let i = 0; i < n; i++) made.push(await propsOf(list[(start + i) % list.length]));
      const tl: { date: Date; props: WProps & { t: Texts } }[] = Array.from({ length: Math.max(n, 5) }, (_, d) => {
        const date = new Date();
        if (d) {
          date.setDate(date.getDate() + d);
          date.setHours(0, 1, 0, 0);
        }
        return { date, props: made[d % n] };
      });
      timeline = tl.map(({ date, props: { t: _t, ...props } }) => ({ date, props }));
      manifest.hedef = tl.map(({ date, props: p }) => ({
        at: date.getTime(), small: name(p.small), wide: name(p.wide), url: p.url, label: p.label,
        cap: p.t.cap, title: p.t.title, line: p.t.aff || widgetLine(date), next: p.t.next ? L('Sıradaki: ', 'Next: ') + p.t.next : '',
      }));
    } else if (today) { const { t: _t, ...p } = await propsOf(today); snap = p; }
    const panoProps: WProps = board
      ? { small: await keep(<BoardWidgetFrame board={board} />, 360, 380, 760), label: board.name, url: 'olsun://', empty }
      : { empty };
    if (board) manifest.pano = { small: name(panoProps.small), url: 'olsun://', label: board.name };
    widgetStatus.step = 'liste yazılıyor';
    if (Platform.OS === 'ios') {
      const mf = new File(dir, 'olsun-widget.json');
      if (mf.exists) mf.delete();
      mf.create();
      mf.write(JSON.stringify(manifest));
    }
    widgetStatus.step = 'widget yenileniyor';
    if (timeline) HedefWidget.updateTimeline(timeline);
    else HedefWidget.updateSnapshot(snap ?? { empty });
    PanoWidget.updateSnapshot(panoProps);
    // yerli widget'ların adı farklı (…Yerli); hepsini yenile
    try { ExpoWidgets.reloadAllWidgets(); } catch {}
    old.forEach((f) => { try { f.delete(); } catch {} });
    lastKey = key;
    widgetStatus.step = 'tamam';
    if (process.env.EXPO_PUBLIC_DENEME === '1') log('OLSUN widget tamam', dir.uri);
  } catch (e) {
    widgetStatus.error = String((e as Error)?.message ?? e).slice(0, 200);
    if (process.env.EXPO_PUBLIC_DENEME === '1') log('OLSUN widget HATA', String(e));
  }
  try {
    const d = new Directory(widgetsDirectory);
    const all = d.exists ? d.list() : [];
    widgetStatus.files = all.filter((f) => f.name.endsWith('.jpg')).length;
    widgetStatus.manifest = all.some((f) => f.name === 'olsun-widget.json');
  } catch {}
  busy = false;
  if (again) {
    again = false;
    syncWidgets();
  }
}
