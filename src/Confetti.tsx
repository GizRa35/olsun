import { useEffect, useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';

const COLORS = ['#E9826B', '#F2C14E', '#8FBFDB', '#5E8A68', '#F2A9B8', '#FFFFFF'];
function Bit({ p, c, W, H }: { p: SharedValue<number>; c: { x: number; dx: number; d: number; r: number; w: number; h: number; col: string }; W: number; H: number }) {
  const s = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (p.value - c.d) / (1 - c.d)));
    return {
      opacity: t > 0.85 ? (1 - t) / 0.15 : t > 0 ? 1 : 0,
      transform: [{ translateX: c.x * W + Math.sin(t * 9 + c.r) * 24 + c.dx * t * 90 }, { translateY: -40 + t * (H + 60) }, { rotate: `${c.r * 57 + t * 700 * c.dx}deg` }, { scaleX: Math.cos(t * 14 + c.r) }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', width: c.w, height: c.h, backgroundColor: c.col }, s]} />;
}
/** Kâğıt konfeti yağmuru */
export function Confetti() {
  const { width: W, height: H } = useWindowDimensions();
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const bits = useMemo(() => Array.from({ length: 70 }, (_, i) => ({ x: Math.random(), dx: Math.random() * 2 - 1, d: Math.random() * 0.45, r: Math.random() * 6, w: 7 + Math.random() * 7, h: 10 + Math.random() * 9, col: COLORS[i % COLORS.length] })), []);
  useEffect(() => {
    p.value = withDelay(250, withTiming(1, { duration: 4200, easing: Easing.linear }));
    return () => cancelAnimation(p);
  }, [p]);
  if (still) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}>
      {bits.map((c, i) => <Bit key={i} p={p} c={c} W={W} H={H} />)}
    </View>
  );
}
