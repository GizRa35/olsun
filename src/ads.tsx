import { useEffect, useState } from 'react';
import mobileAds, { AdEventType, AdsConsent, MaxAdContentRating, RewardedAd, RewardedAdEventType } from 'react-native-google-mobile-ads';

import { REWARDED_ID } from './config';

let canRequestAds = false;
export async function initAds() {
  try {
    const info = await AdsConsent.gatherConsent(); // AB/İngiltere izin formu
    canRequestAds = info.canRequestAds;
    if (!canRequestAds) return;
    await mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG });
    await mobileAds().initialize();
  } catch {
    canRequestAds = false;
  }
}

/** Yalnızca kullanıcı isterse izlenen ödüllü reklam. Kişiselleştirilmez, takip izni istenmez. */
export function useRewarded(active: boolean, onReward: () => void) {
  const [ad] = useState(() => RewardedAd.createForAdRequest(REWARDED_ID, { requestNonPersonalizedAdsOnly: true }));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!active || !canRequestAds) return;
    const subs = [
      ad.addAdEventListener(RewardedAdEventType.LOADED, () => setReady(true)),
      ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, onReward),
      ad.addAdEventListener(AdEventType.CLOSED, () => setReady(false)),
      ad.addAdEventListener(AdEventType.ERROR, () => setReady(false)),
    ];
    ad.load();
    return () => subs.forEach((u) => u());
  }, [ad, active, onReward]);
  return { ready, show: () => ready && ad.show() };
}
