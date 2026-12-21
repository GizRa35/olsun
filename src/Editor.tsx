import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { arrange, FRAME_IDS, frameH, FRAMES, photoH } from './arrange';
import { BoardBg, EmptyCells, FramedPhoto, ItemBody, itemBox, TapeStrip } from './BoardView';
import { L, pick } from './i18n';
import { Icon } from './icons';
import { applyLayout, cellRect, FREE, LAYOUT_IDS, LAYOUTS, PRO_LAYOUTS } from './layouts';
import { PhotoPicker, type Picked } from './PhotoPicker';
import { STICKERS, TAPES } from './stickerData';
import { saveBoard, uid } from './store';
import { inkFor } from './templates';
import { BGS, BOARD_FONTS, C, F, TEXT_COLORS } from './theme';
import { BOARD_H, type Board, type Frame, type Item, type PhotoItem, type TextItem } from './types';
import { Btn, Chip, RoundBtn, T, tap } from './ui';

type Panel = null | 'sticker' | 'frame' | 'bg' | 'layout';
type Focal = { fx: number; fy: number; fz: number };
const focalOf = (i: Item): Focal => (i.type === 'photo' ? { fx: i.fx ?? 0.5, fy: i.fy ?? 0.5, fz: i.fz ?? 1 } : { fx: 0.5, fy: 0.5, fz: 1 });
type Geo = { cx: number; cy: number; scale: number; rot: number };

