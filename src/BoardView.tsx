import { memo, type ReactNode } from 'react';
import { Image, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect, SvgXml } from 'react-native-svg';

import { L } from './i18n';
import { cellRect, FREE, LAYOUTS } from './layouts';
import { isScene, mediaUri, sceneId } from './media';
import { SCENES } from './scenes';
import { STICKERS, TAPES } from './stickerData';
import { progressOf, useStore } from './store';
import { bgOf, C, F, fontOf, shadow } from './theme';
import { BOARD_H, textHeight, type Board, type Item, type PhotoItem } from './types';

/** Fotoğraf ya da uygulama çizimi; kutuyu tamamen doldurur */
export const Picture = memo(function Picture({ src, style, radius = 0 }: { src: string; style?: StyleProp<ViewStyle>; radius?: number }) {
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: '#E7ECE2' }, style]}>
      {isScene(src) ? (
        <SvgXml xml={SCENES[sceneId(src)] ?? SCENES.deniz} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" />
      ) : (
        <Image source={{ uri: mediaUri(src) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      )}
    </View>
  );
});

/** Polaroid gibi "banyo olan" fotoğraf: ilerleme arttıkça rengi gelir */
export function Developing({ src, progress, style, radius }: { src: string; progress: number; style?: StyleProp<ViewStyle>; radius?: number }) {
  if (progress >= 1) return <Picture src={src} style={style} radius={radius} />;
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: '#DFE3D8' }, style]}>
      <View style={{ flex: 1, opacity: 0.5 + 0.5 * progress, filter: [{ saturate: 0.22 + 0.78 * progress }] }}>
        <Picture src={src} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

export function Stamp({ size, at }: { size: number; at?: number }) {
  return (
    <View
      style={{
        transform: [{ rotate: '-14deg' }],
        borderWidth: Math.max(1.5, size * 0.022),
        borderColor: C.danger,
        borderRadius: size * 0.05,
        paddingHorizontal: size * 0.06,
        paddingVertical: size * 0.02,
        backgroundColor: 'rgba(255,255,255,.88)',
        alignItems: 'center',
      }}
      accessibilityLabel={L('Gerçekleşti', 'Achieved')}
    >
      <Text allowFontScaling={false} style={{ fontFamily: F.black, color: C.danger, fontSize: size * 0.125 }}>
        {L('GERÇEKLEŞTİ', 'ACHIEVED')}
      </Text>
      {at && size > 120 ? (
        <Text allowFontScaling={false} style={{ fontFamily: F.bold, color: C.danger, fontSize: size * 0.06 }}>
          {new Date(at).toLocaleDateString()}
        </Text>
      ) : null}
    </View>
  );
}

export const TapeStrip = memo(function TapeStrip({ id, w, h }: { id: string; w: number; h: number }) {
  const t = TAPES[id] ?? TAPES.mercan;
  const n = Math.max(3, Math.round(w / (h * 0.55)));
  const s = w / n;
  const teeth = 5;
  // yırtık kenar
  let d = `M0 0`;
  for (let i = 0; i < teeth; i++) d += `L${h * 0.07} ${(h * (i + 0.5)) / teeth}L0 ${(h * (i + 1)) / teeth}`;
  d += `L${w} ${h}`;
  for (let i = teeth; i > 0; i--) d += `L${w - h * 0.07} ${(h * (i - 0.5)) / teeth}L${w} ${(h * (i - 1)) / teeth}`;
  d += 'Z';
  const marks: ReactNode[] = [];
  for (let i = 0; i < n; i++) {
    const x = s * (i + 0.5);
    if (t.kind === 'cizgi') marks.push(<Line key={i} x1={x - h * 0.2} y1={h} x2={x + h * 0.2} y2={0} stroke={t.ink} strokeWidth={h * 0.12} />);
    if (t.kind === 'puan') marks.push(<Circle key={i} cx={x} cy={i % 2 ? h * 0.3 : h * 0.7} r={h * 0.11} fill={t.ink} />);
    if (t.kind === 'kare') marks.push(<Rect key={i} x={i % 2 ? x - s / 2 : x - s / 2} y={i % 2 ? 0 : h / 2} width={s} height={h / 2} fill={t.ink} />);
    if (t.kind === 'zikzak') marks.push(<Path key={i} d={`M${x - s / 2} ${h * 0.68}L${x} ${h * 0.32}L${x + s / 2} ${h * 0.68}`} stroke={t.ink} strokeWidth={h * 0.1} fill="none" />);
    if (t.kind === 'kalp') marks.push(<Path key={i} transform={`translate(${x - h * 0.2} ${h * 0.28}) scale(${h * 0.02})`} d="M10 18C-2 10 1 1 6 2Q9 3 10 6Q11 3 14 2C19 1 22 10 10 18Z" fill={t.ink} />);
  }
  return (
    <Svg width={w} height={h} opacity={0.93}>
      <Path d={d} fill={t.base} />
      {marks}
    </Svg>
  );
});

