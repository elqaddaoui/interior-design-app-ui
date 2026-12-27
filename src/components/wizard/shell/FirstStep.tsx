/**
 * The step already done on arrival (the tool, or the picture picked in Explore):
 * `FirstStepIntro` celebrates it once and moves on by itself, `FirstStepCard` keeps it visible with a Change button.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeIn, FadeInDown, FadeOut, ZoomIn } from 'react-native-reanimated';
import { Icon } from '@/components/ui/Icon';
import { Txt } from '@/components/ui/Txt';
import { useT } from '@/i18n';
import type { WizardStep } from '@/lib/wizardDesigns';
import { Burst, Fill, Pulse } from './fx';
import { STEP_ICON } from './shared';

export const INTRO_MS = 3200;

export function FirstStepIntro({ image, name, label, steps, live, onDone }: { image?: string; name: string; label: string; steps: WizardStep[]; live: boolean; onDone: () => void }) {
  const { t } = useT();
  const [shot, setShot] = useState(0);
  const [moved, setMoved] = useState(false);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; }, [onDone]);
  useEffect(() => {
    const timers = [setTimeout(() => setShot(live ? 1 : 0), 550), setTimeout(() => setMoved(true), 1300), setTimeout(() => done.current(), INTRO_MS)];
    return () => timers.forEach(clearTimeout);
  }, [live]);
  const next = steps[1];
  return (
    <Animated.View testID="first-step-intro" exiting={live ? FadeOut.duration(280) : undefined} style={[StyleSheet.absoluteFill, { zIndex: 30 }]} className="bg-bg">
      <Pressable onPress={() => done.current()} className="flex-1 items-center justify-center px-6">
        <View className="items-center justify-center" style={{ width: 180, height: 180 }}>
          <Animated.View entering={live ? ZoomIn.springify() : undefined} className="rounded-[32px] overflow-hidden bg-surface2 items-center justify-center border-4 border-primary" style={{ width: 164, height: 164 }}>
            {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="creation" size={56} tone="primary" />}
          </Animated.View>
          <Animated.View entering={live ? ZoomIn.springify().delay(450) : undefined} className="absolute -bottom-2 -end-2 w-16 h-16 rounded-full bg-primary items-center justify-center border-4 border-bg">
            <Icon name="check-bold" size={32} tone="onprimary" />
          </Animated.View>
          <Burst shot={shot} />
        </View>
        <Animated.View entering={live ? FadeInDown.delay(600).duration(350) : undefined} className="items-center mt-6">
          <Txt className="text-[26px] leading-[36px] font-black text-center">{t('wz.bravo')}</Txt>
          <Txt className="text-muted text-[14px] font-bold text-center mt-1">{t('wz.bravoSub')}</Txt>
          <Txt className="text-[13px] font-extrabold text-center mt-1" numberOfLines={1}>{`${label} · ${name}`}</Txt>
        </Animated.View>
        <Animated.View entering={live ? FadeIn.delay(800) : undefined} className="flex-row items-center self-stretch mt-8" style={{ maxWidth: 440, width: '100%', alignSelf: 'center' }}>
          {steps.map((s, i) => (
            <React.Fragment key={s}>
              {i > 0 ? <View className="flex-1 mx-1"><Fill live={live} from={0} to={i === 1 && moved ? 1 : 0} height={5} /></View> : null}
              <Pulse on={live && moved && i === 1} amount={0.18}>
                <View className={`w-11 h-11 rounded-full items-center justify-center border-2 ${i === 0 ? 'bg-primary border-primary' : i === 1 && moved ? 'border-primary bg-soft' : 'border-line bg-surface2'}`}>
                  <Icon name={i === 0 ? 'check' : STEP_ICON[s]} size={22} tone={i === 0 ? 'onprimary' : i === 1 && moved ? 'fg' : 'muted'} />
                </View>
              </Pulse>
            </React.Fragment>
          ))}
        </Animated.View>
        <View style={{ height: 40 }} className="justify-center mt-4">
          {moved ? <Animated.View entering={live ? FadeInDown.duration(300) : undefined}><Txt testID="first-step-next" className="text-[16px] font-black text-center">{t('wz.nextUp', { step: t(`wz.k_${next}`) })}</Txt></Animated.View> : null}
        </View>
        <View className="rounded-full bg-surface2 px-6 h-11 justify-center mt-2"><Txt className="font-extrabold text-[14px]">{t('wz.go')}</Txt></View>
      </Pressable>
    </Animated.View>
  );
}

export function FirstStepCard({ image, label, name, onChange, testID, live }: { image?: string; label: string; name: string; onChange?: () => void; testID: string; live: boolean }) {
  const { t } = useT();
  return (
    <Animated.View testID={testID} entering={live ? FadeInDown.duration(300) : undefined} className="flex-row items-center gap-3 bg-soft rounded-2xl p-2.5 mb-4">
      <View style={{ width: 52, height: 52 }}>
        <View className="w-[52px] h-[52px] rounded-xl overflow-hidden bg-surface2 items-center justify-center">
          {image ? <Image source={{ uri: image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name="creation" size={26} />}
        </View>
        <View className="absolute -bottom-1 -end-1 w-5 h-5 rounded-full bg-primary items-center justify-center"><Icon name="check" size={14} tone="onprimary" /></View>
      </View>
      <View className="flex-1">
        <Txt className="text-[11.5px] font-extrabold text-muted" numberOfLines={1}>{`${t('wz.doneStep')} · ${label}`}</Txt>
        <Txt className="text-[14px] font-black" numberOfLines={1}>{name}</Txt>
      </View>
      {onChange ? (
        <Pressable testID="change-pick" accessibilityRole="button" onPress={onChange} hitSlop={8} className="flex-row items-center gap-1 rounded-full bg-surface px-3 h-8 active:opacity-70">
          <Icon name="swap-horizontal" size={16} /><Txt className="text-[12px] font-extrabold">{t('wz.change')}</Txt>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}
