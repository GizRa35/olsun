import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { L } from './i18n';
import { dreams, getState, type GoalRef } from './store';

/** Hedeflerden üretilen küçük hatırlatmalar; tamamı telefonda planlanır, sunucu yoktur */
const web = Platform.OS === 'web';
if (!web) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

function textFor(g: GoalRef, n: number): { title: string; body: string } {
  const next = g.goal.steps.find((s) => !s.done)?.text;
  const t = g.goal.title;
  const all: { title: string; body: string }[] = [
    (g.goal as { photoOnly?: boolean }).photoOnly
      ? { title: t, body: L('Hayalini bir an düşün: bugün ona bir adım yaklaş. ✨', 'Picture your dream for a moment: take one step closer today. ✨') }
      : { title: t, body: L('Bu hedefin için bugün küçük bir adım attın mı?', 'Did you take a small step toward this today?') },
    ...(next ? [{ title: t, body: L(`Sıradaki adım: ${next}`, `Next step: ${next}`) }] : []),
    ...(g.goal.affirmation ? [{ title: t, body: g.goal.affirmation }] : []),
    ...(g.goal.why ? [{ title: L(`${t}: neden istiyordun?`, `${t}: why did you want it?`), body: g.goal.why.slice(0, 140) }] : []),
  ];
  return all[n % all.length];
}

export async function askPermission(): Promise<boolean> {
  if (web) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('hedef', { name: L('Hedef hatırlatmaları', 'Goal reminders'), importance: Notifications.AndroidImportance.DEFAULT });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Hatırlatmalar açılınca hemen görülsün diye birkaç saniye sonra tek bir örnek bildirim */
export async function sendSample(): Promise<void> {
  if (web) return;
  const goals = dreams(getState().boards);
  const g = goals[Math.floor(Math.random() * Math.max(1, goals.length))];
  const content = g
    ? textFor(g, 0)
    : { title: 'Olsun', body: L('Hatırlatmalar açık. Hayallerin gün içinde rastgele saatlerde karşına çıkacak.', 'Reminders are on. Your dreams will pop up at random times.') };
  await Notifications.scheduleNotificationAsync({
    content: { ...content, ...(g ? { data: { boardId: g.board.id, itemId: g.item.id } } : {}) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
  });
}

export async function notifStatus(): Promise<string> {
  if (web) return '';
  const p = await Notifications.getPermissionsAsync();
  const list = await Notifications.getAllScheduledNotificationsAsync();
  return `izin: ${p.granted ? 'var' : p.status}, planlı: ${list.length}`;
}

let running: Promise<void> | null = null;
/** Önümüzdeki 10 günü yeniden planlar (uygulama açılınca ve hedefler değişince) */
export function reschedule(): Promise<void> {
  if (web) return Promise.resolve();
  const prev = running ?? Promise.resolve();
  running = prev.then(plan).catch(() => {});
  return running;
}
async function plan() {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const { notif, boards } = getState();
  const goals = dreams(boards);
  if (!notif.on || !goals.length || !(await Notifications.getPermissionsAsync()).granted) return;
  const from = notif.from * 60;
  const span = Math.max(30, notif.to * 60 - from);
  let n = Math.floor(Math.random() * 12);
  for (let d = 0; d < 10; d++) {
    for (let k = 0; k < notif.perDay; k++) {
      // gün, eşit dilimlere bölünür; her dilimde rastgele bir an
      const min = from + (span / notif.perDay) * (k + Math.random());
      const at = new Date();
      at.setDate(at.getDate() + d);
      at.setHours(Math.floor(min / 60), Math.floor(min % 60), 0, 0);
      if (at.getTime() < Date.now() + 5 * 60000) continue;
      const g = goals[n % goals.length];
      const c = textFor(g, Math.floor(n / goals.length) + k + d);
      n++;
      await Notifications.scheduleNotificationAsync({
        content: { ...c, data: { boardId: g.board.id, itemId: g.item.id } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'hedef' },
      });
    }
  }
}

/** Bildirime dokununca ilgili hedefi açar */
export function onOpenGoal(cb: (boardId: string, itemId: string) => void) {
  if (web) return () => {};
  const handle = (r: Notifications.NotificationResponse | null) => {
    const d = r?.notification.request.content.data as { boardId?: string; itemId?: string } | undefined;
    if (d?.boardId && d.itemId) cb(d.boardId, d.itemId);
  };
  handle(Notifications.getLastNotificationResponse());
  Notifications.clearLastNotificationResponse();
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  return () => sub.remove();
}
