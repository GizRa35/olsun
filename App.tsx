import { AmaticSC_700Bold } from '@expo-google-fonts/amatic-sc/700Bold';
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold';
import { Caveat_700Bold } from '@expo-google-fonts/caveat/700Bold';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';
import { Figtree_800ExtraBold } from '@expo-google-fonts/figtree/800ExtraBold';
import { Pacifico_400Regular } from '@expo-google-fonts/pacifico/400Regular';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite/400Regular';
import { YoungSerif_400Regular } from '@expo-google-fonts/young-serif/400Regular';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform, Pressable, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { initAds } from './src/ads';
import { usedMedia } from './src/backup';
import { BoardTab } from './src/BoardTab';
import { CaptureHost } from './src/capture';
import { DoneTab } from './src/DoneTab';
import { Editor } from './src/Editor';
import { Focus } from './src/Focus';
import { GoalCard } from './src/GoalCard';
import { L } from './src/i18n';
import { Icon } from './src/icons';
import { cleanMedia, fixRatios } from './src/media';
import { onOpenGoal, reschedule } from './src/notify';
import { Onboarding } from './src/Onboarding';
import { Paywall } from './src/Paywall';
import { initPurchases, useHasPremium } from './src/premium';
import { SettingsTab } from './src/SettingsTab';
import { makeVideo, ShareSheet } from './src/ShareSheet';
import { getState, loadState, onChange, useStore } from './src/store';
import { C, F } from './src/theme';
import { runTour } from './src/deneme';
import { TodayTab } from './src/TodayTab';
import type { Board } from './src/types';
import { T, tap } from './src/ui';
import { syncWidgets } from './src/widgetSync';

SplashScreen.preventAutoHideAsync().catch(() => {});
type Tab = 'board' | 'today' | 'done' | 'settings';

