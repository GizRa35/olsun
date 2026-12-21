import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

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
  useEffect(() => {
    if (!job) return;
    // fotoğrafların yüklenmesi için kısa bekleme
    const timer = setTimeout(async () => {
      try {
        job.resolve(await captureRef(ref as Parameters<typeof captureRef>[0], { format: 'jpg', quality: 0.92, result: 'tmpfile', width: job.outW, height: Math.round((job.outW * job.h) / job.w) }));
      } catch (e) {
        job.reject(e);
      }
      cur.current = null;
      setJob(null);
      setTimeout(() => kick?.(), 0);
    }, 650);
    return () => clearTimeout(timer);
  }, [job]);
  if (!job) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, zIndex: -1 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View ref={ref} collapsable={false} style={{ width: job.w, height: job.h, overflow: 'hidden', backgroundColor: '#fff' }}>
        {job.node}
      </View>
    </View>
  );
}
