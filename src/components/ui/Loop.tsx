import React, { useEffect } from 'react';
import Animated, { Easing, cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import type { LoopFrame, LoopProps } from './loopTypes';

/** An endless transform / opacity loop (native: one value on the UI thread; the web twin is Loop.web.tsx). */
export function Loop({ on, frames, rest, duration, delay = 0, alternate, easing = 'inOut', style, children, ...props }: LoopProps) {
  const p = useSharedValue(0);
  useEffect(() => {
    if (!on) return;
    p.set(0);
    p.set(withDelay(delay, withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, !!alternate)));
    return () => cancelAnimation(p);
  }, [on, duration, delay, alternate, p]);
  const still: LoopFrame = rest ?? frames[0];
  const animated = useAnimatedStyle(() => {
    const u = p.value;
    const at = frames.map((f) => f.at);
    const value = (key: keyof LoopFrame, fallback: number) => {
      if (!on) return still[key] ?? fallback;
      let i = 0;
      while (i < at.length - 2 && u > at[i + 1]) i++;
      let t = Math.min(1, Math.max(0, (u - at[i]) / Math.max(1e-6, at[i + 1] - at[i])));
      if (easing === 'inOut') t = t * t * (3 - 2 * t);
      return interpolate(t, [0, 1], [frames[i][key] ?? fallback, frames[i + 1][key] ?? fallback]);
    };
    return {
      opacity: value('opacity', 1),
      transform: [{ translateX: value('x', 0) }, { translateY: value('y', 0) }, { rotate: `${value('rotate', 0)}deg` }, { skewX: `${value('skewX', 0)}deg` }, { scale: value('scale', 1) }],
    };
  }, [on, frames, rest, easing]);
  return <Animated.View {...props} style={[style, animated]}>{children}</Animated.View>;
}
