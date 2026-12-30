import type { StyleProp, ViewProps, ViewStyle } from 'react-native';

/** One keyframe of a loop. `at` = position in the cycle (0..1). Only compositor properties: transform and opacity. */
export interface LoopFrame { at: number; x?: number; y?: number; scale?: number; rotate?: number; skewX?: number; opacity?: number }

export interface LoopProps extends Omit<ViewProps, 'style'> {
  /** False = the element rests on its first keyframe (or, with `rest`, on that one). */
  on: boolean;
  /** At least two keyframes; every keyframe names the same properties. */
  frames: LoopFrame[];
  rest?: LoopFrame;
  /** One cycle, ms. */
  duration: number;
  delay?: number;
  /** Play forwards then backwards. */
  alternate?: boolean;
  easing?: 'linear' | 'inOut';
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}
