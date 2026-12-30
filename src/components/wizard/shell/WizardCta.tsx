import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Loop } from '@/components/ui/Loop';
import { Button } from '@/components/ui/Button';
import type { WizardDesign } from '@/data/types';
import { Pulse } from './fx';

/** The light sweep: it waits (invisible) for 55 % of the cycle, then crosses the button. */
const SWEEP = [
  { at: 0, x: -90, skewX: -20, opacity: 0 }, { at: 0.55, x: -90, skewX: -20, opacity: 0 }, { at: 0.56, x: -82, skewX: -20, opacity: 0.35 },
  { at: 0.99, x: 702, skewX: -20, opacity: 0.35 }, { at: 1, x: 710, skewX: -20, opacity: 0 },
];

/** The main button: once the step is complete it breathes and a light sweeps across it (not in the classic design). */
export function WizardCta({ design, live, title, onPress, disabled, loading, last, testID = 'wizard-continue', countdown = 0 }: {
  design: WizardDesign; live: boolean; title: string; onPress: () => void; disabled: boolean; loading?: boolean; last: boolean; testID?: string;
  /** Milliseconds before the next step opens by itself: the button fills meanwhile. */
  countdown?: number;
}) {
  const on = design !== 'classic' && live && !disabled && !loading;
  const c = useSharedValue(0);
  useEffect(() => { c.value = 0; if (countdown) c.value = withTiming(1, { duration: countdown }); }, [countdown, c]);
  const filling = useAnimatedStyle(() => ({ width: `${c.value * 100}%` }));
  return (
    <Pulse on={on} amount={0.02}>
      <View className="rounded-full overflow-hidden">
        <Button testID={testID} title={title} icon={design !== 'classic' && last ? 'creation' : undefined} onPress={onPress} disabled={disabled} loading={loading} full size="lg" />
        {countdown ? (
          <View pointerEvents="none" testID="wizard-auto" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
            <Animated.View style={[{ height: '100%', backgroundColor: 'rgba(0,0,0,0.16)' }, filling]} />
          </View>
        ) : null}
        {on ? <Loop on duration={2000} easing="linear" frames={SWEEP} pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 46, backgroundColor: '#fff' }} /> : null}
      </View>
    </Pulse>
  );
}
