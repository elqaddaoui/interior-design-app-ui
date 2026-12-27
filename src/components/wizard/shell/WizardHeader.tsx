/** The 5 step designs (+ classic). One header per design, all fed by the same facts, used by /tool/[id] and by the admin preview. */
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { Easing, FadeInDown, FadeInUp, ZoomIn, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Icon } from '@/components/ui/Icon';
import { StepHeader } from '@/components/ui/StepHeader';
import { Txt } from '@/components/ui/Txt';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { pointsOf, progressOf, type WizardStep } from '@/lib/wizardDesigns';
import type { WizardDesign } from '@/data/types';
import { Burst, CountUp, Fill, Pulse } from './fx';

export interface Slot { key: WizardStep; value?: string; image?: string; done: boolean }
export interface WizardHeaderProps {
  design: WizardDesign;
  title: string;
  steps: WizardStep[];
  index: number;
  valid: boolean;
  live: boolean;
  /** What the client has chosen so far, one per step. */
  slots: Slot[];
  /** Background picture of the Story design: the client's photo, the Explore picture or the tool's own. */
  cover?: string;
  /** The first design is still free for this visitor. */
  free?: boolean;
  onBack?: () => void;
  onClose: () => void;
}

export const STEP_ICON: Record<WizardStep, string> = { photo: 'camera-outline', room: 'sofa-outline', style: 'palette-swatch-outline', mode: 'auto-fix' };

/** How many steps are still to do after the current choice, in words. */
export function useLeft(index: number, total: number, valid: boolean) {
  const { t } = useT();
  const n = total - index - (valid ? 1 : 0);
  return n <= 0 ? t('wz.ready') : n === 1 ? t('wz.left_one') : n === 2 ? t('wz.left_two') : t('wz.left_many', { n });
}

function RoundButton({ testID, icon, onPress, flip, light }: { testID: string; icon: string; onPress: () => void; flip?: boolean; light?: boolean }) {
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} hitSlop={10} className={`w-10 h-10 rounded-full items-center justify-center active:opacity-70 ${light ? 'bg-black/45' : 'bg-surface2'}`}>
      <Icon name={icon} size={flip ? 26 : 22} flip={flip} color={light ? '#fff' : undefined} />
    </Pressable>
  );
}
function TopBar({ title, onBack, onClose, light }: { title: string; onBack?: () => void; onClose: () => void; light?: boolean }) {
  return (
    <View className="flex-row items-center justify-between h-11">
      <View className="w-11">{onBack ? <RoundButton testID="step-back" icon="chevron-left" flip onPress={onBack} light={light} /> : null}</View>
      <Txt className={`text-[17px] font-extrabold flex-1 text-center ${light ? 'text-white' : ''}`} numberOfLines={1}>{title}</Txt>
      <View className="w-11 items-end"><RoundButton testID="step-close" icon="close" onPress={onClose} light={light} /></View>
    </View>
  );
}
const enter = (live: boolean, delay = 0) => (live ? FadeInDown.delay(delay).duration(320) : undefined);

/** 1. Journey: numbered stops joined by a line that fills; finished stops get a check. */
function Journey(p: WizardHeaderProps & { shot: number }) {
  const { t } = useT();
  const total = p.steps.length;
  const left = useLeft(p.index, total, p.valid);
  const key = p.steps[p.index];
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="flex-row items-start mt-3">
        {p.steps.map((s, i) => {
          const done = i < p.index || (i === p.index && p.valid);
          const now = i === p.index;
          return (
            <React.Fragment key={s}>
              {i > 0 ? <View className="flex-1 mx-1" style={{ marginTop: 17 }}><Fill live={p.live} from={0} to={i <= p.index ? 1 : 0} delay={i === p.index ? 150 : 0} height={3} /></View> : null}
              <View className="items-center" style={{ width: 58 }}>
                <Pulse on={p.live && now && !done} amount={0.1}>
                  <View className={`w-9 h-9 rounded-full items-center justify-center border-2 ${done ? 'bg-primary border-primary' : now ? 'border-primary bg-soft' : 'border-line bg-surface2'}`}>
                    {done ? <Animated.View entering={p.live ? ZoomIn.springify() : undefined}><Icon name="check" size={20} tone="onprimary" /></Animated.View> : <Txt className={`text-[14px] font-black ${now ? '' : 'text-muted'}`}>{i + 1}</Txt>}
                  </View>
                </Pulse>
                <Txt className={`text-[11px] mt-1 ${now ? 'font-extrabold' : 'text-muted'}`} numberOfLines={1}>{t(`wz.k_${s}`)}</Txt>
              </View>
            </React.Fragment>
          );
        })}
        <Burst shot={p.shot} />
      </View>
      <Animated.View entering={enter(p.live, 100)} className="flex-row items-center justify-between mt-3" style={{ gap: 8 }}>
        <Txt className="text-[18px] font-black flex-1">{t(`wz.h_${key}`)}</Txt>
        <View className="rounded-full bg-soft px-3 h-7 justify-center"><Txt testID="wizard-left" className="text-[11.5px] font-extrabold">{left}</Txt></View>
      </Animated.View>
    </View>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const R = 34;
const C = 2 * Math.PI * R;
/** 2. Ring: a big progress circle whose percentage climbs with every choice. */
function Ring(p: WizardHeaderProps & { shot: number; from: number; to: number }) {
  const { t } = useT();
  const { colors } = useTheme();
  const left = useLeft(p.index, p.steps.length, p.valid);
  const v = useSharedValue(p.live ? p.from : p.to);
  useEffect(() => { v.value = p.live ? withTiming(p.to, { duration: 700, easing: Easing.out(Easing.cubic) }) : p.to; }, [p.to, p.live, v]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: C * (1 - v.value) }));
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="flex-row items-center mt-2 rounded-3xl bg-surface2 p-3" style={{ gap: 14 }}>
        <View style={{ width: 80, height: 80 }}>
          <Svg width={80} height={80} style={{ transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={40} cy={40} r={R} stroke={colors.line} strokeWidth={8} fill="none" />
            <AnimatedCircle cx={40} cy={40} r={R} stroke={colors.primary} strokeWidth={8} strokeLinecap="round" fill="none" strokeDasharray={`${C} ${C}`} animatedProps={props} />
          </Svg>
          <View style={StyleSheet.absoluteFill} className="items-center justify-center">
            <CountUp live={p.live} from={Math.round(p.from * 100)} value={Math.round(p.to * 100)} suffix="%" className="text-[17px] font-black" />
          </View>
          <Burst shot={p.shot} />
        </View>
        <Animated.View entering={enter(p.live, 80)} className="flex-1">
          <Txt className="text-muted text-[12px] font-bold">{t('wizard.step', { n: p.index + 1, total: p.steps.length })}</Txt>
          <Txt className="text-[18px] font-black">{t(`wz.h_${p.steps[p.index]}`)}</Txt>
          <Txt testID="wizard-left" className="text-[12.5px] font-bold mt-0.5">{left}</Txt>
        </Animated.View>
      </View>
    </View>
  );
}

