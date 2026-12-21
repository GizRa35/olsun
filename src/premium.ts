import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { REWARD_HOURS, SKU_MONTH, SKU_YEAR, SUB_SKUS } from './config';
import { L } from './i18n';
import { getState, setState, useStore } from './store';

/**
 * Premium satın alma (App Store / Google Play kendi ödeme ekranını açar, sunucu gerekmez).
 * olsun_aylik, olsun_yillik: otomatik yenilenen abonelik
 */

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let IAP: any = null;
if (Platform.OS !== 'web') {
  try {
    IAP = require('expo-iap');
  } catch {
    IAP = null;
  }
}

export type Plan = {
  sku: string;
  kind: 'monthly' | 'yearly';
  price: string;
  amount: number; // sayısal fiyat (tasarruf hesabı için)
  trialDays: number; // 0 = ücretsiz deneme yok
  offerToken?: string; // Android: kullanılacak teklif (varsa deneme)
};

let purchased = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const setPurchased = (v: boolean) => {
  // Son bilinen durumu sakla: mağaza o an erişilemezse reklamlar geri gelmesin
  setState({ purchasedCache: v });
  if (purchased !== v) {
    purchased = v;
    emit();
  }
};

let connected: Promise<boolean> | null = null;
function connect(): Promise<boolean> {
  if (!IAP) return Promise.resolve(false);
  if (!connected) {
    connected = IAP.initConnection()
      .then(() => true)
      .catch(() => {
        connected = null;
        return false;
      });
  }
  return connected!;
}

/** Aktif abonelik var mı? null = bilinmiyor */
async function checkOwned(): Promise<boolean | null> {
  if (!(await connect())) return null;
  try {
    return !!(await IAP.hasActiveSubscriptions(SUB_SKUS));
  } catch {
    return null;
  }
}

export async function initPurchases() {
  purchased = getState().purchasedCache;
  emit();
  if (!(await connect())) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  IAP.purchaseUpdatedListener(async (purchase: any) => {
    if (purchase && SUB_SKUS.includes(purchase.productId)) {
      try {
        await IAP.finishTransaction({ purchase, isConsumable: false });
      } catch {}
      setPurchased(true);
    }
  });
  const owned = await checkOwned();
  if (owned !== null) setPurchased(owned);
}

/** Abonelik ürünündeki ücretsiz deneme süresini (gün) bulur */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function trialOf(p: any): { days: number; token?: string } {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const offers: any[] = (p && p.subscriptionOffers) || [];
  const free = offers.find((o) => o && o.paymentMode === 'free-trial');
  // Android: deneme teklifi yoksa temel planın jetonu
  const base = offers.find((o) => o && o.offerTokenAndroid && o.paymentMode !== 'free-trial');
  if (!free) return { days: 0, token: base?.offerTokenAndroid ?? undefined };
  const unit = free.period?.unit;
  const n = (free.period?.value ?? 1) * (free.periodCount ?? free.numberOfPeriodsIOS ?? 1);
  const days = unit === 'week' ? n * 7 : unit === 'month' ? n * 30 : unit === 'year' ? n * 365 : n;
  return { days, token: free.offerTokenAndroid ?? base?.offerTokenAndroid ?? undefined };
}

let subProducts: any[] = []; // eslint-disable-line @typescript-eslint/no-explicit-any
export async function getPlans(): Promise<Plan[]> {
  // Yalnızca mağaza inceleme görseli için web denemesinde
  if (Platform.OS === 'web' && process.env.EXPO_PUBLIC_DENEME === '1') {
    const tr = L('1', '') === '1';
    return [
      { sku: SKU_YEAR, kind: 'yearly', price: tr ? '₺399,99' : '$19.99', amount: tr ? 399.99 : 19.99, trialDays: 0 },
      { sku: SKU_MONTH, kind: 'monthly', price: tr ? '₺79,99' : '$3.99', amount: tr ? 79.99 : 3.99, trialDays: 0 },
    ];
  }
  if (!(await connect())) return [];
  try {
    const subs = (await IAP.fetchProducts({ skus: SUB_SKUS, type: 'subs' })) || [];
    subProducts = subs;
    const out: Plan[] = [];
    for (const [sku, kind] of [[SKU_YEAR, 'yearly'], [SKU_MONTH, 'monthly']] as const) {
      const p = subs.find((x: any) => x.id === sku); // eslint-disable-line @typescript-eslint/no-explicit-any
      if (!p) continue;
      const tr = trialOf(p);
      out.push({ sku: p.id, kind, price: p.displayPrice, amount: Number(p.price) || 0, trialDays: tr.days, offerToken: tr.token });
    }
    return out;
  } catch {
    return [];
  }
}

/** Satın alır. Dönüş: true = tamamlandı, false = iptal/başarısız */
export async function buy(plan: Plan): Promise<boolean> {
  if (!(await connect())) return false;
  const p = subProducts.find((x) => x.id === plan.sku);
  const token = plan.offerToken ?? trialOf(p).token;
  const offers = token ? [{ sku: plan.sku, offerToken: token }] : [];
  return new Promise((resolve) => {
    const errSub = IAP.purchaseErrorListener(() => {
      errSub.remove();
      resolve(false);
    });
    IAP.requestPurchase({
      request: { apple: { sku: plan.sku }, google: { skus: [plan.sku], subscriptionOffers: offers } },
      type: 'subs',
    })
      .then(async () => {
        errSub.remove();
        // purchaseUpdatedListener durumu günceller; birkaç saniye bekleyip kontrol et
        setTimeout(async () => resolve((await checkOwned()) === true || purchased), 1500);
      })
      .catch(() => {
        errSub.remove();
        resolve(false);
      });
  });
}

export async function restore(): Promise<boolean> {
  if (!(await connect())) return false;
  try {
    await IAP.restorePurchases();
  } catch {}
  const owned = await checkOwned();
  if (owned !== null) setPurchased(owned);
  return owned === true;
}

export function grantReward() {
  setState({ rewardUntil: Date.now() + REWARD_HOURS * 3600 * 1000 });
}

/** Satın alınmış Premium (reklamları kaldırır) */
export function usePurchased() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => purchased,
  );
}

/** Premium özellikler açık mı (satın alma ya da ödüllü reklam) */
export function useHasPremium() {
  const bought = usePurchased();
  const rewardUntil = useStore((s) => s.rewardUntil);
  return bought || rewardUntil > Date.now();
}

export function hasPremiumNow() {
  return purchased || getState().rewardUntil > Date.now();
}

export function isPurchased() {
  return purchased;
}
