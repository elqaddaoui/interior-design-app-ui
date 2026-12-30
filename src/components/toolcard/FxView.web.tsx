import React, { useLayoutEffect, useRef } from 'react';
import { View, type ViewProps } from 'react-native';
import type { FrameFn, FxValues } from './fxTypes';

/** An animated element of a card (web): the DOM node is handed to the card's driver, which plays `frame` on the compositor. Memoise `frame`. */
export function FxView({ v, frame, children, ...rest }: ViewProps & { v: FxValues; frame: FrameFn }) {
  const ref = useRef<View>(null);
  // A layout effect: the element is styled before the browser paints it for the first time.
  useLayoutEffect(() => v.attach?.(ref.current, frame), [v, frame]);
  return <View ref={ref} {...rest}>{children}</View>;
}
