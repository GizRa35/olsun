import { memo, type ReactNode } from 'react';
import { Image, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Line, Path, Pattern, Rect, SvgXml } from 'react-native-svg';

import { capOf, FRAMES } from './arrange';
import { useImageWait } from './imageWait';
import { L } from './i18n';
import { cellRect, FREE, LAYOUTS } from './layouts';
import { isScene, mediaUri, sceneId } from './media';
import { SCENES } from './scenes';
import { STICKERS, TAPES } from './stickerData';
import { progressOf, useStore } from './store';
import { bgOf, C, F, fontOf, shadow } from './theme';
import { BOARD_H, textHeight, type Board, type Frame, type Item, type PhotoItem } from './types';

export type Crop = { w: number; h: number; ar?: number; fx?: number; fy?: number; fz?: number };
/** Kullanıcının fotoğrafı ya da hazır fotoğraf; kutuyu tamamen doldurur. crop verilirse görünen kısım kaydırılabilir. */
export const Picture = memo(function Picture({ src, style, radius = 0, crop }: { src: string; style?: StyleProp<ViewStyle>; radius?: number; crop?: Crop }) {
  const loaded = useImageWait();
  let img: ImageStyle = { width: '100%', height: '100%' };
  if (crop?.ar) {
    const wide = crop.ar > crop.w / crop.h;
    const z = crop.fz ?? 1;
    const iw = (wide ? crop.h * crop.ar : crop.w) * z;
    const ih = (wide ? crop.h : crop.w / crop.ar) * z;
    img = { position: 'absolute', width: iw, height: ih, left: -(iw - crop.w) * (crop.fx ?? 0.5), top: -(ih - crop.h) * (crop.fy ?? 0.5) };
  }
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: '#E7ECE2' }, style]}>
      <Image source={isScene(src) ? (SCENES[sceneId(src)] ?? SCENES.deniz) : { uri: mediaUri(src) }} style={img} resizeMode="cover" fadeDuration={0} onLoad={loaded} onError={loaded} />
    </View>
  );
});

/** Polaroid gibi "banyo olan" fotoğraf: ilerleme arttıkça rengi gelir */
export function Developing({ src, progress, style, radius, crop }: { src: string; progress: number; style?: StyleProp<ViewStyle>; radius?: number; crop?: Crop }) {
  if (progress >= 1) return <Picture src={src} style={style} radius={radius} crop={crop} />;
  return (
    <View style={[{ overflow: 'hidden', borderRadius: radius, backgroundColor: '#DFE3D8' }, style]}>
      <View style={{ flex: 1, opacity: 0.5 + 0.5 * progress, filter: [{ saturate: 0.22 + 0.78 * progress }] }}>
        <Picture src={src} style={{ flex: 1 }} crop={crop} />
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

/** Kenarı tırtıklı pul ve yırtık kâğıt için yol */
function edgePath(w: number, h: number, kind: 'pul' | 'yirtik') {
  if (kind === 'pul') {
    const r = Math.min(w, h) * 0.024;
    const nx = Math.max(6, Math.round(w / (r * 3.6)));
    const ny = Math.max(6, Math.round(h / (r * 3.6)));
    const sx = w / nx;
    const sy = h / ny;
    let d = 'M0 0';
    for (let i = 0; i < nx; i++) d += `h${sx / 2 - r}a${r} ${r} 0 0 0 ${2 * r} 0h${sx / 2 - r}`;
    for (let i = 0; i < ny; i++) d += `v${sy / 2 - r}a${r} ${r} 0 0 0 0 ${2 * r}v${sy / 2 - r}`;
    for (let i = 0; i < nx; i++) d += `h${-(sx / 2 - r)}a${r} ${r} 0 0 0 ${-2 * r} 0h${-(sx / 2 - r)}`;
    for (let i = 0; i < ny; i++) d += `v${-(sy / 2 - r)}a${r} ${r} 0 0 0 0 ${-2 * r}v${-(sy / 2 - r)}`;
    return d + 'Z';
  }
  const amp = Math.min(w, h) * 0.022;
  const j = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1; // sabit "rastgele"
  const pts: string[] = [];
  const n = 16;
  for (let i = 0; i <= n; i++) pts.push(`${(w * i) / n} ${Math.abs(j(i + 1)) * amp}`);
  for (let i = 1; i <= n; i++) pts.push(`${w - Math.abs(j(i + 31)) * amp} ${(h * i) / n}`);
  for (let i = 1; i <= n; i++) pts.push(`${w - (w * i) / n} ${h - Math.abs(j(i + 67)) * amp * 1.4}`);
  for (let i = 1; i < n; i++) pts.push(`${Math.abs(j(i + 97)) * amp} ${h - (h * i) / n}`);
  return `M${pts.join('L')}Z`;
}

/** Çerçevenin fotoğraf altındaki kâğıdı */
const FrameBack = memo(function FrameBack({ frame, w, h }: { frame: Frame; w: number; h: number }) {
  if (frame === 'pul' || frame === 'yirtik') {
    const d = edgePath(w, h, frame);
    const o = Math.max(1, w * 0.012);
    return (
      <Svg width={w} height={h + o} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={d} fill="rgba(27,43,32,.2)" transform={`translate(0 ${o})`} />
        <Path d={d} fill={frame === 'pul' ? '#FFFFFF' : '#FBF7EC'} />
      </Svg>
    );
  }
  if (frame === 'film') {
    const n = Math.max(4, Math.round(h / (w * 0.115)));
    const s = h / n;
    const holes: ReactNode[] = [];
    for (let i = 0; i < n; i++) for (const x of [w * 0.035, w * 0.905]) holes.push(<Rect key={`${i}-${x}`} x={x} y={s * (i + 0.24)} width={w * 0.06} height={s * 0.52} rx={w * 0.012} fill="#F4F1E8" />);
    return <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}><Rect width={w} height={h} rx={w * 0.015} fill="#22252A" />{holes}</Svg>;
  }
  return null;
});
/** Fotoğrafın üstüne binen ayrıntılar */
const FrameFront = memo(function FrameFront({ frame, w, h }: { frame: Frame; w: number; h: number }) {
  if (frame === 'kose') {
    const c = w * 0.15;
    const m = w * 0.055;
    const tri = [`M${m} ${m}h${c}l${-c} ${c}z`, `M${w - m} ${m}v${c}l${-c} ${-c}z`, `M${m} ${h - m}v${-c}l${c} ${c}z`, `M${w - m} ${h - m}h${-c}l${c} ${-c}z`];
    return <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>{tri.map((d) => <Path key={d} d={d} fill="#5B4636" />)}</Svg>;
  }
  if (frame === 'altin') {
    const a = w * 0.022;
    const z = w * 0.07;
    return (
      <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }}>
        <Rect x={a} y={a} width={w - 2 * a} height={h - 2 * a} fill="none" stroke="#C6992F" strokeWidth={w * 0.022} />
        <Rect x={z} y={z} width={w - 2 * z} height={h - 2 * z} fill="none" stroke="#E2C26A" strokeWidth={Math.max(0.6, w * 0.007)} />
      </Svg>
    );
  }
  return null;
});

