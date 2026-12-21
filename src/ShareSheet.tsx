import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, Switch, useWindowDimensions, View } from 'react-native';

import { encodeVideo, videoReady } from '../modules/board-video';
import { captureNode } from './capture';
import { SLIDE_SECONDS, slidesOf } from './Focus';
import { CoverFrame, FORMATS, ShareFrame, SlideFrame, type Format } from './frames';
import { L } from './i18n';
import { trackOf } from './sound';
import { getState, uid } from './store';
import { C, F } from './theme';
import type { Board } from './types';
import { Btn, Chip, Page, T, tap } from './ui';

const NAMES: Record<Format, [string, string]> = {
  story: ['Hikâye', 'Story'],
  pin: ['Pinterest', 'Pinterest'],
  square: ['Kare', 'Square'],
  wall: ['Duvar kâğıdı', 'Wallpaper'],
};

export const VIDEO_LENGTHS = [15, 30, 60];
/** Müzikli 1080x1920 video; fotoğrafların duruş süresi fotoğraf sayısına göre ayarlanır */
export async function makeVideo(board: Board, mark: boolean, seconds: number, look: { fit: boolean; seed: number }, onProgress: (p: number) => void): Promise<string> {
  const photos = board.items.filter((i) => i.type === 'photo').length;
  // süre yettiğince bütün fotoğraflar görünsün
  const count = Math.max(Math.ceil(seconds / SLIDE_SECONDS) - 2, Math.min(photos, Math.floor(seconds / 1.8) - 2), Math.round(seconds / 4) - 2);
  const each = seconds / (count + 2);
  const slides = slidesOf(board, count);
  const cache = new Map<string, string>();
  const images: string[] = [];
  const shot = async (key: string, node: React.ReactNode) => {
    let u = cache.get(key);
    if (!u) {
      u = await captureNode(node, 360, 640, 1080);
      if (!u.startsWith('file:')) u = `file://${u}`;
      cache.set(key, u);
    }
    images.push(u);
    onProgress((images.length / (count + 2)) * 0.3);
  };
  const tapes = ['mercan', 'hardal', 'gok', 'krem', 'yesil'];
  await shot('cover', <CoverFrame board={board} w={360} {...look} />);
  for (const [i, s] of slides.entries()) await shot(s.id, <SlideFrame item={s} w={360} bg={board.bg} tape={tapes[i % 5]} />);
  await shot('outro', <CoverFrame board={board} w={360} outro={mark} {...look} />);
  const music = Asset.fromModule(trackOf(getState().music).src);
  await music.downloadAsync();
  const out = new File(Paths.cache, `olsun-${uid()}.mp4`);
  const uri = await encodeVideo({ images, seconds: each, audio: music.localUri, output: out.uri, width: 1080, height: 1920 }, (p) => onProgress(0.3 + p * 0.7));
  cache.forEach((u) => { try { new File(u).delete(); } catch {} });
  return uri;
}

