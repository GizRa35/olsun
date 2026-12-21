import { requireOptionalNativeModule, type EventSubscription } from 'expo';

export type EncodeOptions = {
  images: string[]; // file:// JPEG, hepsi aynı boyda
  seconds: number; // her görselin süresi
  audio?: string | null; // file:// AAC (m4a)
  output: string; // file:// .mp4
  width: number;
  height: number;
};
type Native = {
  encode(o: EncodeOptions): Promise<string>;
  pinWidget?(name: string): boolean;
  addListener(name: 'onProgress', cb: (e: { progress: number }) => void): EventSubscription;
};
const native = requireOptionalNativeModule<Native>('BoardVideo');
export const videoReady = !!native;
/** Android: telefonun kendi "ana ekrana ekle" penceresini açar. Desteklenmiyorsa false döner. */
export function pinWidget(name: 'OlsunHedef' | 'OlsunPano'): boolean {
  try { return !!native?.pinWidget?.(name); } catch { return false; }
}
export async function encodeVideo(o: EncodeOptions, onProgress?: (p: number) => void): Promise<string> {
  if (!native) throw new Error('BoardVideo yok');
  const sub = onProgress ? native.addListener('onProgress', (e) => onProgress(e.progress)) : null;
  try {
    return await native.encode(o);
  } finally {
    sub?.remove();
  }
}
