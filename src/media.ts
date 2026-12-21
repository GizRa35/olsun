import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Image, Platform } from 'react-native';

import { photoH } from './arrange';
import { SCENE_AR } from './scenes';
import { getState, setState, uid } from './store';
import type { Item } from './types';

/**
 * Fotoğraf ve ses dosyaları. Durumda yalnızca dosya adı tutulur
 * (iPhone'da uygulama klasörünün yolu her güncellemede değişir).
 */
const web = Platform.OS === 'web';
const dir = () => {
  const d = new Directory(Paths.document, 'olsun');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
};
export const mediaUri = (name: string) => (web || /^(data|blob|https?|file):/.test(name) ? name : new File(dir(), name).uri);
export const isScene = (src: string) => src.startsWith('scene:');
export const sceneId = (src: string) => src.slice(6);

/** Fotoğrafı en çok 1600 piksele küçültüp uygulama klasörüne kopyalar */
export async function importPhoto(uri: string, width?: number, height?: number): Promise<{ src: string; ar: number }> {
  if (web) return { src: uri, ar: width && height ? width / height : await ratioOf(uri) };
  let local = uri;
  if (/^https?:/.test(uri)) {
    const tmp = new File(Paths.cache, `${uid()}.jpg`);
    local = (await File.downloadFileAsync(uri, tmp)).uri;
  }
  const ctx = ImageManipulator.manipulate(local);
  const probe = width && height ? { width, height } : await ctx.renderAsync();
  if (Math.max(probe.width, probe.height) > 1600) {
    if (probe.width >= probe.height) ctx.resize({ width: 1600 });
    else ctx.resize({ height: 1600 });
  }
  const done = await ctx.renderAsync();
  const out = await done.saveAsync({ format: SaveFormat.JPEG, compress: 0.84 });
  const name = `f-${uid()}.jpg`;
  await new File(out.uri).copy(new File(dir(), name));
  return { src: name, ar: done.width / done.height };
}
/** Eski panolardaki fotoğrafların oranı */
export function ratioOf(src: string): Promise<number> {
  if (isScene(src)) return Promise.resolve(SCENE_AR[sceneId(src)] ?? 1);
  return new Promise((ok) => Image.getSize(mediaUri(src), (w, h) => ok(h ? w / h : 1), () => ok(1)));
}
export async function importVoice(uri: string): Promise<string> {
  if (web) return uri;
  const name = `s-${uid()}.m4a`;
  await new File(uri).copy(new File(dir(), name));
  return name;
}
export function removeMedia(name?: string) {
  if (!name || web || isScene(name)) return;
  try {
    const f = new File(dir(), name);
    if (f.exists) f.delete();
  } catch {}
}
export const mediaDir = dir;

/** Artık hiçbir panoda kullanılmayan dosyaları siler (açılışta) */
export function cleanMedia(used: Set<string>) {
  if (web) return;
  try {
    for (const f of dir().list()) if (f instanceof File && !used.has(f.name)) f.delete();
  } catch {}
}

/** Oran bilgisi olmayan eski fotoğraflar: çerçeve fotoğrafın kendi oranına çekilir (ilk açılışta bir kez) */
export async function fixRatios() {
  const { boards } = getState();
  if (!boards.some((b) => b.items.some((i) => i.type === 'photo' && !i.ar))) return;
  const next = await Promise.all(boards.map(async (b) => ({
    ...b,
    items: await Promise.all(b.items.map(async (i): Promise<Item> => {
      if (i.type !== 'photo' || i.ar) return i;
      const ar = await ratioOf(i.src);
      return { ...i, ar, h: i.cell === undefined ? photoH({ ...i, ar }, i.w) : i.h };
    })),
  })));
  setState({ boards: next });
}
