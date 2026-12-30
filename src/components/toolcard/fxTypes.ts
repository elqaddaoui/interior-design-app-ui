/**
 * The contract between the transition maths and the two drivers. Every animated element of a card is ONE pure function of the transition's
 * state: `frame(progress, active, back, cfg0, cfg1) -> style`.
 *   native  the function runs as a worklet on the UI thread (FxView.tsx + useTransition.ts)
 *   web     the function is sampled once per transition into keyframes that the browser's compositor plays off the main thread
 *           (FxView.web.tsx + useTransition.web.ts): a busy or slow phone cannot make the animation stutter or lose an element.
 */
import type { Cfg, Tr } from '@/lib/toolCardFx';

/** Frame statistics of one transition (the first WARMUP_FRAMES frames are not counted). */
export interface PlayStats { frames: number; sumMs: number; dropped: number; slow: number }

export type FxTransform = Tr | { skewX: string };
/** Everything an element may animate. `left` ... `borderRadius` are only used by the two resizing borders of the Animation Studio. */
export interface FxStyle { opacity?: number; transform?: FxTransform[]; left?: number; top?: number; width?: number; height?: number; borderRadius?: number }
export type FrameFn = (p: number, active: number, back: number, c0: Cfg, c1: Cfg) => FxStyle;

export interface FxValues {
  p: { value: number };
  backIdx: { value: number };
  active: { value: number };
  cfg0: { value: Cfg };
  cfg1: { value: Cfg };
  /** Web only: registers a DOM element to be animated by the compositor; returns the clean-up. */
  attach?: (element: unknown, frame: FrameFn) => () => void;
}
