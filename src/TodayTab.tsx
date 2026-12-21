import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';

import { Developing, TapeStrip } from './BoardView';
import { L, locale, upper } from './i18n';
import { Icon } from './icons';
import { dayKey, markToday, openGoals, patchGoal, progressOf, setState, todaysGoal, useStore } from './store';
import { maybeAskReview } from './review';
import { C, F, shadow } from './theme';
import { Btn, cheer, T, tap } from './ui';

export function TodayTab({ onOpen, onBoard }: { onOpen: (boardId: string, itemId: string) => void; onBoard: () => void }) {
  const win = useWindowDimensions();
  const s = useStore((x) => x);
  const g = todaysGoal(s);
  const W = Math.min(win.width - 40, 440);
  const all = openGoals(s.boards);
  const next = g?.goal.steps.find((x) => !x.done);
  const change = () => {
    const i = all.findIndex((x) => x.item.id === g?.item.id);
    setState({ focus: { date: dayKey(), itemId: all[(i + 1) % all.length].item.id } });
  };
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return d; });
  const stepped = week.filter((d) => s.days.includes(dayKey(d))).length;

  return (
    <ScrollView contentContainerStyle={{ alignItems: 'center', paddingVertical: 14, paddingBottom: 30, gap: 18 }}>
      <View style={{ width: W }}>
        <T kind="hand" style={{ fontSize: 40, lineHeight: 44 }}>{now.toLocaleDateString(locale, { day: 'numeric', month: 'long', weekday: 'long' })}</T>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 12 }}>
          {week.map((d) => {
            const k = dayKey(d);
            const on = s.days.includes(k);
            const today = k === dayKey();
            return (
              <View key={k} style={{ alignItems: 'center', gap: 5 }} accessibilityLabel={`${d.toLocaleDateString(locale, { weekday: 'long' })}, ${on ? L('adım atıldı', 'step taken') : L('adım yok', 'no step')}`}>
                <View style={{ width: 38, height: 38, borderRadius: 6, backgroundColor: on ? C.ink : C.feltLight, alignItems: 'center', justifyContent: 'center', borderWidth: today ? 2.5 : 0, borderColor: C.coral }}>{on && <Icon name="check" size={20} color="#fff" stroke={3} />}</View>
                <Text style={{ fontFamily: today ? F.black : F.body, fontSize: 13, color: C.ink }} maxFontSizeMultiplier={1.2}>{upper(d.toLocaleDateString(locale, { weekday: 'short' }).slice(0, 2)).slice(0, 1) + d.toLocaleDateString(locale, { weekday: 'short' }).slice(1, 3)}</Text>
              </View>
            );
          })}
        </View>
        <T style={{ marginTop: 10 }}>{stepped ? L(`Bu hafta ${stepped} gün adım attın.`, `You took steps on ${stepped} ${stepped === 1 ? 'day' : 'days'} this week.`) : L('Bu haftanın ilk adımı seni bekliyor.', 'This week’s first step is waiting.')}</T>
      </View>

      {g ? (
        <>
          <Pressable onPress={() => { tap(); onOpen(g.board.id, g.item.id); }} accessibilityRole="button" accessibilityLabel={g.goal.title} style={[{ width: W, backgroundColor: '#fff', padding: 14, paddingBottom: 6, transform: [{ rotate: '-1.2deg' }], marginTop: 8 }, shadow(2)]}>
            <Developing src={g.item.src} progress={progressOf(g.item)} style={{ width: '100%', aspectRatio: Math.min(1.7, Math.max(0.8, g.item.ar ?? 1.15)) }} />
            <T kind="hand" style={{ fontSize: 34, lineHeight: 40, textAlign: 'center', marginTop: 8 }} numberOfLines={2}>{g.goal.title}</T>
            {g.goal.affirmation ? <T style={{ textAlign: 'center', color: C.ink2, paddingBottom: 8 }}>{g.goal.affirmation}</T> : null}
            <View style={{ position: 'absolute', top: -13, left: W * 0.34, transform: [{ rotate: '3deg' }] }}><TapeStrip id="hardal" w={W * 0.32} h={28} /></View>
          </Pressable>
          <View style={{ width: W, gap: 10 }}>
            {next ? (
              <Pressable
                accessibilityRole="checkbox" accessibilityState={{ checked: false }} accessibilityLabel={next.text}
                onPress={() => {
                  patchGoal(g.board.id, g.item.id, { steps: g.goal.steps.map((x) => (x.id === next.id ? { ...x, done: true, doneAt: Date.now() } : x)) });
                  setState({ focus: { date: dayKey(), itemId: g.item.id } });
                  markToday();
                  cheer();
                  maybeAskReview();
                }}
                style={{ backgroundColor: C.ink, borderRadius: 16, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}
              >
                <View style={{ width: 30, height: 30, borderRadius: 8, borderWidth: 2.5, borderColor: C.mustard }} />
                <View style={{ flex: 1 }}>
                  <T kind="small" style={{ color: C.feltLight }}>{L('Bugünün küçük adımı', 'Today’s small step')}</T>
                  <T kind="bold" style={{ color: '#fff', fontSize: 18, lineHeight: 24 }}>{next.text}</T>
                </View>
              </Pressable>
            ) : (
              <Btn icon={g.goal.steps.length ? 'medal' : 'plus'} label={g.goal.steps.length ? L('Bütün adımlar tamam. Gerçekleşti mi?', 'All steps done. Did it happen?') : L('İlk adımı yaz', 'Write the first step')} onPress={() => onOpen(g.board.id, g.item.id)} />
            )}
            {all.length > 1 && <Btn kind="light" icon="flip" label={L('Bugün başka hayale bak', 'Look at another dream')} onPress={change} />}
          </View>
        </>
      ) : (
        <View style={{ width: W, gap: 14, paddingVertical: 40 }}>
          <T kind="hand" style={{ textAlign: 'center' }}>{L('Panoda bekleyen bir hayal yok', 'No open dreams on your board')}</T>
          <Btn label={L('Panoma git', 'Go to my board')} onPress={onBoard} />
        </View>
      )}
    </ScrollView>
  );
}