/** 3. Design ticket: every choice drops into its slot, so the client sees the design being assembled. */
function Ticket(p: WizardHeaderProps & { shot: number; from: number; to: number }) {
  const { t } = useT();
  const { colors } = useTheme();
  const filled = p.slots.filter((s) => s.done).length;
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="rounded-3xl border border-dashed border-line bg-surface2 p-3 mt-2">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center" style={{ gap: 6 }}><Icon name="creation" size={16} tone="primary" /><Txt className="text-[13px] font-extrabold">{t('wz.yourDesign')}</Txt></View>
          <Txt testID="wizard-left" className="text-[12px] font-bold text-muted">{t('wz.collected', { n: filled, total: p.slots.length })}</Txt>
        </View>
        <View className="flex-row" style={{ gap: 8 }}>
          {p.slots.map((s, i) => {
            const now = p.steps[p.index] === s.key;
            return (
              <Pulse key={s.key} on={p.live && now && !s.done} amount={0.05} style={{ flex: 1 }}>
                <View className={`h-[62px] rounded-2xl overflow-hidden items-center justify-center border-2 ${s.done ? 'border-primary bg-soft' : now ? 'border-primary border-dashed' : 'border-line border-dashed'}`}>
                  {s.done ? (
                    <Animated.View key={s.value ?? s.image ?? 'on'} entering={p.live ? ZoomIn.springify().delay(i * 60) : undefined} style={StyleSheet.absoluteFill} className="items-center justify-center">
                      {s.image ? <><Image source={{ uri: s.image }} style={StyleSheet.absoluteFill} contentFit="cover" /><View style={StyleSheet.absoluteFill} className="bg-black/35" /></> : null}
                      <Icon name="check-circle" size={18} color={s.image ? '#fff' : colors.primary} />
                      <Txt className={`text-[11px] font-extrabold px-1 ${s.image ? 'text-white' : ''}`} numberOfLines={1}>{s.value || t(`wz.k_${s.key}`)}</Txt>
                    </Animated.View>
                  ) : (
                    <><Icon name={STEP_ICON[s.key]} size={18} tone={now ? 'fg' : 'muted'} /><Txt className="text-[11px] text-muted px-1" numberOfLines={1}>{`${i + 1}. ${t(`wz.k_${s.key}`)}`}</Txt></>
                  )}
                </View>
              </Pulse>
            );
          })}
        </View>
        <View className="mt-2.5"><Fill live={p.live} from={p.from} to={p.to} height={5} /></View>
        <Burst shot={p.shot} />
      </View>
    </View>
  );
}

