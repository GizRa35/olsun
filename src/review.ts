import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';

import { getState, setState } from './store';

/** Puan isteği: ilk gerçek başarı anında (ilk "Gerçekleşti" ya da üçüncü tamamlanan adım), yalnızca bir kez */
export async function maybeAskReview(delay = 1800) {
  const s = getState();
  if (Platform.OS === 'web' || s.askedReview) return;
  const steps = s.boards.reduce((n, b) => n + b.items.reduce((m, i) => m + (i.type === 'photo' ? (i.goal?.steps.filter((x) => x.done).length ?? 0) : 0), 0), 0);
  if (!s.achievements.length && steps < 3) return;
  try {
    if (!(await StoreReview.hasAction())) return;
    setState({ askedReview: true });
    setTimeout(() => StoreReview.requestReview().catch(() => {}), delay);
  } catch {}
}
