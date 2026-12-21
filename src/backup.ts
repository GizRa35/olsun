import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { L } from './i18n';
import { isScene, mediaDir } from './media';
import { dayKey, getState, setState, type PersistedState } from './store';

/** Yedek: panolar + başarılar + fotoğraf ve sesler tek dosyada. Kullanıcı iCloud, Drive ya da istediği yere kaydeder. */
const usedMedia = (s: Pick<PersistedState, 'boards' | 'achievements'>) => {
  const u = new Set<string>();
  for (const b of s.boards) for (const i of b.items) if (i.type === 'photo') { if (!isScene(i.src)) u.add(i.src); if (i.goal?.voice) u.add(i.goal.voice); }
  for (const a of s.achievements) if (!isScene(a.src)) u.add(a.src);
  return u;
};
export { usedMedia };

export async function exportBackup() {
  const s = getState();
  const files: Record<string, string> = {};
  for (const name of usedMedia(s)) {
    const f = new File(mediaDir(), name);
    if (f.exists) files[name] = await f.base64();
  }
  const out = new File(Paths.cache, `Olsun-yedek-${dayKey()}.json`);
  if (out.exists) out.delete();
  out.create();
  out.write(JSON.stringify({ app: 'olsun', v: 1, boards: s.boards, achievements: s.achievements, days: s.days, files }));
  await Sharing.shareAsync(out.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: L('Yedeği kaydet', 'Save backup') });
}

/** Dönüş: geri yüklenen pano sayısı, null = vazgeçildi */
export async function importBackup(): Promise<number | null> {
  const r = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', 'application/octet-stream'] });
  if (r.canceled) return null;
  const d = JSON.parse(await r.result.text());
  if (d?.app !== 'olsun' || !Array.isArray(d.boards)) throw new Error('biçim');
  for (const [name, data] of Object.entries(d.files ?? {})) {
    if (!/^[fs]-[a-z0-9]+\.(jpg|m4a)$/.test(name)) continue; // yalnızca kendi dosya adlarımız
    const f = new File(mediaDir(), name);
    if (!f.exists) f.create();
    f.write(data as string, { encoding: 'base64' });
  }
  const s = getState();
  const ids = new Set(d.boards.map((b: { id: string }) => b.id));
  const ach = Array.isArray(d.achievements) ? d.achievements : [];
  const achIds = new Set(ach.map((a: { id: string }) => a.id));
  setState({
    boards: [...d.boards, ...s.boards.filter((b) => !ids.has(b.id))],
    achievements: [...ach, ...s.achievements.filter((a) => !achIds.has(a.id))],
    days: [...new Set([...(d.days ?? []), ...s.days])].sort(),
    activeBoard: d.boards[0]?.id ?? s.activeBoard,
    onboarded: true,
  });
  return d.boards.length;
}