/** Sürüklenebilir, iki parmakla büyütülüp döndürülebilir öğe */
function EditItem({ item: saved, layout, W, selected, onSelect, onGeo, onFocal, onDelete }: { item: Item; layout: string; W: number; selected: boolean; onSelect: (id: string) => void; onGeo: (id: string, g: Geo) => void; onFocal: (id: string, f: Focal) => void; onDelete: (id: string) => void }) {
  // ızgarada fotoğraf sürüklenirken çerçeve sabit kalır, içindeki görünen kısım kayar
  const [live, setLive] = useState<Focal | null>(null);
  const item = live && saved.type === 'photo' ? { ...saved, ...live } : saved;
  const box = itemBox(saved, layout);
  const locked = item.type === 'photo' && item.cell !== undefined && layout !== FREE;
  const cx = useSharedValue(box.cx);
  const cy = useSharedValue(box.cy);
  const scale = useSharedValue(1);
  const rot = useSharedValue(box.rot);
  const s0 = useSharedValue({ cx: 0, cy: 0, scale: 1, rot: 0, d: 1, a: 0 });
  const id = item.id;

  useLayoutEffect(() => {
    cx.value = box.cx;
    cy.value = box.cy;
    rot.value = box.rot;
    scale.value = 1;
  }, [box.cx, box.cy, box.rot, box.w, box.h, cx, cy, rot, scale]);

  const start = useRef<Focal>({ fx: 0.5, fy: 0.5, fz: 1 });
  const now = useRef<Focal | null>(null);
  const base = useRef(saved);
  base.current = saved;
  const cropStart = useCallback(() => { start.current = now.current ?? focalOf(base.current); }, []);
  const cropMove = useCallback((dx: number, dy: number, dz: number) => {
    const p = base.current;
    if (p.type !== 'photo') return;
    const f = FRAMES[p.frame] ?? FRAMES.plain;
    const bw = box.w * W * (1 - 2 * f.x);
    const bh = Math.max(1, box.h * W - box.w * W * (f.t + f.b));
    const ar = p.ar ?? 1;
    const s = start.current;
    const fz = Math.min(3, Math.max(1, s.fz * dz));
    const iw = (ar > bw / bh ? bh * ar : bw) * fz;
    const ih = (ar > bw / bh ? bh : bw / ar) * fz;
    const at = (v: number, d: number, room: number) => (room < 1 ? 0.5 : Math.min(1, Math.max(0, v - d / room)));
    now.current = { fz, fx: at(s.fx, dx, iw - bw), fy: at(s.fy, dy, ih - bh) };
    setLive(now.current);
  }, [box.w, box.h, W]);
  const cropEnd = useCallback(() => { if (now.current) onFocal(id, now.current); }, [id, onFocal]);
  useLayoutEffect(() => { now.current = null; setLive(null); }, [saved]);

  const gesture = useMemo(() => {
    if (locked) {
      const drag = Gesture.Pan().averageTouches(true)
        .onStart(() => { scheduleOnRN(onSelect, id); scheduleOnRN(cropStart); })
        .onUpdate((e) => { scheduleOnRN(cropMove, e.translationX, e.translationY, 1); })
        .onEnd(() => { scheduleOnRN(cropEnd); });
      const zoom = Gesture.Pinch()
        .onStart(() => { scheduleOnRN(cropStart); })
        .onUpdate((e) => { scheduleOnRN(cropMove, 0, 0, e.scale); })
        .onEnd(() => { scheduleOnRN(cropEnd); });
      return Gesture.Race(zoom, drag, Gesture.Tap().maxDuration(400).onEnd(() => scheduleOnRN(onSelect, id)));
    }
    const commit = () => {
      'worklet';
      scheduleOnRN(onGeo, id, { cx: cx.value, cy: cy.value, scale: scale.value, rot: rot.value });
    };
    const pan = Gesture.Pan()
      .enabled(!locked)
      .averageTouches(true)
      .onStart(() => {
        s0.value = { ...s0.value, cx: cx.value, cy: cy.value };
        scheduleOnRN(onSelect, id);
      })
      .onUpdate((e) => {
        cx.value = Math.min(1.02, Math.max(-0.02, s0.value.cx + e.translationX / W));
        cy.value = Math.min(BOARD_H + 0.02, Math.max(-0.02, s0.value.cy + e.translationY / W));
      })
      .onEnd(commit);
    const pinch = Gesture.Pinch()
      .enabled(!locked)
      .onStart(() => {
        s0.value = { ...s0.value, scale: scale.value };
      })
      .onUpdate((e) => {
        scale.value = Math.min(4, Math.max(0.3, s0.value.scale * e.scale));
      })
      .onEnd(commit);
    const rotate = Gesture.Rotation()
      .enabled(!locked)
      .onStart(() => {
        s0.value = { ...s0.value, rot: rot.value };
      })
      .onUpdate((e) => {
        const r = s0.value.rot + (e.rotation * 180) / Math.PI;
        rot.value = Math.abs(r) < 2.5 ? 0 : r;
      })
      .onEnd(commit);
    const press = Gesture.Tap().maxDuration(400).onEnd(() => scheduleOnRN(onSelect, id));
    return Gesture.Race(Gesture.Simultaneous(pan, pinch, rotate), press);
  }, [id, locked, W, onGeo, onSelect, cropStart, cropMove, cropEnd, cx, cy, rot, scale, s0]);

  // Köşe tutamacı: tek parmakla büyüt + döndür
  const handle = useMemo(
    () =>
      Gesture.Pan()
        .minDistance(0)
        .onStart(() => {
          const hw = (box.w * W * scale.value) / 2;
          const hh = (box.h * W * scale.value) / 2;
          const r = (rot.value * Math.PI) / 180;
          const x = hw * Math.cos(r) - hh * Math.sin(r);
          const y = hw * Math.sin(r) + hh * Math.cos(r);
          s0.value = { cx: x, cy: y, scale: scale.value, rot: rot.value, d: Math.hypot(x, y), a: Math.atan2(y, x) };
        })
        .onUpdate((e) => {
          const x = s0.value.cx + e.translationX;
          const y = s0.value.cy + e.translationY;
          scale.value = Math.min(4, Math.max(0.3, (s0.value.scale * Math.hypot(x, y)) / s0.value.d));
          const r = s0.value.rot + ((Math.atan2(y, x) - s0.value.a) * 180) / Math.PI;
          rot.value = Math.abs(r) < 2.5 ? 0 : r;
        })
        .onEnd(() => scheduleOnRN(onGeo, id, { cx: cx.value, cy: cy.value, scale: scale.value, rot: rot.value })),
    [box.w, box.h, W, id, onGeo, cx, cy, rot, scale, s0],
  );

  const w = box.w * W;
  const h = box.h * W;
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: cx.value * W - w / 2 }, { translateY: cy.value * W - h / 2 }, { rotate: `${rot.value}deg` }, { scale: scale.value }] }));
  const inv = useAnimatedStyle(() => ({ transform: [{ scale: 1 / scale.value }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: w, height: h }, style]}>
      <GestureDetector gesture={gesture}>
        <View style={{ width: w, height: h }} hitSlop={h < 40 ? 12 : 0} collapsable={false}>
          <ItemBody item={item} layout={layout} W={W} full hideStamp={false} />
        </View>
      </GestureDetector>
      {selected && (
        <>
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { margin: -4, borderWidth: 2, borderColor: C.coral, borderStyle: 'dashed' }]} />
          <Animated.View style={[st.corner, { left: -18, top: -18 }, inv]}>
            <Pressable onPress={() => onDelete(id)} accessibilityRole="button" accessibilityLabel={L('Sil', 'Delete')} style={[st.knob, { backgroundColor: C.danger }]} hitSlop={8}>
              <Icon name="close" size={16} color="#fff" stroke={3} />
            </Pressable>
          </Animated.View>
          {!locked && (
            <GestureDetector gesture={handle}>
              <Animated.View style={[st.corner, { right: -18, bottom: -18 }, inv]} hitSlop={10} accessibilityLabel={L('Büyüt ve döndür', 'Resize and rotate')} collapsable={false}>
                <View style={st.knob}><Icon name="flip" size={16} color="#fff" stroke={2.5} /></View>
              </Animated.View>
            </GestureDetector>
          )}
        </>
      )}
    </Animated.View>
  );
}