/** 4. Immersive story: a large picture, story bars and a giant step number. */
function Story(p: WizardHeaderProps & { shot: number; from: number }) {
  const { t } = useT();
  const { colors } = useTheme();
  const total = p.steps.length;
  const left = useLeft(p.index, total, p.valid);
  return (
    <View className="pt-2 pb-3">
      <View className="rounded-[26px] overflow-hidden bg-surface2" style={{ height: 176 }}>
        {p.cover ? (
          <Animated.View entering={p.live ? ZoomIn.duration(600).withInitialValues({ transform: [{ scale: 1.18 }] }) : undefined} style={StyleSheet.absoluteFill}>
            <Image source={{ uri: p.cover }} style={StyleSheet.absoluteFill} contentFit="cover" />
          </Animated.View>
        ) : null}
        <LinearGradient colors={['rgba(0,0,0,0.55)', 'rgba(0,0,0,0.15)', 'rgba(0,0,0,0.82)']} style={StyleSheet.absoluteFill} />
        <View className="p-2.5 flex-1">
          <View className="flex-row mb-2" style={{ gap: 5 }}>
            {p.steps.map((s, i) => (
              <View key={s} style={{ flex: 1 }}>
                <Fill live={p.live && i === p.index} from={0} to={i < p.index ? 1 : i === p.index ? (p.valid ? 1 : 0.35) : 0} height={4} color={i === p.index ? colors.primary : '#FFFFFF'} track="rgba(255,255,255,0.3)" />
              </View>
            ))}
          </View>
          <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} light />
          <View className="flex-1" />
          <Animated.View entering={enter(p.live, 150)} className="flex-row items-end px-1" style={{ gap: 10 }}>
            <Txt className="font-black" style={{ fontSize: 46, lineHeight: 52, color: colors.primary }}>{String(p.index + 1).padStart(2, '0')}</Txt>
            <View className="flex-1 pb-1.5">
              <Txt className="text-white text-[17px] font-black" numberOfLines={1}>{t(`wz.h_${p.steps[p.index]}`)}</Txt>
              <Txt testID="wizard-left" className="text-white/80 text-[12px]">{`${p.index + 1}/${total} · ${left}`}</Txt>
            </View>
          </Animated.View>
        </View>
        <Burst shot={p.shot} />
      </View>
    </View>
  );
}

/** 5. Quest: points per step, a gauge with checkpoints and a gift that opens at 100. */
function Quest(p: WizardHeaderProps & { shot: number; from: number; to: number }) {
  const { t } = useT();
  const total = p.steps.length;
  const points = pointsOf(p.index, total, p.valid);
  const full = points === 100;
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="flex-row items-center mt-2" style={{ gap: 10 }}>
        <View className="flex-row items-center rounded-full bg-soft px-3 h-9" style={{ gap: 5 }}>
          <Icon name="star-four-points" size={15} tone="primary" />
          <CountUp live={p.live} from={Math.round(p.from * 100)} value={points} className="text-[16px] font-black" />
          <Txt className="text-[11px] font-bold text-muted">{t('wz.points')}</Txt>
        </View>
        <View className="flex-1">
          <Fill live={p.live} from={p.from} to={p.to} height={14} />
          <View pointerEvents="none" style={StyleSheet.absoluteFill} className="flex-row">
            {p.steps.map((s, i) => <View key={s} className="flex-1 items-end justify-center">{i < total - 1 ? <View className="w-[3px] h-[14px] bg-bg" /> : null}</View>)}
          </View>
        </View>
        <Pulse on={p.live && full} amount={0.18}>
          <View className={`w-11 h-11 rounded-2xl items-center justify-center ${full ? 'bg-primary' : 'bg-surface2 border border-line'}`}>
            <Icon name={full ? 'gift-open-outline' : 'gift-outline'} size={24} tone={full ? 'onprimary' : 'muted'} />
          </View>
        </Pulse>
      </View>
      <Animated.View entering={p.live ? FadeInUp.duration(320) : undefined} className="mt-2.5">
        <Txt className="text-[18px] font-black">{t(`wz.h_${p.steps[p.index]}`)}</Txt>
        <Txt testID="wizard-left" className="text-muted text-[12.5px] font-bold">{`${t('wizard.step', { n: p.index + 1, total })} · ${full ? t('wz.unlocked') : t(p.free ? 'wz.freeReward' : 'wz.reward')}`}</Txt>
      </Animated.View>
      <Burst shot={p.shot} />
    </View>
  );
}

export function WizardHeader(p: WizardHeaderProps) {
  const total = p.steps.length;
  const to = progressOf(p.index, total, p.valid);
  // A new screen starts from where the previous step ended, so the progress is seen moving forward.
  const [from] = useState(() => progressOf(Math.max(0, p.index - 1), total, p.index > 0));
  // Confetti when the choice of this step is made (not when the screen opens with it already made).
  const [shot, setShot] = useState(0);
  const was = useRef({ valid: p.valid, index: p.index });
  useEffect(() => {
    if (p.live && p.valid && !was.current.valid && was.current.index === p.index) setShot((n) => n + 1);
    was.current = { valid: p.valid, index: p.index };
  }, [p.valid, p.index, p.live]);

  if (p.design === 'classic') return <StepHeader title={p.title} step={p.index + 1} total={total} onBack={p.onBack} onClose={p.onClose} />;
  const all = { ...p, shot, from, to };
  const View_ = { journey: Journey, ring: Ring, ticket: Ticket, story: Story, quest: Quest }[p.design];
  return <View testID={`wizard-design-${p.design}`}><View_ key={p.index} {...all} /></View>;
}
