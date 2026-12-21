import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { uid } from './store';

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
export async function importPhoto(uri: string, width?: number, height?: number): Promise<string> {
  if (web) return uri;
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
  const out = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.84 });
  const name = `f-${uid()}.jpg`;
  await new File(out.uri).copy(new File(dir(), name));
  return name;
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