/** Çerçeveler, seçilen fotoğrafın kendisi üzerinde gösterilir */
function FrameRow({ photo, current, premium, title, onPick }: { photo?: PhotoItem; current?: Frame; premium: boolean; title?: string; onPick: (f: Frame) => void }) {
  if (!photo) return <T kind="small" style={{ textAlign: 'center' }}>{L('Önce bir fotoğraf ekle', 'Add a photo first')}</T>;
  return (
    <View style={{ gap: 4 }}>
      {title ? <T kind="small" style={{ paddingHorizontal: 16 }}>{title}</T> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
        {FRAME_IDS.map((f) => {
          const k = frameH(f, photo.ar, 1, '');
          const w = Math.min(54, 60 / k);
          return (
            <Pressable key={f} onPress={() => { tap(); onPick(f); }} accessibilityRole="button" accessibilityLabel={`${L('Çerçeve', 'Frame')} ${pick(FRAMES[f].name)}`} accessibilityState={{ selected: current === f }}
              style={{ width: 76, alignItems: 'center', gap: 4, paddingVertical: 6, borderRadius: 12, backgroundColor: C.felt, borderWidth: 2.5, borderColor: current === f ? C.ink : C.felt }}>
              <View style={{ height: 64, justifyContent: 'center' }}><FramedPhoto item={{ ...photo, frame: f, cell: undefined, fx: undefined, fy: undefined, fz: undefined, caption: '' }} w={w} h={w * k} /></View>
              <T kind="small" numberOfLines={1} style={{ fontSize: 11, lineHeight: 14, color: C.ink, fontFamily: F.bold }}>{pick(FRAMES[f].name)}</T>
              {FRAMES[f].pro && !premium && <View style={st.lock}><Icon name="lock" size={12} color="#fff" stroke={2.5} /></View>}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function Editor({ board: initial, premium, onNeedPro, onClose }: { board: Board; premium: boolean; onNeedPro: () => void; onClose: () => void }) {
  const win = useWindowDimensions();
  const [area, setArea] = useState({ w: win.width, h: win.height - 260 });
  const W = Math.max(120, Math.min(area.w - 28, (area.h - 20) / BOARD_H));
  const [board, setBoard] = useState(initial);
  const [sel, setSel] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [picker, setPicker] = useState<null | { cell?: number; replace?: string }>(null);
  const [writing, setWriting] = useState<null | { id: string; text: string; caption: boolean }>(null);
  const history = useRef<Board[]>([]);
  const ref = useRef(board);
  ref.current = board;

  const commit = useCallback((fn: (b: Board) => Board) => {
    history.current = [...history.current, ref.current].slice(-40);
    const next = fn(ref.current);
    ref.current = next;
    setBoard(next);
    saveBoard(next); // her değişiklik kendiliğinden kaydedilir
  }, []);
  const undo = () => {
    const prev = history.current.pop();
    if (!prev) return;
    ref.current = prev;
    setBoard(prev);
    saveBoard(prev);
    setSel(null);
  };
  useEffect(() => saveBoard(initial), [initial]);

  const patch = useCallback((id: string, fn: (i: Item) => Item) => commit((b) => ({ ...b, items: b.items.map((i) => (i.id === id ? fn(i) : i)) })), [commit]);
  const onGeo = useCallback(
    (id: string, g: Geo) =>
      commit((b) => ({
        ...b,
        // kullanıcı bir fotoğrafı kendi yerleştirdiyse yeni eklenenler diğerlerini oynatmaz
        manual: b.manual || b.items.some((i) => i.id === id && i.type === 'photo'),
        items: b.items.map((i) => {
          if (i.id !== id) return i;
          const base = { cx: g.cx, cy: g.cy, rot: g.rot, w: i.w * g.scale, h: i.h * g.scale };
          return i.type === 'text' ? { ...i, ...base, fs: i.fs * g.scale } : ({ ...i, ...base } as Item);
        }),
      })),
    [commit],
  );
  const onFocal = useCallback((id: string, f: Focal) => patch(id, (i) => ({ ...i, ...f }) as Item), [patch]);
  const seed = useRef(0);
  const tidy = (mode: 'loose' | 'neat' = board.arr ?? 'loose') => {
    // aynı düğmeye yeniden basınca başka bir yerleşim gelir
    commit((b) => arrange(b, mode, seed.current++));
    setSel(null);
  };
  const onSelect = useCallback((id: string) => {
    setSel(id);
    setPanel(null);
  }, []);
  const remove = useCallback(
    (id: string) => {
      const it = ref.current.items.find((i) => i.id === id);
      const go = () => {
        commit((b) => ({ ...b, items: b.items.filter((i) => i.id !== id) }));
        setSel(null);
      };
      if (it?.type === 'photo' && it.goal?.steps.some((s) => s.done) && Platform.OS !== 'web') {
        Alert.alert(L('Hedefi de sileyim mi?', 'Delete the goal too?'), L('Bu fotoğrafın adımları ve notları da silinecek.', 'Its steps and notes will be deleted as well.'), [
          { text: L('Vazgeç', 'Cancel'), style: 'cancel' },
          { text: L('Sil', 'Delete'), style: 'destructive', onPress: go },
        ]);
      } else go();
    },
    [commit],
  );
  const add = (it: Item) => {
    commit((b) => ({ ...b, items: [...b.items, it] }));
    setSel(it.id);
  };
  const spot = () => {
    const n = board.items.length;
    return { cx: 0.5 + (((n * 37) % 20) - 10) / 100, cy: 0.75 + (((n * 53) % 24) - 12) / 100 };
  };

  const picked = (list: Picked[]) => {
    const target = picker;
    setPicker(null);
    const [p] = list;
    if (!p) return;
    if (target?.replace) {
      return patch(target.replace, (i) => {
        if (i.type !== 'photo') return i;
        const h = i.cell === undefined ? photoH({ ...i, ar: p.ar, caption: i.caption || p.caption }, i.w) : i.h;
        return { ...i, src: p.src, ar: p.ar, fx: undefined, fy: undefined, fz: undefined, h, credit: p.credit, caption: i.caption || p.caption };
      });
    }
    commit((b) => {
      const used = new Set(b.items.map((i) => (i.type === 'photo' ? i.cell : undefined)));
      const cells = b.layout === FREE ? [] : LAYOUTS[b.layout].map((_, i) => i).filter((i) => !used.has(i));
      if (target?.cell !== undefined) cells.sort((x, y) => Number(y === target.cell) - Number(x === target.cell));
      const count = b.items.filter((i) => i.type === 'photo').length;
      const fresh = list.map((q, k): PhotoItem => {
        const frame: Frame = b.layout === FREE ? 'polaroid' : 'plain';
        const w = list.length > 1 || count > 2 ? 0.36 : 0.44;
        const n = count + k;
        return {
          id: uid(), type: 'photo', src: q.src, ar: q.ar, credit: q.credit, caption: q.caption, frame, cell: b.layout === FREE ? undefined : cells[k],
          cx: 0.5 + (((n * 37) % 20) - 10) / 60, cy: 0.75 + (((n * 53) % 24) - 12) / 40, w, h: frameH(frame, q.ar, w, q.caption), rot: n % 2 ? 4 : -4,
        };
      });
      const next = { ...b, items: [...b.items, ...fresh] };
      // Düzende yer kalmadıysa ya da fotoğraflar henüz elle taşınmadıysa hepsi birlikte güzelce dizilir
      if (b.layout !== FREE) return fresh.some((x) => x.cell === undefined) ? arrange(next, 'neat') : next;
      return b.manual ? next : arrange(next, b.arr ?? 'loose');
    });
    setSel(null);
  };
  const framed = (i: PhotoItem, frame: Frame): PhotoItem => ({ ...i, frame, h: i.cell === undefined ? photoH({ ...i, frame }, i.w) : i.h });
  /** Seçili fotoğrafın, seçim yoksa bütün fotoğrafların çerçevesi değişir */
  const setFrame = (frame: Frame, all?: boolean) => {
    if (FRAMES[frame].pro && !premium) return onNeedPro();
    commit((b) => {
      const next = { ...b, items: b.items.map((i) => (i.type === 'photo' && (all || i.id === sel) ? framed(i, frame) : i)) };
      return all && b.layout === FREE && !b.manual ? arrange(next, b.arr ?? 'loose') : next;
    });
  };
  const setLayout = (to: string) => {
    if (PRO_LAYOUTS.includes(to) && !premium) return onNeedPro();
    const from = board.layout;
    if (from === to) return;
    const photos = board.items.filter((i): i is PhotoItem => i.type === 'photo');
    const cap = LAYOUTS[to]?.length ?? Infinity;
    if (photos.length > cap) {
      return Alert.alert(L('Bu düzene sığmıyor', 'Doesn’t fit this layout'), L(`Panonda ${photos.length} fotoğraf var, bu düzende ${cap} yer var.`, `Your board has ${photos.length} photos and this layout holds ${cap}.`));
    }
    const moved = new Map(applyLayout(photos, from, to).map((p) => [p.id, p]));
    if (to === FREE) return tidy('loose');
    commit((b) => ({
      ...b, layout: to,
      // ızgarada fotoğraflar altta kalır; boşta kalan bantlar kaldırılır (geri alınabilir)
      items: [...b.items.filter((i) => i.type === 'photo'), ...b.items.filter((i) => i.type === 'text' || i.type === 'sticker')].map((i) => {
        const m = moved.get(i.id);
        if (!m) return i;
        return { ...m, frame: m.frame === 'polaroid' ? 'plain' : m.frame, fx: undefined, fy: undefined, fz: undefined };
      }),
    }));
    setSel(null);
  };
  const order = (front: boolean) =>
    commit((b) => {
      const it = b.items.find((i) => i.id === sel)!;
      const rest = b.items.filter((i) => i.id !== sel);
      return { ...b, items: front ? [...rest, it] : [it, ...rest] };
    });
  const duplicate = () => {
    const it = board.items.find((i) => i.id === sel);
    if (it) add({ ...it, id: uid(), cx: it.cx + 0.06, cy: it.cy + 0.06, ...(it.type === 'photo' ? { cell: undefined, goal: undefined } : {}) } as Item);
  };

  const item = board.items.find((i) => i.id === sel);
  const photos = board.items.filter((i): i is PhotoItem => i.type === 'photo');
  const tools: [string, string, () => void][] = [
    ['photo', L('Fotoğraf', 'Photo'), () => setPicker({})],
    ['text', L('Yazı', 'Text'), () => {
      const t: TextItem = { id: uid(), type: 'text', text: L('Yaz bir şey', 'Write here'), font: 'el', color: inkFor(board.bg), fs: 0.1, cx: 0.5, cy: 0.75, w: 0.7, h: 0.13, rot: 0 };
      add(t);
      setWriting({ id: t.id, text: '', caption: false });
    }],
    ['frame', L('Çerçeve', 'Frame'), () => setPanel(panel === 'frame' ? null : 'frame')],
    ['sticker', L('Süsle', 'Decorate'), () => setPanel(panel === 'sticker' ? null : 'sticker')],
    ['bg', L('Zemin', 'Paper'), () => setPanel(panel === 'bg' ? null : 'bg')],
    ['layout', L('Düzen', 'Layout'), () => setPanel(panel === 'layout' ? null : 'layout')],
  ];
  const locked = (pro?: boolean) => !!pro && !premium;
  const Lock = () => <View style={st.lock}><Icon name="lock" size={12} color="#fff" stroke={2.5} /></View>;

  return (
    <Modal visible presentationStyle="overFullScreen" animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <StatusBar style="dark" />
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <SafeAreaView style={{ flex: 1, backgroundColor: C.feltLight }}>
            <View style={st.top}>
              <RoundBtn icon="undo" label={L('Geri al', 'Undo')} onPress={undo} size={42} color={history.current.length ? C.ink : '#A9BF9D'} />
              <TextInput
                value={board.name}
                onChangeText={(name) => { const b = { ...ref.current, name }; ref.current = b; setBoard(b); saveBoard(b); }}
                maxLength={40}
                accessibilityLabel={L('Pano adı', 'Board name')}
                style={st.name}
              />
              <Btn label={L('Bitti', 'Done')} onPress={onClose} style={{ minHeight: 42 }} />
            </View>
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }} onLayout={(e) => setArea({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
              {/* boş yere dokununca seçim kalkar; öğelerin kardeşi olduğu için onlara dokununca çalışmaz */}
              <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => { setSel(null); setPanel(null); }} />
              <View style={{ width: W, height: W * BOARD_H }} pointerEvents="box-none">
                <View pointerEvents="none" style={{ position: 'absolute', overflow: 'hidden', width: W, height: W * BOARD_H }}><BoardBg bg={board.bg} w={W} h={W * BOARD_H} /></View>
                <EmptyCells board={board} width={W} onPress={(cell) => setPicker({ cell })} />
                {board.items.map((i) => (
                  <EditItem key={i.id} item={i} layout={board.layout} W={W} selected={i.id === sel} onSelect={onSelect} onGeo={onGeo} onFocal={onFocal} onDelete={remove} />
                ))}
                {!board.items.length && board.layout === FREE && (
                  <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', padding: 24 }]}>
                    <T kind="hand" style={{ textAlign: 'center' }}>{L('İlk hayalini as', 'Pin your first dream')}</T>
                    <T style={{ textAlign: 'center' }}>{L('Aşağıdan bir fotoğraf ekle.', 'Add a photo below.')}</T>
                  </View>
                )}
              </View>
            </View>

            {photos.length > 1 && !item && (
              <View style={{ alignItems: 'center', paddingBottom: 10 }}>
                <Btn kind="ink" icon="wand" label={L('Güzelce diz', 'Arrange nicely')} onPress={() => tidy()} style={{ minHeight: 42, paddingHorizontal: 18 }} />
              </View>
            )}
            <View style={st.bottom}>
              {panel === 'sticker' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                  {Object.entries(TAPES).map(([id, t]) => (
                    <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${L('Bant', 'Tape')} ${id}`} style={[st.swatch, { width: 96, backgroundColor: '#fff' }]}
                      onPress={() => { tap(); if (locked(t.pro)) return onNeedPro(); add({ id: uid(), type: 'tape', tape: id, ...spot(), w: 0.26, h: 0.062, rot: -5 }); }}>
                      <TapeStrip id={id} w={76} h={20} />
                      {locked(t.pro) && <Lock />}
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              {panel === 'sticker' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                  {Object.entries(STICKERS).map(([id, s]) => (
                    <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${L('Çıkartma', 'Sticker')} ${id}`} style={[st.swatch, { backgroundColor: C.felt }]}
                      onPress={() => { tap(); if (locked(s.pro)) return onNeedPro(); add({ id: uid(), type: 'sticker', sticker: id, ...spot(), w: 0.18, h: 0.18, rot: 0 }); }}>
                      <SvgXml xml={s.xml} width={46} height={46} />
                      {locked(s.pro) && <Lock />}
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              {panel === 'frame' && <FrameRow photo={photos.find((p) => p.id === sel) ?? photos[0]} current={photos.find((p) => p.id === sel)?.frame} premium={premium} title={L('Bütün fotoğraflara uygulanır', 'Applies to every photo')} onPick={(f) => setFrame(f, true)} />}
              {panel === 'bg' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                  {BGS.map((b) => (
                    <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={`${L('Zemin', 'Paper')} ${b.id}`} accessibilityState={{ selected: board.bg === b.id }} style={[st.swatch, { overflow: 'hidden', borderWidth: 3, borderColor: board.bg === b.id ? C.ink : '#fff' }]}
                      onPress={() => { tap(); if (locked(b.pro)) return onNeedPro(); commit((x) => ({ ...x, bg: b.id })); }}>
                      <BoardBg bg={b.id} w={60} h={60} />
                      {locked(b.pro) && <Lock />}
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              {panel === 'layout' && photos.length > 0 && (
                <View style={{ gap: 6 }}>
                  <T kind="small" style={{ paddingHorizontal: 16 }}>{L('Benim yerime diz, fotoğraflar kesilmez', 'Arrange for me, no photo gets cut')}</T>
                  <View style={st.row}>
                    <Btn kind="light" icon="board" label={L('Dağınık', 'Scattered')} onPress={() => tidy('loose')} style={{ flex: 1, minHeight: 46, backgroundColor: C.feltLight }} />
                    <Btn kind="light" icon="layout" label={L('Düzgün', 'Neat')} onPress={() => tidy('neat')} style={{ flex: 1, minHeight: 46, backgroundColor: C.feltLight }} />
                  </View>
                  <T kind="small" style={{ paddingHorizontal: 16 }}>{L('Hazır ızgaralar', 'Ready grids')}</T>
                </View>
              )}
              {panel === 'layout' && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                  {LAYOUT_IDS.filter((id) => id !== FREE).map((id) => (
                    <Pressable key={id} accessibilityRole="button" accessibilityLabel={`${L('Düzen', 'Layout')} ${id}`} accessibilityState={{ selected: board.layout === id }} onPress={() => { tap(); setLayout(id); }}
                      style={[st.swatch, { width: 48, height: 68, backgroundColor: '#fff', borderWidth: 2, borderColor: board.layout === id ? C.ink : '#fff' }]}>
                      {LAYOUTS[id].map((_, k) => { const r = cellRect(id, k)!; const s = 40; return <View key={k} style={{ position: 'absolute', left: 2 + (r.cx - r.w / 2) * s, top: 2 + (r.cy - r.h / 2) * s, width: r.w * s, height: r.h * s, backgroundColor: C.feltDeep }} />; })}
                      {locked(PRO_LAYOUTS.includes(id)) && <Lock />}
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              {item && !panel && (
                <View style={{ gap: 8 }}>
                  {item.type === 'photo' && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                      <Chip label={L('Değiştir', 'Replace')} onPress={() => setPicker({ replace: item.id })} />
                      <Chip label={L('Alt yazı', 'Caption')} onPress={() => setWriting({ id: item.id, text: item.caption, caption: true })} />
                      <Chip label={L('Çerçeveyi hepsine uygula', 'Use this frame on all')} onPress={() => setFrame(item.frame, true)} />
                    </ScrollView>
                  )}
                  {item.type === 'photo' && item.cell !== undefined && <T kind="small" style={{ textAlign: 'center' }}>{L('Fotoğrafı sürükleyip kaydır, iki parmakla yakınlaştır', 'Drag to move the photo, pinch to zoom')}</T>}
                  {item.type === 'photo' && <FrameRow photo={item} current={item.frame} premium={premium} onPick={(f) => setFrame(f)} />}
                  {item.type === 'text' && (
                    <>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                        <Chip label={L('Düzenle', 'Edit')} onPress={() => setWriting({ id: item.id, text: item.text, caption: false })} />
                        {BOARD_FONTS.map((f) => (
                          <Pressable key={f.id} accessibilityRole="button" accessibilityState={{ selected: item.font === f.id }} onPress={() => { tap(); if (locked(f.pro)) return onNeedPro(); patch(item.id, (i) => ({ ...i, font: f.id }) as Item); }}
                            style={[st.font, item.font === f.id && { borderColor: C.ink }]}>
                            <T style={{ fontFamily: f.family, fontSize: 18, lineHeight: 26 }}>{L(f.name, ({ el: 'Handwritten', sade: 'Clean', serif: 'Bookish', firca: 'Brush', afis: 'Poster', daktilo: 'Typewriter', modern: 'Modern' } as Record<string, string>)[f.id])}</T>
                            {locked(f.pro) && <Icon name="lock" size={13} color={C.ink2} />}
                          </Pressable>
                        ))}
                      </ScrollView>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.row}>
                        {TEXT_COLORS.map((c) => (
                          <Pressable key={c} accessibilityRole="button" accessibilityLabel={`${L('Renk', 'Color')} ${c}`} onPress={() => { tap(); patch(item.id, (i) => ({ ...i, color: c }) as Item); }}
                            style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c, borderWidth: 3, borderColor: item.color === c ? C.coral : '#DDE5D7' }} />
                        ))}
                      </ScrollView>
                    </>
                  )}
                  <View style={[st.row, { justifyContent: 'center', gap: 14 }]}>
                    <RoundBtn icon="front" label={L('Öne getir', 'Bring to front')} onPress={() => order(true)} bg={C.feltLight} />
                    <RoundBtn icon="back" label={L('Arkaya gönder', 'Send to back')} onPress={() => order(false)} bg={C.feltLight} />
                    <RoundBtn icon="copy" label={L('Çoğalt', 'Duplicate')} onPress={duplicate} bg={C.feltLight} />
                    <RoundBtn icon="trash" label={L('Sil', 'Delete')} onPress={() => remove(item.id)} bg={C.feltLight} color={C.danger} />
                  </View>
                </View>
              )}
              <View style={st.tools}>
                {tools.map(([icon, label, fn]) => (
                  <Pressable key={icon} onPress={() => { tap(); if (icon === 'photo' || icon === 'text') setPanel(null); else setSel(null); fn(); }} style={st.tool} accessibilityRole="button" accessibilityLabel={label}>
                    <View style={[st.toolIcon, panel === icon && { backgroundColor: C.mustard }]}><Icon name={icon} size={22} /></View>
                    <T kind="small" style={{ fontSize: 11.5, lineHeight: 15, color: C.ink, fontFamily: F.bold }} numberOfLines={1}>{label}</T>
                  </Pressable>
                ))}
              </View>
            </View>
            <PhotoPicker visible={!!picker} multi={!picker?.replace} onClose={() => setPicker(null)} onPick={picked} />
            {writing && (
              <View style={st.write}>
                <View style={{ width: '100%', maxWidth: 460, backgroundColor: '#fff', padding: 18, borderRadius: 18, gap: 12 }}>
                  <TextInput
                    autoFocus multiline={!writing.caption} value={writing.text} maxLength={writing.caption ? 22 : 160}
                    onChangeText={(text) => setWriting({ ...writing, text })}
                    placeholder={writing.caption ? L('Kısa bir ad', 'A short name') : L('İçinden geçeni yaz', 'Write what you feel')}
                    placeholderTextColor={C.ink2}
                    style={{ fontFamily: F.hand, fontSize: 26, color: C.ink, minHeight: writing.caption ? 50 : 110, textAlignVertical: 'top', borderBottomWidth: 2, borderColor: C.paperLine }}
                  />
                  <Btn label={L('Tamam', 'OK')} onPress={() => {
                    const { id, text, caption } = writing;
                    setWriting(null);
                    if (caption) patch(id, (i) => (i.type !== 'photo' ? i : { ...i, caption: text.trim(), h: i.cell === undefined ? photoH({ ...i, caption: text.trim() }, i.w) : i.h }));
                    else if (text.trim()) patch(id, (i) => ({ ...i, text: text.trim() }) as Item);
                  }} />
                </View>
              </View>
            )}
          </SafeAreaView>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </Modal>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 8 },
  name: { flex: 1, minWidth: 0, textAlign: 'center', fontFamily: F.hand, fontSize: 25, color: C.ink, paddingVertical: 4 },
  corner: { position: 'absolute', width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  knob: { width: 28, height: 28, borderRadius: 14, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#fff' },
  bottom: { backgroundColor: '#fff', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 12, paddingBottom: 6, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  swatch: { width: 60, height: 60, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: 3, top: 3, width: 20, height: 20, borderRadius: 10, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  font: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 2, borderColor: '#DDE5D7' },
  tools: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 6 },
  tool: { alignItems: 'center', gap: 2, flex: 1, minHeight: 54 },
  toolIcon: { width: 46, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  write: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(36,56,43,.55)', alignItems: 'center', justifyContent: 'flex-start', paddingTop: 90, paddingHorizontal: 18 },
});