/** Fotoğraf + çerçeve + alt yazı. Yükseklik frameH ile verilirse fotoğraf kesilmez. */
export function FramedPhoto({ item, w, h, progress = 1, stampAt, caption = item.caption, e = 1 }: { item: Pick<PhotoItem, 'src' | 'frame' | 'ar' | 'fx' | 'fy' | 'fz' | 'cell'> & { caption: string }; w: number; h: number; progress?: number; stampAt?: number; caption?: string; e?: number }) {
  const frame = FRAMES[item.frame] ? item.frame : 'polaroid';
  const f = FRAMES[frame];
  const x = f.x * w;
  const t = f.t * w;
  const cell = item.cell !== undefined;
  const cap = frame === 'polaroid' && cell ? Math.max(w * 0.17, Math.min(w * 0.26, h * 0.2)) : capOf(frame, caption) * w; // dar hücrede yazı payı küçülür
  const pw = w - 2 * x;
  const ph = Math.max(1, h - t - cap);
  const r = frame === 'round' ? Math.min(w, h) * 0.14 : 0;
  const arch = frame === 'kemer';
  const solid = frame === 'polaroid' || frame === 'print' || frame === 'altin' || frame === 'kose' || arch;
  const outer: ViewStyle = arch ? { borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2 } : { borderRadius: r };
  const inner: ViewStyle = arch ? { borderTopLeftRadius: pw / 2, borderTopRightRadius: pw / 2 } : {};
  return (
    <View style={[{ width: w, height: h }, outer, solid && { backgroundColor: frame === 'kose' ? '#F1E7D3' : '#fff' }, (solid || frame === 'film') && shadow(e), frame === 'film' && { backgroundColor: '#22252A' }]}>
      <FrameBack frame={frame} w={w} h={h} />
      <Developing src={item.src} progress={progress} radius={arch ? undefined : r} crop={{ w: pw, h: ph, ar: item.ar, fx: item.fx, fy: item.fy, fz: item.fz }} style={[{ position: 'absolute', left: x, top: t, width: pw, height: ph }, inner]} />
      <FrameFront frame={frame} w={w} h={h} />
      {frame === 'polaroid' ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: cap, alignItems: 'center', justifyContent: 'center' }}>
          <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.hand, fontSize: w * 0.135, color: C.ink, lineHeight: w * 0.17, paddingHorizontal: w * 0.05 }}>{caption}</Text>
        </View>
      ) : caption ? (
        <View style={{ position: 'absolute', left: x + w * 0.04, bottom: cap + w * 0.04, maxWidth: '82%', backgroundColor: '#fff', paddingHorizontal: Math.min(w, h) * 0.05, paddingVertical: 1 }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: F.hand, fontSize: Math.min(w * 0.125, h * 0.14), color: C.ink, paddingHorizontal: 2 }}>{caption}</Text>
        </View>
      ) : null}
      {stampAt ? <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><Stamp size={Math.min(w, h * 1.1)} at={stampAt} /></View> : null}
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
  if (item.type === 'photo') return <FramedPhoto item={item} w={w} h={h} progress={full || !effect ? 1 : progressOf(item)} stampAt={hideStamp ? undefined : item.goal?.achievedAt} />;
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
  bleed,
  renderItem,
}: {
  board: Board;
  width: number;
  full?: boolean;
  bleed?: boolean; // zemin çizilmez, kenardan taşan öğeler kesilmez (hikâye ve duvar kâğıdı)
  renderItem?: (item: Item, node: ReactNode) => ReactNode;
}) {
  return (
    <View style={{ width, height: width * BOARD_H, overflow: bleed ? 'visible' : 'hidden' }}>
      {!bleed && <BoardBg bg={board.bg} w={width} h={width * BOARD_H} />}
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
