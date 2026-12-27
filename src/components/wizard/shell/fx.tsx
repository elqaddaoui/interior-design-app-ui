/** Small motion pieces of the step designs: transform / opacity only, all switched off by `live={false}` (reduce motion, weak phone, hidden screen). */
import React, { useEffect, useRef, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Txt } from '@/components/ui/Txt';
import { useTheme } from '@/theme/ThemeProvider';

/** Counts from the previous number to the new one. */
export function CountUp({ value, from = 0, suffix = '', live, className, style }: { value: number; from?: number; suffix?: string; live: boolean; className?: string; style?: any }) {
  const [n, setN] = useState(live ? from : value);
  const cur = useRef(n);
  useEffect(() => {
    if (!live) { cur.current = value; return; }
    const start = cur.current;
    const t0 = Date.now();
    const timer = setInterval(() => {
      const p = Math.min(1, (Date.now() - t0) / 700);
      cur.current = Math.round(start + (value - start) * (1 - (1 - p) ** 3));
      setN(cur.current);
      if (p >= 1) clearInterval(timer);
    }, 32);
    return () => clearInterval(timer);
  }, [value, live]);
  return <Txt className={className} style={style}>{`${live ? n : value}${suffix}`}</Txt>;
}

/** A bar that grows from `from` to `to` (0-1). Fills from the reading start in both directions. */
export function Fill({ from, to, live, color, height = 6, track, delay = 0 }: { from: number; to: number; live: boolean; color?: string; height?: number; track?: string; delay?: number }) {
  const { colors } = useTheme();
  const v = useSharedValue(live ? from : to);
  useEffect(() => { v.value = live ? withDelay(delay, withTiming(to, { duration: 650, easing: Easing.out(Easing.cubic) })) : to; }, [to, live, delay, v]);
  const s = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? colors.line, overflow: 'hidden', flexDirection: 'row', alignSelf: 'stretch' }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color ?? colors.primary }, s]} />
    </View>
  );
}

/** Endless gentle breathing, for the one thing that should be noticed. */
export function Pulse({ on, children, style, amount = 0.03 }: { on: boolean; children: React.ReactNode; style?: StyleProp<ViewStyle>; amount?: number }) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (on) v.value = withRepeat(withSequence(withTiming(1, { duration: 750 }), withTiming(0, { duration: 750 })), -1);
    else { cancelAnimation(v); v.value = withTiming(0, { duration: 150 }); }
  }, [on, v]);
  const s = useAnimatedStyle(() => ({ transform: [{ scale: 1 + v.value * amount }] }));
  return <Animated.View style={[style, s]}>{children}</Animated.View>;
}

const PIECES = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const far = 46 + (i % 4) * 16;
  return { x: Math.cos(angle) * far * 1.8, y: Math.sin(angle) * far * 0.7, size: 5 + (i % 3) * 2, round: i % 2 === 0 };
});
function Piece({ p, color }: { p: (typeof PIECES)[number]; color: string }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(1, { duration: 850, easing: Easing.out(Easing.quad) }); }, [v]);
  const s = useAnimatedStyle(() => ({ opacity: 1 - v.value * v.value, transform: [{ translateX: p.x * v.value }, { translateY: p.y * v.value + 30 * v.value * v.value }, { rotate: `${v.value * 220}deg` }] }));
  return <Animated.View style={[{ position: 'absolute', width: p.size, height: p.size, borderRadius: p.round ? p.size : 1, backgroundColor: color }, s]} />;
}
/** Confetti from the centre of the parent; plays once each time `shot` changes to a new non-zero number. */
export function Burst({ shot }: { shot: number }) {
  const { colors } = useTheme();
  const palette = [colors.primary, colors.success, colors.fg];
  if (!shot) return null;
  return (
    <View key={shot} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 10 }}>
      {PIECES.map((p, i) => <Piece key={i} p={p} color={palette[i % palette.length]} />)}
    </View>
  );
}
