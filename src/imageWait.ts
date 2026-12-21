import { createContext, useCallback, useContext, useLayoutEffect, useRef } from 'react';

/** Ekran arkasında çizilen görselde bütün fotoğrafların yüklendiğini bildirir (sabit süre beklemek yerine) */
export type Waiter = { add: () => void; done: () => void };
export const ImageWait = createContext<Waiter | null>(null);
export function useImageWait() {
  const w = useContext(ImageWait);
  const did = useRef(false);
  useLayoutEffect(() => { w?.add(); }, [w]);
  return useCallback(() => {
    if (did.current) return;
    did.current = true;
    w?.done();
  }, [w]);
}