function PhotoBody({ item, w, h, progress, hideStamp }: { item: PhotoItem; w: number; h: number; progress: number; hideStamp?: boolean }) {
  const done = item.goal?.achievedAt;
  const stamp = done && !hideStamp ? (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
      <Stamp size={Math.min(w, h * 1.1)} at={done} />
    </View>
  ) : null;
  if (item.frame === 'polaroid') {
    const p = w * 0.06;
    const cap = Math.max(0, h - (w - 2 * p) - p);
    const tall = cap < w * 0.1; // ızgara hücresinde alan dar olabilir
    return (
      <View style={[{ width: w, height: h, backgroundColor: '#fff', padding: p, paddingBottom: 0 }, shadow(1)]}>
        <Developing src={item.src} progress={progress} style={tall ? { width: w - 2 * p, height: h - p - w * 0.16 } : { width: w - 2 * p, height: Math.min(w - 2 * p, h - p - w * 0.16) }} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: F.hand, fontSize: w * 0.135, color: C.ink, lineHeight: w * 0.16, paddingHorizontal: w * 0.05 }}>
            {item.caption}
          </Text>
        </View>
        {stamp}
      </View>
    );
  }
  const print = item.frame === 'print';
  const inset = print ? w * 0.045 : 0;
  const r = item.frame === 'round' ? Math.min(w, h) * 0.14 : 0;
  return (
    <View style={[{ width: w, height: h, padding: inset, backgroundColor: print ? '#fff' : undefined, borderRadius: r }, print && shadow(1)]}>
      <Developing src={item.src} progress={progress} style={{ flex: 1 }} radius={r} />
      {item.caption ? (
        <View style={{ position: 'absolute', left: inset + w * 0.04, bottom: inset + w * 0.04, maxWidth: '88%', backgroundColor: '#fff', paddingHorizontal: Math.min(w, h) * 0.05, paddingVertical: 1 }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: F.hand, fontSize: Math.min(w * 0.135, h * 0.14), color: C.ink, paddingHorizontal: 2 }}>
            {item.caption}
          </Text>
        </View>
      ) : null}
      {stamp}
    </View>
  );
}

export function itemBox(item: Item, layout: string) {
  if (item.type === 'photo' && item.cell !== undefined && layout !== FREE) {
    const r = cellRect(layout, item.cell);
    if (r) return { ...r, rot: 0 };
  }
  if (item.type === 'text') return { cx: item.cx, cy: item.cy, w: item.w, h: textHeight(item.text, item.w, item.fs, fontOf(item.font).ratio), rot: item.rot };
  return { cx: item.cx, cy: item.cy, w: item.w, h: item.h, rot: item.rot };
}

