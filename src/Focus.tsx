import { StatusBar } from 'expo-status-bar';
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { SlideFrame } from './frames';
import { L } from './i18n';
import { mediaUri } from './media';
import { playbackMode, playVoice, stopVoice, TRACKS, trackOf } from './sound';
import { setState, useStore } from './store';
import { TAPES } from './stickerData';
import { C, bgOf } from './theme';
import { inkFor } from './templates';
import type { Board, PhotoItem } from './types';
import { Btn, RoundBtn, T } from './ui';

export const FOCUS_SECONDS = 60;
export const SLIDE_SECONDS = 6;
const TAPE_IDS = Object.keys(TAPES);

/** 60 saniyeye yayılan slayt sırası */
export function slidesOf(board: Board, count = FOCUS_SECONDS / SLIDE_SECONDS): PhotoItem[] {
  const photos = board.items.filter((i): i is PhotoItem => i.type === 'photo');
  if (!photos.length) return [];
  return Array.from({ length: count }, (_, i) => photos[i % photos.length]);
}

export function Focus({ board, onClose, onVideo }: { board: Board; onClose: () => void; onVideo: () => void }) {
  useKeepAwake();
  const win = useWindowDimensions();
  const slides = useMemo(() => slidesOf(board), [board]);
  const music = useStore((s) => s.music);
  const [i, setI] = useState(0);
  const [on, setOn] = useState(true);
  const [end, setEnd] = useState(false);
  const still = useReducedMotion();
  const player = useRef<AudioPlayer | null>(null);
  const bar = useSharedValue(0);
  const w = Math.min(win.width, ((win.height - 70) * 9) / 16);

  useEffect(() => {
    playbackMode();
    const p = createAudioPlayer(trackOf(music).src);
    player.current = p;
    p.volume = 0.8;
    if (on) p.play();
    return () => {
      player.current = null;
      try { p.pause(); p.remove(); } catch {}
    };
    // müzik değişince yeniden kurulur
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [music]);
  useEffect(() => stopVoice, []);

  useEffect(() => {
    if (!on || end) {
      player.current?.pause();
      stopVoice();
      return;
    }
    player.current?.play();
    bar.value = withTiming((i + 1) / slides.length, { duration: SLIDE_SECONDS * 1000, easing: Easing.linear });
    const v = slides[i]?.goal?.voice;
    // kullanıcının kendi sesi çalarken müzik kısılır; her kayıt ilk turda bir kez çalınır
    const first = slides.findIndex((s) => s.id === slides[i].id) === i;
    if (v && first && player.current) {
      player.current.volume = 0.25;
      playVoice(mediaUri(v), () => { if (player.current) player.current.volume = 0.8; });
    }
    const timer = setTimeout(() => (i + 1 < slides.length ? setI(i + 1) : setEnd(true)), SLIDE_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [i, on, end, slides, bar]);

  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const restart = () => { bar.value = 0; setI(0); setEnd(false); setOn(true); player.current?.seekTo(0); };
  const ink = inkFor(board.bg);

  return (
    <Modal visible presentationStyle="overFullScreen" animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <StatusBar style="dark" />
      <SafeAreaProvider>
        <View style={{ flex: 1, backgroundColor: bgOf(board.bg).color, alignItems: 'center', justifyContent: 'center' }}>
          {!end && slides[i] && (
            <Pressable onPress={() => setOn(!on)} accessibilityRole="button" accessibilityLabel={on ? L('Duraklat', 'Pause') : L('Devam et', 'Resume')} style={{ width: w, height: (w * 16) / 9, marginTop: win.height < 720 ? 60 : 0 }}>
              <Animated.View key={i} entering={FadeIn.duration(900)} exiting={FadeOut.duration(900)} style={{ position: 'absolute' }}>
                <Drift still={still} odd={i % 2 === 1}><SlideFrame item={slides[i]} w={w} bg={board.bg} tape={TAPE_IDS[i % 5]} /></Drift>
              </Animated.View>
            </Pressable>
          )}
          {end && (
            <View style={{ padding: 28, gap: 12, alignItems: 'center', width: '100%', maxWidth: 420 }}>
              <T kind="hand" style={{ fontSize: 46, color: ink, textAlign: 'center' }}>{L('Şimdi küçük bir adım.', 'Now one small step.')}</T>
              <Btn label={L('Videosunu oluştur', 'Make the video')} icon="film" onPress={onVideo} style={{ alignSelf: 'stretch' }} />
              <Btn kind="light" label={L('Yeniden izle', 'Watch again')} icon="undo" onPress={restart} style={{ alignSelf: 'stretch' }} />
              <Btn kind="light" label={L('Panoma dön', 'Back to my board')} onPress={onClose} style={{ alignSelf: 'stretch' }} />
            </View>
          )}
          <SafeAreaView pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, top: 0, padding: 14, gap: 12 }}>
            {!end && <View style={{ height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,.55)', overflow: 'hidden' }}><Animated.View style={[{ height: 4, backgroundColor: C.coral }, barStyle]} /></View>}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }} pointerEvents="box-none">
              <RoundBtn icon="close" label={L('Kapat', 'Close')} onPress={onClose} />
              {!end && (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Btn kind="light" icon="music" label={L(trackOf(music).tr, trackOf(music).en)} style={{ minHeight: 44 }} onPress={() => setState({ music: TRACKS[(TRACKS.findIndex((t) => t.id === music) + 1) % TRACKS.length].id })} />
                  <RoundBtn icon={on ? 'pause' : 'play'} label={on ? L('Duraklat', 'Pause') : L('Devam et', 'Resume')} onPress={() => setOn(!on)} />
                </View>
              )}
            </View>
          </SafeAreaView>
        </View>
      </SafeAreaProvider>
    </Modal>
  );
}
function Drift({ children, odd, still }: { children: React.ReactNode; odd: boolean; still: boolean }) {
  const z = useSharedValue(odd ? 1.05 : 1);
  useEffect(() => {
    if (!still) z.value = withTiming(odd ? 1 : 1.05, { duration: (SLIDE_SECONDS + 1) * 1000, easing: Easing.linear });
  }, [odd, still, z]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: z.value }] }));
  return <Animated.View style={s}>{children}</Animated.View>;
}
