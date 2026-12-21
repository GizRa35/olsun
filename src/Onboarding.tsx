import { useEffect, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BoardView, Developing, Picture, TapeStrip } from './BoardView';
import { AREAS, GOALS } from './goals';
import { L, pick } from './i18n';
import { Icon } from './icons';
import { askPermission } from './notify';
import { emptyBoard, boardFromGoals } from './templates';
import { saveBoard, setState } from './store';
import { C, F, shadow } from './theme';
import type { Board } from './types';
import { Btn, T, tap } from './ui';

/** Soluk polaroid gözünün önünde renkleniyor */
function Hero({ size }: { size: number }) {
  const still = useReducedMotion();
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.value = withDelay(500, withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.quad) }));
  }, [still, v]);
  const s = useAnimatedStyle(() => ({ opacity: v.value }));
  return (
    <View style={{ width: size, height: size * 1.2, transform: [{ rotate: '-4deg' }] }}>
      <View style={[{ flex: 1, backgroundColor: '#fff', padding: size * 0.06 }, shadow(3)]}>
        <View style={{ height: size * 0.88 }}>
          <Developing src="scene:deniz" progress={0} style={{ position: 'absolute', width: '100%', height: '100%' }} />
          <Animated.View style={[{ position: 'absolute', width: '100%', height: '100%' }, s]}><Picture src="scene:deniz" style={{ flex: 1 }} /></Animated.View>
        </View>
        <T kind="hand" style={{ textAlign: 'center', fontSize: size * 0.14, lineHeight: size * 0.18 }}>{L('İtalya', 'Italy')}</T>
      </View>
      <View style={{ position: 'absolute', top: -size * 0.05, left: size * 0.32, transform: [{ rotate: '3deg' }] }}><TapeStrip id="mercan" w={size * 0.36} h={size * 0.09} /></View>
    </View>
  );
}

export function Onboarding() {
  const win = useWindowDimensions();
  const [step, setStep] = useState(0);
  const [sel, setSel] = useState<string[]>([]);
  const [board, setBoard] = useState<Board | null>(null);
  const col = Math.floor((Math.min(win.width, 520) - 40 - 24) / 3);
  const finish = async (remind: boolean) => {
    if (remind) {
      const ok = await askPermission().catch(() => false);
      setState((s) => ({ notif: { ...s.notif, on: ok } }));
    }
    setState({ onboarded: true });
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.felt }}>
      {step === 0 && (
        <View style={{ flex: 1, padding: 24, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Hero size={Math.min(win.width * 0.66, win.height * 0.34)} /></View>
          <T kind="hand" style={{ fontSize: 58, lineHeight: 58 }}>Olsun</T>
          <T kind="bold" style={{ fontSize: 15, letterSpacing: 0.4, marginTop: -6, color: C.coralInk }}>Vision Board 2027</T>
          <T style={{ fontSize: 18, lineHeight: 26, marginBottom: 22 }}>{L('Hayallerini panona as. Attığın her adımda fotoğrafların renklenir.', 'Pin your dreams to a board. With every step you take, the photos gain color.')}</T>
          <Btn label={L('Panomu yap', 'Make my board')} onPress={() => setStep(1)} />
        </View>
      )}
      {step === 1 && (
        <>
          <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
            <T kind="hand" style={{ fontSize: 40, lineHeight: 44 }}>{L('Bu yıl neler olsun?', 'What will this year hold?')}</T>
            <T style={{ marginBottom: 10 }}>{L('En çok 6 hayal seç. Sonra hepsini kendi fotoğraflarınla değiştirebilirsin.', 'Pick up to 6. You can swap in your own photos later.')}</T>
            {AREAS.map((a) => (
              <View key={a.id} style={{ marginTop: 14 }}>
                <T kind="bold" style={{ marginBottom: 8 }}>{pick(a.label)}</T>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                  {GOALS.filter((g) => g.area === a.id).map((g) => {
                    const on = sel.includes(g.id);
                    return (
                      <Pressable key={g.id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={pick(g.title)}
                        onPress={() => { tap(); setSel((x) => (on ? x.filter((i) => i !== g.id) : x.length < 6 ? [...x, g.id] : x)); }}
                        style={[{ width: col, backgroundColor: '#fff', padding: 6, paddingBottom: 0, opacity: !on && sel.length >= 6 ? 0.5 : 1 }, shadow(1)]}>
                        <Picture src={`scene:${g.scene}`} style={{ width: col - 12, height: col - 12 }} />
                        <T kind="hand" numberOfLines={1} style={{ fontSize: 20, lineHeight: 28, textAlign: 'center' }}>{pick(g.short)}</T>
                        {on && <View style={{ position: 'absolute', right: -6, top: -6, width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' }}><Icon name="check" size={16} color="#fff" stroke={3} /></View>}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </ScrollView>
          <View style={{ padding: 16, gap: 6, backgroundColor: C.felt, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
            {sel.length > 0 ? (
              <Btn label={L(`Panoya as (${sel.length})`, `Pin to my board (${sel.length})`)} onPress={() => { const b = boardFromGoals(sel); setBoard(b); setStep(2); }} />
            ) : (
              <Btn kind="light" label={L('Boş panoyla başla', 'Start with an empty board')} onPress={() => { const b = emptyBoard(); saveBoard(b); finish(false); }} />
            )}
          </View>
        </>
      )}
      {step === 2 && board && (
        <View style={{ flex: 1, padding: 20, alignItems: 'center', gap: 14 }}>
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <View style={shadow(3)}><BoardView board={board} width={Math.min(win.width - 90, (win.height - 330) / 1.5)} full /></View>
          </View>
          <T kind="hand" style={{ fontSize: 34, lineHeight: 38, textAlign: 'center' }}>{L('Panon hazır', 'Your board is ready')}</T>
          <T style={{ textAlign: 'center', maxWidth: 420 }}>{L('Günde bir kez, rastgele bir saatte bir hayalini hatırlatayım mı?', 'Shall I remind you of one dream a day, at a random hour?')}</T>
          <View style={{ alignSelf: 'stretch', gap: 8, maxWidth: 480, width: '100%', marginHorizontal: 'auto' }}>
            <Btn label={L('Hatırlat', 'Remind me')} icon="bell" onPress={() => { saveBoard(board); finish(true); }} />
            <Pressable onPress={() => { saveBoard(board); finish(false); }} style={{ padding: 12 }} accessibilityRole="button"><T style={{ textAlign: 'center', fontFamily: F.bold }}>{L('Şimdi değil', 'Not now')}</T></Pressable>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
