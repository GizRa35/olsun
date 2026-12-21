import { STOCK_URL } from './config';
import { lang } from './i18n';

export type Stock = { id: string; thumb: string; full: string; by: string; link: string };
export const stockReady = !!STOCK_URL;
export async function searchStock(q: string, page = 1): Promise<Stock[]> {
  const r = await fetch(`${STOCK_URL}?q=${encodeURIComponent(q)}&dil=${lang}&sayfa=${page}`);
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()).photos;
}