export default function App() {
  const [fonts, fontErr] = useFonts({ AmaticSC_700Bold, BricolageGrotesque_800ExtraBold, Caveat_700Bold, Figtree_500Medium, Figtree_700Bold, Figtree_800ExtraBold, Pacifico_400Regular, SpecialElite_400Regular, YoungSerif_400Regular });
  const [loaded, setLoaded] = useState(false);
  const ready = loaded && (fonts || !!fontErr);
  const onboarded = useStore((s) => s.onboarded);
  const boards = useStore((s) => s.boards);
  const premium = useHasPremium();
  const [tab, setTab] = useState<Tab>('board');
  const [paywall, setPaywall] = useState(false);
  const [edit, setEdit] = useState<Board | null>(null);
  const [focus, setFocus] = useState<Board | null>(null);
  const [share, setShare] = useState<{ id: string; start: 'image' | 'video' } | null>(null);
  const [goal, setGoal] = useState<{ boardId: string; itemId: string } | null>(null);
  // Aynı anda iki tam ekran pencere açılamadığı için (iPhone), Pro ekranı öndeki kapanınca açılır
  const after = useRef<null | (() => void)>(null);
  const needPro = useCallback(() => {
    if (edit || share) {
      const back = edit ? () => setEdit(getState().boards.find((b) => b.id === edit.id) ?? null) : () => setShare(share);
      setEdit(null);
      setShare(null);
      after.current = back;
      setTimeout(() => setPaywall(true), 450);
    } else setPaywall(true);
  }, [edit, share]);
  const closePro = useCallback(() => {
    setPaywall(false);
    const back = after.current;
    after.current = null;
    if (back) setTimeout(back, 450);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let off = () => {};
    let offNotif = () => {};
    const openGoal = (boardId: string, itemId: string) => {
      const b = getState().boards.find((x) => x.id === boardId);
      if (!b?.items.some((i) => i.id === itemId)) return;
      setTab('board');
      setGoal({ boardId, itemId });
    };
    const handleUrl = (u?: string | null) => {
      const m = u?.match(/^olsun:\/\/hedef\/([a-z0-9]+)\/([a-z0-9]+)$/);
      if (m) openGoal(m[1], m[2]);
    };
    (async () => {
      await loadState();
      await fixRatios();
      const s = getState();
      cleanMedia(usedMedia(s));
      setLoaded(true);
      initPurchases();
      initAds();
      reschedule();
      setTimeout(syncWidgets, 1500);
      offNotif = onOpenGoal(openGoal);
      const first = await Linking.getInitialURL();
      handleUrl(first);
      if (process.env.EXPO_PUBLIC_DENEME === '1' && (Platform.OS === 'ios' || first?.includes('tur'))) {
        const b = () => getState().boards[0];
        runTour({ tab: setTab, goal: setGoal, edit: (on) => setEdit(on ? b() : null), focus: (on) => setFocus(on ? b() : null), share: (on) => setShare(on ? { id: b().id, start: 'image' } : null), video: () => makeVideo(b(), true, 60, { fit: true, seed: 0 }, () => {}) });
      }
      let sig = JSON.stringify([s.boards, s.focus]);
      // hedefler değişince bildirim ve widget birkaç saniye sonra yenilenir
      off = onChange(() => {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const next = JSON.stringify([getState().boards, getState().focus]);
          if (next === sig) return;
          sig = next;
          reschedule();
          syncWidgets();
        }, 4000);
      });
    })();
    const link = Linking.addEventListener('url', (e) => handleUrl(e.url));
    const app = AppState.addEventListener('change', (st) => {
      if (st === 'active' && getState().onboarded) syncWidgets();
    });
    return () => {
      clearTimeout(timer);
      off();
      offNotif();
      link.remove();
      app.remove();
    };
  }, []);
  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: C.felt }} />;
  const shared = share && boards.find((b) => b.id === share.id);
  const tabs: [Tab, string, string][] = [
    ['board', 'board', L('Panom', 'Board')],
    ['today', 'sun', L('Bugün', 'Today')],
    ['done', 'medal', L('Başarılarım', 'Achieved')],
    ['settings', 'gear', L('Ayarlar', 'Settings')],
  ];
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: C.felt }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <CaptureHost />
        {!onboarded ? (
          <Onboarding />
        ) : (
          <SafeAreaView style={{ flex: 1, backgroundColor: C.felt }} edges={['top', 'left', 'right']}>
            <View style={{ flex: 1 }}>
              {tab === 'board' && <BoardTab premium={premium} onNeedPro={needPro} onEdit={setEdit} onFocus={setFocus} onShare={(b) => setShare({ id: b.id, start: 'image' })} onOpen={(boardId, itemId) => setGoal({ boardId, itemId })} />}
              {tab === 'today' && <TodayTab onOpen={(boardId, itemId) => setGoal({ boardId, itemId })} onBoard={() => setTab('board')} />}
              {tab === 'done' && <DoneTab />}
              {tab === 'settings' && <SettingsTab premium={premium} onNeedPro={needPro} />}
            </View>
            <SafeAreaView edges={['bottom']} style={{ backgroundColor: '#fff' }}>
              <View style={{ flexDirection: 'row', maxWidth: 560, width: '100%', alignSelf: 'center' }} accessibilityRole="tablist">
                {tabs.map(([k, icon, label]) => {
                  const on = tab === k;
                  return (
                    <Pressable key={k} onPress={() => { tap(); setTab(k); }} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', paddingTop: 8, paddingBottom: 6, gap: 2, minHeight: 58 }}>
                      <View style={{ width: 52, height: 30, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.mustard : 'transparent', transform: [{ rotate: on ? '-3deg' : '0deg' }] }}><Icon name={icon} size={22} /></View>
                      <T kind="small" numberOfLines={1} style={{ fontSize: 12, lineHeight: 16, color: C.ink, fontFamily: on ? F.black : F.body }}>{label}</T>
                    </Pressable>
                  );
                })}
              </View>
            </SafeAreaView>
          </SafeAreaView>
        )}
        {edit && <Editor board={edit} premium={premium} onNeedPro={needPro} onClose={() => setEdit(null)} />}
        {goal && <GoalCard boardId={goal.boardId} itemId={goal.itemId} onClose={() => setGoal(null)} onShare={() => { const id = goal.boardId; setGoal(null); setTimeout(() => setShare({ id, start: 'image' }), 450); }} />}
        {focus && <Focus board={focus} onClose={() => setFocus(null)} onVideo={() => { const id = focus.id; setFocus(null); setTimeout(() => setShare({ id, start: 'video' }), 450); }} />}
        {shared && <ShareSheet key={share.start} board={shared} start={share.start} premium={premium} onNeedPro={needPro} onClose={() => setShare(null)} />}
        <Paywall visible={paywall} onClose={closePro} />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
