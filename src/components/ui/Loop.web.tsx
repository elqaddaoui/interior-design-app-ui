import React, { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';
import type { LoopFrame, LoopProps } from './loopTypes';

const css = (f: LoopFrame) => ({
  opacity: String(f.opacity ?? 1),
  transform: `translateX(${f.x ?? 0}px) translateY(${f.y ?? 0}px) rotate(${f.rotate ?? 0}deg) skewX(${f.skewX ?? 0}deg) scale(${f.scale ?? 1})`,
});

/**
 * An endless transform / opacity loop on the web: handed to the browser's compositor once, then it costs the main thread nothing, so it stays
 * smooth on the slowest phone. It is paused while the element is off screen.
 */
export function Loop({ on, frames, rest, duration, delay = 0, alternate, easing = 'inOut', style, children, ...props }: LoopProps) {
  const ref = useRef<View>(null);
  // The keyframes are plain data: their text is the dependency (an inline array must not restart the loop on every render).
  const key = JSON.stringify([frames, rest ?? null]);
  useLayoutEffect(() => {
    const el = ref.current as unknown as HTMLElement | null;
    if (!el) return;
    const [list, still] = JSON.parse(key) as [LoopFrame[], LoopFrame | null];
    Object.assign(el.style, css(still ?? list[0]));
    if (!on || typeof el.animate !== 'function') return;
    const animation = el.animate(
      list.map((f) => ({ ...css(f), offset: f.at, easing: easing === 'inOut' ? 'ease-in-out' : 'linear' })),
      { duration, delay, iterations: Infinity, direction: alternate ? 'alternate' : 'normal' },
    );
    const observer = typeof IntersectionObserver === 'undefined' ? null
      : new IntersectionObserver((entries) => { if (entries[entries.length - 1].isIntersecting) animation.play(); else animation.pause(); });
    observer?.observe(el);
    return () => { observer?.disconnect(); animation.cancel(); };
  }, [on, key, duration, delay, alternate, easing]);
  return <View ref={ref} {...props} style={style}>{children}</View>;
}
