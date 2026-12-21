import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { ImageWait, type Waiter } from './imageWait';

/** Bir görünümü ekranın arkasında çizip görsel dosyasına çevirir (paylaşım, widget, video için). Sırayla çalışır. */
type Job = { node: ReactNode; w: number; h: number; outW: number; resolve: (uri: string) => void; reject: (e: unknown) => void };
const queue: Job[] = [];
let kick: (() => void) | null = null;

export function captureNode(node: ReactNode, w: number, h: number, outW: number): Promise<string> {
  if (Platform.OS === 'web') return Promise.reject(new Error('web'));
  return new Promise((resolve, reject) => {
    queue.push({ node, w, h, outW, resolve, reject });
    kick?.();
  });
}

export function CaptureHost() {
  const [job, setJob] = useState<Job | null>(null);
  const ref = useRef<React.ComponentRef<typeof View>>(null);
  const cur = useRef<Job | null>(null);
  useEffect(() => {
    kick = () => {
      if (!cur.current && queue.length) {
        cur.current = queue.shift()!;
        setJob(cur.current);
      }
    };
    kick();
    return () => {
      kick = null;
    };
  }, []);
  const [wait, shoot] = useMemo(() => {
    let left = 0;
    let fire: (() => void) | null = null;
    const w: Waiter = { add: () => { left++; }, done: () => { left--; if (left <= 0) fire?.(); } };
    return [w, (cb: () => void) => { fire = cb; if (left <= 0) cb(); }] as const;
    // her iş için yeni sayaç
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job]);
  useEffect(() => {
    if (!job) return;
    let gone = false;
    const take = async () => {
      if (gone) return;
      gone = true;
      clearTimeout(limit);
      try {
        job.resolve(await captureRef(ref as Parameters<typeof captureRef>[0], { format: 'jpg', quality: 0.92, result: 'tmpfile', width: job.outW, height: Math.round((job.outW * job.h) / job.w) }));
      } catch (e) {
        job.reject(e);
      }
      cur.current = null;
      setJob(null);
      setTimeout(() => kick?.(), 0);
    };
    // fotoğraflar yüklenince iki kare sonra çekilir; bir fotoğraf açılmazsa en çok 1,5 saniye beklenir
    const limit = setTimeout(take, 1500);
    shoot(() => setTimeout(take, 90));
    return () => { gone = true; clearTimeout(limit); };
  }, [job, shoot]);
  if (!job) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, zIndex: -1 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View ref={ref} collapsable={false} style={{ width: job.w, height: job.h, overflow: 'hidden', backgroundColor: '#fff' }}>
        <ImageWait.Provider value={wait}>{job.node}</ImageWait.Provider>
      </View>
    </View>
  );
}
