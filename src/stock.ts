import { STOCK_ANON, STOCK_URL } from './config';
import { Platform } from 'react-native';

import { lang } from './i18n';

export type Stock = { id: string; thumb: string; full: string; by: string; link: string };
export const stockReady = !!STOCK_URL && Platform.OS !== 'web'; // tarayıcı önizlemesinde başka siteye bağlanılamaz
export async function searchStock(q: string, page = 1): Promise<Stock[]> {
  const r = await fetch(`${STOCK_URL}?q=${encodeURIComponent(q)}&dil=${lang}&sayfa=${page}`, { headers: { Authorization: `Bearer ${STOCK_ANON}` } });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()).photos;
}
