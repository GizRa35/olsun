import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { arrange, frameH, type Area } from './arrange';
import { BoardBg, BoardView, FramedPhoto, Picture, TapeStrip } from './BoardView';
import { L } from './i18n';
import { FREE } from './layouts';
import { bgOf, C, F, shadow } from './theme';
import { inkFor } from './templates';
import { type Board, type PhotoItem } from './types';

/** Dışa aktarılan karelerin tasarımı: hikâye, Pinterest, kare, duvar kâğıdı, video slaytı, widget */
export function Mark({ size, color = C.ink }: { size: number; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: size * 0.3 }}>
      <Text allowFontScaling={false} style={{ fontFamily: F.hand, fontSize: size * 1.5, lineHeight: size * 1.8, paddingRight: size * 0.2, color }}>olsun</Text>
      <Text allowFontScaling={false} style={{ fontFamily: F.bold, fontSize: size * 0.72, color }}>vision board</Text>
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

/** Her biçimde fotoğrafların kaplayacağı alan (genişliğe oranlı); duvar kâğıdında saat ve alttaki düğmeler boş kalır */
const AREAS: Record<Format, (mark: boolean) => Area> = {
  story: (m) => ({ H: 640 / 360, top: 0.12, bottom: m ? 1.6 : 1.68 }),
  pin: (m) => ({ H: 1.5, top: 0.05, bottom: m ? 1.4 : 1.455 }),
  square: (m) => ({ H: 1, top: 0.04, bottom: m ? 0.91 : 0.96 }),
  wall: (m) => ({ H: 780 / 360, top: 0.6, bottom: m ? 1.86 : 1.92 }),
};
/** Panoyu dışa aktarılan ekranın boyuna göre yeniden dizer */
export const fitBoard = (b: Board, format: Format, mark: boolean, seed = 0) => arrange(b, b.arr ?? (b.layout === FREE ? 'loose' : 'neat'), seed, AREAS[format](mark));

/** fit: fotoğraflar bu ekrana göre dizilir; değilse pano olduğu gibi ortaya konur */
export function ShareFrame({ board, format, mark, scale = 1, fit = true, seed = 0, preview }: { board: Board; format: Format; mark: boolean; scale?: number; fit?: boolean; seed?: number; preview?: boolean }) {
  const w = FORMATS[format].w * scale;
  const h = FORMATS[format].h * scale;
  const ink = inkFor(board.bg);
  const s = scale;
  const shown = useMemo(() => (fit ? fitBoard(board, format, mark, seed) : board), [board, format, mark, fit, seed]);
  const bw = fit || format === 'pin' ? w : format === 'square' ? 230 * s : format === 'wall' ? 332 * s : 346 * s;
  const top = fit || format === 'pin' ? 0 : format === 'wall' ? 214 * s : format === 'square' ? 8 * s : 48 * s;
  return (
    <View style={{ width: w, height: h, overflow: 'hidden', backgroundColor: bgOf(board.bg).color }}>
      <BoardBg bg={board.bg} w={w} h={h} />
      <View style={{ position: 'absolute', left: (w - bw) / 2, top }}>
        <BoardView board={shown} width={bw} full bleed />
      </View>
      {mark && <View style={{ position: 'absolute', left: 0, right: 0, bottom: (format === 'wall' ? 74 : format === 'story' ? 26 : 6) * s, alignItems: 'center' }}><Mark size={(format === 'square' ? 10 : 12) * s} color={ink} /></View>}
      {preview && format === 'wall' && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 62 * s, alignItems: 'center', opacity: 0.75 }}>
          <Text allowFontScaling={false} style={{ fontFamily: F.bold, fontSize: 92 * s, lineHeight: 100 * s, color: ink }}>9:41</Text>
        </View>
      )}
    </View>
  );
}

/** Odak videosunun tek karesi */
export function SlideFrame({ item, w, tape, bg = 'adacayi' }: { item: PhotoItem; w: number; tape: string; bg?: string }) {
  const h = (w * 16) / 9;
  const ink = inkFor(bg);
  const frame = item.frame === 'plain' ? 'print' : item.frame;
  // çerçeve fotoğrafın oranına uyar: yatay fotoğraf genişler, dikey fotoğraf uzar, hiçbiri kesilmez
  const k = frameH(frame, item.ar, 1);
  const pw = Math.min(w * 0.86, (h * 0.57) / k);
  const ph = pw * k;
  const top = h * 0.11 + (h * 0.57 - ph) / 2;
  const title = item.goal?.title || item.caption;
  const inside = frame === 'polaroid';
  return (
    <View style={{ width: w, height: h }}>
      <BoardBg bg={bg} w={w} h={h} />
      <View style={{ position: 'absolute', left: (w - pw) / 2, top, transform: [{ rotate: '-2deg' }] }}>
        <FramedPhoto item={{ ...item, cell: undefined, fx: undefined, fy: undefined, fz: undefined, frame }} w={pw} h={ph} caption={inside ? title || ' ' : ''} stampAt={item.goal?.achievedAt} e={3} />
      </View>
      <View style={{ position: 'absolute', left: w * 0.33, top: top - w * 0.042, transform: [{ rotate: '-5deg' }] }}><TapeStrip id={tape} w={w * 0.34} h={w * 0.085} /></View>
      <View style={{ position: 'absolute', left: w * 0.08, right: w * 0.08, top: h * 0.71, bottom: h * 0.05, justifyContent: 'center', gap: w * 0.02 }}>
        {!inside && title ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: F.bold, fontSize: w * 0.055, textAlign: 'center', color: ink }}>{title}</Text> : null}
        <Text allowFontScaling={false} numberOfLines={inside ? 4 : 3} adjustsFontSizeToFit style={{ fontFamily: F.hand, fontSize: w * 0.105, lineHeight: w * 0.125, paddingHorizontal: w * 0.03, textAlign: 'center', color: ink }}>{item.goal?.affirmation || (inside ? item.caption : '')}</Text>
      </View>
    </View>
  );
}
export function CoverFrame({ board, w, outro, fit, seed }: { board: Board; w: number; outro?: boolean; fit?: boolean; seed?: number }) {
  const s = w / 360;
  return outro ? <ShareFrame board={board} format="story" mark scale={s} fit={fit} seed={seed} /> : <ShareFrame board={board} format="story" mark={false} scale={s} fit={fit} seed={seed} />;
}