export function ShareSheet({ board, premium, onNeedPro, onClose, start = 'image' }: { board: Board; premium: boolean; onNeedPro: () => void; onClose: () => void; start?: 'image' | 'video' }) {
  const win = useWindowDimensions();
  const [format, setFormat] = useState<Format>('story');
  const [mark, setMark] = useState(true);
  const [busy, setBusy] = useState<null | 'image' | number>(null);
  const [fit, setFit] = useState(true);
  const [seed, setSeed] = useState(0);
  const [len, setLen] = useState(15);
  const showMark = !premium || mark;
  const f = FORMATS[format];
  const scale = Math.min((win.height * 0.42) / f.h, (Math.min(win.width, 460) - 60) / f.w);

  const image = async () => {
    setBusy('image');
    try {
      let uri = await captureNode(<ShareFrame board={board} format={format} mark={showMark} fit={fit} seed={seed} />, f.w, f.h, f.out);
      if (!uri.startsWith('file:')) uri = `file://${uri}`;
      setBusy(null);
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: board.name });
    } catch {
      setBusy(null);
      Alert.alert(L('Görsel hazırlanamadı', 'Couldn’t prepare the image'), L('Bir kez daha dene.', 'Please try again.'));
    }
  };
  const video = async () => {
    if (!premium) return onNeedPro();
    if (!slidesOf(board, 1).length) return Alert.alert(L('Önce fotoğraf ekle', 'Add a photo first'));
    setBusy(0);
    try {
      const uri = await makeVideo(board, showMark, len, { fit, seed }, (p) => setBusy(Math.min(0.99, p)));
      setBusy(null);
      await Sharing.shareAsync(uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: board.name });
    } catch {
      setBusy(null);
      Alert.alert(L('Video oluşturulamadı', 'Couldn’t make the video'), L('Telefonda boş yer olduğundan emin olup yeniden dene.', 'Make sure there is free space and try again.'));
    }
  };

  return (
    <Page visible onClose={onClose} title={L('Paylaş', 'Share')} scroll={false}>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: 40, maxWidth: 480, width: '100%', alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', justifyContent: 'center', height: win.height * 0.42 }}>
          <View style={{ overflow: 'hidden', borderRadius: 10 }}><ShareFrame board={board} format={format} mark={showMark} scale={scale} fit={fit} seed={seed} preview /></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(Object.keys(FORMATS) as Format[]).map((k) => {
            const on = k === format;
            const r = FORMATS[k].w / FORMATS[k].h;
            return (
              <Pressable key={k} onPress={() => { tap(); setFormat(k); }} accessibilityRole="button" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 12, borderRadius: 14, backgroundColor: on ? '#fff' : 'transparent', borderWidth: 2, borderColor: on ? C.ink : 'transparent' }}>
                <View style={{ height: 34, justifyContent: 'center' }}><View style={{ height: r >= 1 ? 24 : 34, width: r >= 1 ? 24 : 34 * r, borderRadius: 3, backgroundColor: on ? C.coral : C.feltDeep }} /></View>
                <T kind="small" style={{ fontFamily: F.bold, color: C.ink, fontSize: 12.5, textAlign: 'center' }} numberOfLines={1}>{L(...NAMES[k])}</T>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
          <Chip label={L('Ekrana göre diz', 'Fit to this size')} on={fit} onPress={() => { if (fit) setSeed(seed + 1); else setFit(true); }} />
          <Chip label={L('Panomdaki gibi', 'As on my board')} on={!fit} onPress={() => setFit(false)} />
          {fit && <Chip label={L('Başka yerleşim', 'Another look')} onPress={() => setSeed(seed + 1)} />}
        </View>
        <Pressable onPress={() => (premium ? setMark(!mark) : onNeedPro())} accessible={false} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T kind="bold">{L('Olsun imzası', 'Olsun signature')}</T>
            {!premium && <T kind="small">{L('Pro’da kapatabilirsin', 'Can be turned off with Pro')}</T>}
          </View>
          <Switch value={showMark} onValueChange={(v) => (premium ? setMark(v) : onNeedPro())} trackColor={{ true: C.ink, false: C.feltDeep }} thumbColor="#fff" accessibilityLabel={L('Olsun imzası', 'Olsun signature')} />
        </Pressable>
        {typeof busy === 'number' ? (
          <View style={{ gap: 8, paddingVertical: 8 }} accessibilityRole="progressbar">
            <View style={{ height: 10, borderRadius: 5, backgroundColor: '#fff', overflow: 'hidden' }}><View style={{ height: 10, width: `${busy * 100}%`, backgroundColor: C.coral }} /></View>
            <T style={{ textAlign: 'center' }}>{L(`Videon hazırlanıyor, %${Math.round(busy * 100)}. Uygulamayı açık tut.`, `Making your video, ${Math.round(busy * 100)}%. Keep the app open.`)}</T>
          </View>
        ) : (
          <View style={{ gap: 10, flexDirection: start === 'video' ? 'column-reverse' : 'column' }}>
            <Btn label={L('Görseli paylaş', 'Share image')} icon="share" onPress={image} busy={busy === 'image'} kind={start === 'video' ? 'light' : 'ink'} />
            {(videoReady || __DEV__) && (
              <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="radiogroup">
                <T kind="small">{L('Video süresi', 'Video length')}</T>
                {VIDEO_LENGTHS.map((n) => <Chip key={n} label={L(`${n} sn`, `${n} s`)} on={len === n} onPress={() => setLen(n)} />)}
              </View>
            )}
            {(videoReady || __DEV__) && <Btn label={premium ? L('Müzikli video yap', 'Make a video with music') : L('Müzikli video yap (Pro)', 'Make a video with music (Pro)')} icon="film" onPress={video} kind={start === 'video' ? 'ink' : 'light'} />}
          </View>
        )}
        {busy === 'image' && <ActivityIndicator color={C.ink} />}
      </ScrollView>
    </Page>
  );
}
