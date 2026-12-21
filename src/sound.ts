import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export const TRACKS: { id: string; tr: string; en: string; src: number }[] = [
  { id: 'sabah', tr: 'Sabah', en: 'Morning', src: require('../assets/music/sabah.m4a') },
  { id: 'deniz', tr: 'Deniz', en: 'Sea', src: require('../assets/music/deniz.m4a') },
  { id: 'gece', tr: 'Gece', en: 'Night', src: require('../assets/music/gece.m4a') },
];
export const trackOf = (id: string) => TRACKS.find((t) => t.id === id) ?? TRACKS[0];
export const playbackMode = () => setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => {});
export const recordMode = () => setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });

let voice: AudioPlayer | null = null;
export function stopVoice() {
  try {
    voice?.pause();
    voice?.remove();
  } catch {}
  voice = null;
}
export function playVoice(uri: string, onEnd?: () => void) {
  stopVoice();
  const p = createAudioPlayer({ uri });
  voice = p;
  p.addListener('playbackStatusUpdate', (s) => {
    if (s.didJustFinish && voice === p) {
      stopVoice();
      onEnd?.();
    }
  });
  p.play();
}
