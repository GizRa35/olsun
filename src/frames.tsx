import { Text, View } from 'react-native';

import { BoardBg, BoardView, Picture, Stamp, TapeStrip } from './BoardView';
import { L } from './i18n';
import { bgOf, C, F, shadow } from './theme';
import { inkFor } from './templates';
import { BOARD_H, type Board, type PhotoItem } from './types';

/** Dışa aktarılan karelerin tasarımı: hikâye, Pinterest, kare, duvar kâğıdı, video slaytı, widget */
export function Mark({ size, color = C.ink }: { size: number; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: size * 0.3 }}>
      <Text allowFontScaling={false} style={{ fontFamily: F.hand, fontSize: size * 1.5, lineHeight: size * 1.8, paddingRight: size * 0.2, color }}>olsun</Text>
      <Text allowFontScaling={false} style={{ fontFamily: F.bold, fontSize: size * 0.72, color }}>{L('hayal panosu', 'vision board')}</Text>
    </View>
  );
}

export type Format = 'story' | 'pin' | 'square' | 'wall';
export const FORMATS: Record<Format, { w: number; h: number; out: number }> = {
  story: { w: 360, h: 640, out: 1080 },
  pin: { w: 360, h: 540, out: 1000 },
  square: { w: 360, h: 360, out: 1080 },
  wall: { w: 360, h: 780, out: 1179 },
};

export function ShareFrame({ board, format, mark, scale = 1 }: { board: Board; format: Format; mark: boolean; scale?: number }) {
  const w = FORMATS[format].w * scale;
  const h = FORMATS[format].h * scale;
  const ink = inkFor(board.bg);
  const s = scale;
  if (format === 'pin') {
    return (
      <View style={{ width: w, height: h }}>
        <BoardView board={board} width={w} full />
        {mark && <View style={{ position: 'absolute', right: 10 * s, bottom: 8 * s, backgroundColor: 'rgba(255,255,255,.92)', paddingHorizontal: 9 * s, borderRadius: 4 * s }}><Mark size={11 * s} /></View>}
      </View>
    );
  }
  const bw = format === 'square' ? 212 * s : format === 'wall' ? 316 * s : 324 * s;
  const top = format === 'wall' ? 232 * s : format === 'square' ? 21 * s : 64 * s; // duvar kâğıdında saat için üst boşluk
  return (
    <View style={{ width: w, height: h, backgroundColor: bgOf(board.bg).color }}>
      <BoardBg bg={board.bg} w={w} h={h} />
      <View style={[{ position: 'absolute', left: (w - bw) / 2, top, width: bw, height: bw * BOARD_H }, format !== 'wall' && shadow(2)]}>
        <BoardView board={board} width={bw} full />
      </View>
      {mark && format !== 'square' && <View style={{ position: 'absolute', left: 0, right: 0, bottom: (format === 'wall' ? 40 : 30) * s, alignItems: 'center' }}><Mark size={13 * s} color={ink} /></View>}
      {mark && format === 'square' && <View style={{ position: 'absolute', right: 8 * s, bottom: 6 * s }}><Text allowFontScaling={false} style={{ fontFamily: F.hand, fontSize: 17 * s, color: ink }}>olsun</Text></View>}
    </View>
  );
}

/** Odak videosunun tek karesi */
export function SlideFrame({ item, w, tape, bg = 'adacayi' }: { item: PhotoItem; w: number; tape: string; bg?: string }) {
  const h = (w * 16) / 9;
  const p = w * 0.84;
  const ink = inkFor(bg);
  return (
    <View style={{ width: w, height: h }}>
      <BoardBg bg={bg} w={w} h={h} />
      <View style={[{ position: 'absolute', left: (w - p) / 2, top: h * 0.12, width: p, backgroundColor: '#fff', padding: p * 0.055, paddingBottom: 0, transform: [{ rotate: '-2deg' }] }, shadow(3)]}>
        <Picture src={item.src} style={{ width: '100%', aspectRatio: 0.92 }} />
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.hand, fontSize: p * 0.125, lineHeight: p * 0.19, paddingHorizontal: p * 0.04, textAlign: 'center', color: C.ink }}>{item.goal?.title || item.caption || ' '}</Text>
        {item.goal?.achievedAt ? <View style={{ position: 'absolute', left: 0, right: 0, top: '32%', alignItems: 'center' }}><Stamp size={p * 0.75} /></View> : null}
      </View>
      <View style={{ position: 'absolute', left: w * 0.33, top: h * 0.12 - w * 0.045, transform: [{ rotate: '-5deg' }] }}><TapeStrip id={tape} w={w * 0.34} h={w * 0.085} /></View>
      <View style={{ position: 'absolute', left: w * 0.08, right: w * 0.08, top: h * 0.72, bottom: h * 0.06, justifyContent: 'center' }}>
        <Text allowFontScaling={false} numberOfLines={4} adjustsFontSizeToFit style={{ fontFamily: F.hand, fontSize: w * 0.105, lineHeight: w * 0.125, paddingHorizontal: w * 0.03, textAlign: 'center', color: ink }}>{item.goal?.affirmation || item.caption}</Text>
      </View>
    </View>
  );
}
export function CoverFrame({ board, w, outro }: { board: Board; w: number; outro?: boolean }) {
  const s = w / 360;
  return outro ? <ShareFrame board={board} format="story" mark scale={s} /> : <ShareFrame board={board} format="story" mark={false} scale={s} />;
}

/** Widget görselleri: küçük (kare) ve geniş */
export function WidgetFrame({ item, next, wide }: { item: PhotoItem; next: string; wide?: boolean }) {
  const h = 340;
  const w = wide ? 728 : 340;
  const p = wide ? 250 : 292;
  const ph = wide ? 292 : 296;
  return (
    <View style={{ width: w, height: h }}>
      <BoardBg bg="adacayi" w={w} h={h} />
      <View style={[{ position: 'absolute', left: wide ? 34 : (w - p) / 2, top: wide ? 26 : 24, width: p, height: ph, backgroundColor: '#fff', padding: 13, paddingBottom: 0, transform: [{ rotate: '-3deg' }] }, shadow(2)]}>
        <Picture src={item.src} style={{ width: '100%', height: ph - 78 }} />
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.hand, fontSize: 40, lineHeight: 60, paddingHorizontal: 12, textAlign: 'center', color: C.ink }}>{item.caption || item.goal?.title}</Text>
      </View>
      <View style={{ position: 'absolute', left: wide ? 100 : 110, top: 8, transform: [{ rotate: '-6deg' }] }}><TapeStrip id="mercan" w={118} h={32} /></View>
      {wide && (
        <View style={{ position: 'absolute', left: 322, right: 30, top: 26, bottom: 26, justifyContent: 'center', gap: 14 }}>
          <Text allowFontScaling={false} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.hand, fontSize: 50, lineHeight: 54, color: C.ink }}>{item.goal?.affirmation || item.goal?.title}</Text>
          {next ? <Text allowFontScaling={false} numberOfLines={2} style={{ fontFamily: F.bold, fontSize: 25, lineHeight: 32, color: C.ink }}>{L('Sıradaki: ', 'Next: ') + next}</Text> : null}
        </View>
      )}
    </View>
  );
}
export function BoardWidgetFrame({ board }: { board: Board }) {
  return (
    <View style={{ width: 360, height: 380 }}>
      <BoardBg bg={board.bg} w={360} h={380} />
      <View style={{ position: 'absolute', left: (360 - 240) / 2, top: 10 }}><BoardView board={board} width={240} full /></View>
    </View>
  );
}