/** Öğenin içi (konum hariç); W = pano genişliği (piksel) */
export const ItemBody = memo(function ItemBody({ item, layout, W, full, hideStamp }: { item: Item; layout: string; W: number; full?: boolean; hideStamp?: boolean }) {
  const effect = useStore((s) => s.developEffect);
  const b = itemBox(item, layout);
  const w = b.w * W;
  const h = b.h * W;
  if (item.type === 'photo') return <PhotoBody item={item} w={w} h={h} progress={full || !effect ? 1 : progressOf(item)} hideStamp={hideStamp} />;
  if (item.type === 'text') {
    const f = fontOf(item.font);
    const label = layout !== FREE; // ızgarada fotoğrafların üstünde okunsun diye beyaz etiket
    return (
      <View style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
        <Text allowFontScaling={false} style={[{ fontFamily: f.family, fontSize: item.fs * W, lineHeight: item.fs * W * 1.25, color: item.color, textAlign: 'center', maxWidth: w, paddingHorizontal: item.fs * W * 0.18 }, label && { backgroundColor: item.color === '#FFFFFF' ? C.ink : '#fff' }]}>
          {item.text}
        </Text>
      </View>
    );
  }
  if (item.type === 'sticker') return <SvgXml xml={STICKERS[item.sticker]?.xml ?? STICKERS.kalp.xml} width={w} height={h} />;
  return <TapeStrip id={item.tape} w={w} h={h} />;
});

export function place(item: Item, layout: string, W: number): ViewStyle {
  const b = itemBox(item, layout);
  return { position: 'absolute', left: (b.cx - b.w / 2) * W, top: (b.cy - b.h / 2) * W, width: b.w * W, height: b.h * W, transform: [{ rotate: `${b.rot}deg` }] };
}

export const BoardBg = memo(function BoardBg({ bg, w, h }: { bg: string; w: number; h: number }) {
  const b = bgOf(bg);
  const s = w / 18;
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, backgroundColor: b.color }}>
      {b.pattern ? (
        <Svg width={w} height={h}>
          <Defs>
            <Pattern id={`p-${bg}`} width={s} height={s} patternUnits="userSpaceOnUse">
              {b.pattern === 'puan' && <Circle cx={s / 2} cy={s / 2} r={s * 0.13} fill={b.ink} />}
              {b.pattern === 'kare' && <Path d={`M${s} 0H0V${s}`} stroke={b.ink} strokeWidth={1} fill="none" />}
              {b.pattern === 'cizgi' && <Path d={`M0 ${s / 2}H${s}`} stroke={b.ink} strokeWidth={1.2} fill="none" />}
            </Pattern>
          </Defs>
          <Rect width={w} height={h} fill={`url(#p-${bg})`} />
        </Svg>
      ) : null}
    </View>
  );
});

/** Panonun tamamı. onItem verilirse öğeler dokunulabilir olur. */
export const BoardView = memo(function BoardView({
  board,
  width,
  full,
  renderItem,
}: {
  board: Board;
  width: number;
  full?: boolean;
  renderItem?: (item: Item, node: ReactNode) => ReactNode;
}) {
  return (
    <View style={{ width, height: width * BOARD_H, overflow: 'hidden' }}>
      <BoardBg bg={board.bg} w={width} h={width * BOARD_H} />
      <EmptyCells board={board} width={width} quiet={full} />
      {board.items.map((it) => {
        const node = <ItemBody item={it} layout={board.layout} W={width} full={full} />;
        return (
          <View key={it.id} style={place(it, board.layout, width)} pointerEvents="box-none">
            {renderItem ? renderItem(it, node) : node}
          </View>
        );
      })}
    </View>
  );
});

export function EmptyCells({ board, width, quiet, onPress }: { board: Board; width: number; quiet?: boolean; onPress?: (cell: number) => void }) {
  if (board.layout === FREE || quiet) return null;
  const used = new Set(board.items.map((i) => (i.type === 'photo' ? i.cell : undefined)));
  return (
    <>
      {LAYOUTS[board.layout]?.map((_, i) => {
        if (used.has(i)) return null;
        const r = cellRect(board.layout, i)!;
        return (
          <View
            key={i}
            onStartShouldSetResponder={() => !!onPress}
            onResponderRelease={() => onPress?.(i)}
            accessibilityRole="button"
            accessibilityLabel={L('Fotoğraf ekle', 'Add photo')}
            style={{
              position: 'absolute', left: (r.cx - r.w / 2) * width, top: (r.cy - r.h / 2) * width, width: r.w * width, height: r.h * width,
              borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(36,56,43,.35)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,.35)',
            }}
          >
            <Text style={{ fontFamily: F.body, fontSize: 26, color: C.ink }}>+</Text>
          </View>
        );
      })}
    </>
  );
}