/** Widget görselleri: küçük (kare) ve geniş */
const WIDGET_LINES: [string, string][] = [
  ['Bugün ona bir adım daha yaklaş.', 'Take one more step toward it today.'],
  ['Olacak, çünkü sen istiyorsun.', 'It will happen, because you want it.'],
  ['Hayal et. İnan. Başar.', 'Dream it. Believe it. Do it.'],
  ['Küçük adımlar, büyük hayaller.', 'Small steps, big dreams.'],
  ['Hak ediyorsun. Yolundasın.', 'You deserve it. You’re on your way.'],
  ['Bugün, hayaline bir gün daha yakınsın.', 'Today you’re one day closer.'],
  ['Gözünü ondan ayırma.', 'Keep your eyes on it.'],
];
/** iPhone widget'ı için yalnız polaroid (yazılar widget'ta iPhone'un kendisi tarafından yazılır) */
export function PolaroidFrame({ item }: { item: PhotoItem }) {
  const w = 340, h = 340;
  const ar = item.ar ?? 1;
  const iw = Math.max(150, Math.min(250, 250 * ar));
  const ih = Math.min(250, Math.max(160, iw / ar));
  const p = iw + 26;
  const ph = ih + 50;
  return (
    <View style={{ width: w, height: h }}>
      <BoardBg bg="adacayi" w={w} h={h} />
      <View style={[{ position: 'absolute', left: (w - p) / 2, top: (h - ph) / 2 + 4, width: p, height: ph, backgroundColor: '#fff', padding: 13, transform: [{ rotate: '-3deg' }] }, shadow(2)]}>
        <Picture src={item.src} style={{ width: iw, height: ih }} />
      </View>
      <View style={{ position: 'absolute', left: w / 2 - 59, top: (h - ph) / 2 - 10, transform: [{ rotate: '-6deg' }] }}><TapeStrip id="mercan" w={118} h={32} /></View>
    </View>
  );
}
export const widgetLine = (d: Date) => L(...WIDGET_LINES[Math.floor(new Date(d).setHours(12) / 86400000) % WIDGET_LINES.length]);
export function WidgetFrame({ item, next, wide, title, line }: { item: PhotoItem; next: string; wide?: boolean; title?: string; line?: string }) {
  const day = Math.floor(new Date().setHours(12) / 86400000);
  const cap = item.caption || item.goal?.title || title || '';
  const big = item.goal?.affirmation || line || L(...WIDGET_LINES[day % WIDGET_LINES.length]);
  const head = new Date().toLocaleDateString(L('tr-TR', 'en-US'), { day: 'numeric', month: 'long' });
  const h = 340;
  const w = wide ? 728 : 340;
  const max = wide ? 224 : 266;
  const ar = item.ar ?? 1;
  const iw = Math.max(140, Math.min(max, 218 * ar));
  const ih = Math.min(218, Math.max(150, iw / ar));
  const p = iw + 26;
  const ph = ih + 78;
  return (
    <View style={{ width: w, height: h }}>
      <BoardBg bg="adacayi" w={w} h={h} />
      <View style={[{ position: 'absolute', left: wide ? 34 + (250 - p) / 2 : (w - p) / 2, top: (wide ? 26 : 24) + (218 - ih) / 2, width: p, height: ph, backgroundColor: '#fff', padding: 13, paddingBottom: 0, transform: [{ rotate: '-3deg' }] }, shadow(2)]}>
        <Picture src={item.src} style={{ width: iw, height: ih }} />
        <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.hand, fontSize: 40, lineHeight: 60, paddingHorizontal: 12, textAlign: 'center', color: C.ink }}>{cap}</Text>
      </View>
      <View style={{ position: 'absolute', left: wide ? 100 : 110, top: 8 + (218 - ih) / 2, transform: [{ rotate: '-6deg' }] }}><TapeStrip id="mercan" w={118} h={32} /></View>
      {wide && (
        <View style={{ position: 'absolute', left: 322, right: 30, top: 26, bottom: 26, justifyContent: 'center', gap: 12 }}>
          <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: F.bold, fontSize: 20, letterSpacing: 1.5, color: C.ink, opacity: 0.55 }}>{L('BUGÜNÜN HAYALİ', 'TODAY’S DREAM')} · {head}</Text>
          {!!(title && title !== cap) && <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.bold, fontSize: 30, color: C.ink }}>{title}</Text>}
          <Text allowFontScaling={false} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6} style={{ fontFamily: F.hand, fontSize: 50, lineHeight: 54, color: C.ink }}>{big}</Text>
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
<BoardView board={arrange(board, board.arr ?? 'loose', 0, { H: 380 / 360, top: 0.03, bottom: 1.025 })} width={360} full bleed />
    </View>
  );
}
