import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import type { WizardDesign } from '@/data/types';
import { Pulse } from './fx';

/** The main button: once the step is complete it breathes and a light sweeps across it (not in the classic design). */
export function WizardCta({ design, live, title, onPress, disabled, loading, last, testID = 'wizard-continue', countdown = 0 }: {
  design: WizardDesign; live: boolean; title: string; onPress: () => void; disabled: boolean; loading?: boolean; last: boolean; testID?: string;
  /** Milliseconds before the next step opens by itself: the button fills meanwhile. */
  countdown?: number;
}) {
  const on = design !== 'classic' && live && !disabled && !loading;
  const v = useSharedValue(0);
  useEffect(() => {
    v.value = 0;
    if (on) v.value = withRepeat(withSequence(withDelay(1100, withTiming(1, { duration: 900 })), withTiming(0, { duration: 0 })), -1);
  }, [on, v]);
  const sweep = useAnimatedStyle(() => ({ opacity: v.value > 0 && v.value < 1 ? 0.35 : 0, transform: [{ translateX: -90 + v.value * 800 }, { skewX: '-20deg' }] }));
  const c = useSharedValue(0);
  useEffect(() => { c.value = 0; if (countdown) c.value = withTiming(1, { duration: countdown }); }, [countdown, c]);
  const filling = useAnimatedStyle(() => ({ width: `${c.value * 100}%` }));
  return (
    <Pulse on={on} amount={0.02}>
      <View className="rounded-full overflow-hidden">
        <Button testID={testID} title={title} icon={design !== 'classic' && last ? 'creation' : undefined} onPress={onPress} disabled={disabled} loading={loading} full size="lg" />
        {countdown ? (
          <View pointerEvents="none" testID="wizard-auto" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>
            <Animated.View style={[{ height: '100%', backgroundColor: 'rgba(255,255,255,0.28)' }, filling]} />
          </View>
        ) : null}
        {on ? <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: 46, backgroundColor: '#fff' }, sweep]} /> : null}
      </View>
    </Pulse>
  );
}
