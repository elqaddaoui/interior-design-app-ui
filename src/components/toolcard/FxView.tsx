import React from 'react';
import type { ViewProps } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import type { FrameFn, FxValues } from './fxTypes';

/** An animated element of a card (native): `frame` is a worklet, evaluated on the UI thread on every frame. Memoise `frame`. */
export function FxView({ v, frame, style, children, ...rest }: ViewProps & { v: FxValues; frame: FrameFn }) {
  const animated = useAnimatedStyle(() => frame(v.p.value, v.active.value, v.backIdx.value, v.cfg0.value, v.cfg1.value) as never, [frame]);
  return <Animated.View {...rest} style={[style, animated]}>{children}</Animated.View>;
}
