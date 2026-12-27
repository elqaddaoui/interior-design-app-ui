/** Facts and small parts every step header design uses. */
import React from 'react';
import { Pressable, View } from 'react-native';
import { FadeInDown } from 'react-native-reanimated';
import { Icon } from '@/components/ui/Icon';
import { Txt } from '@/components/ui/Txt';
import { useT } from '@/i18n';
import type { WizardStep } from '@/lib/wizardDesigns';
import type { WizardDesign } from '@/data/types';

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
  /** Background picture of the picture designs: the client's photo, the Explore picture or the tool's own. */
  cover?: string;
  /** The first design is still free for this visitor. */
  free?: boolean;
  onBack?: () => void;
  onClose: () => void;
}
/** What each design receives: `from` → `to` is the progress move to animate, `shot` fires the confetti. */
export type DesignProps = WizardHeaderProps & { shot: number; from: number; to: number };

export const STEP_ICON: Record<WizardStep, string> = { pick: 'creation', photo: 'camera-outline', room: 'sofa-outline', style: 'palette-swatch-outline', mode: 'auto-fix' };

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
export function TopBar({ title, onBack, onClose, light }: { title: string; onBack?: () => void; onClose: () => void; light?: boolean }) {
  return (
    <View className="flex-row items-center justify-between h-11">
      <View className="w-11">{onBack ? <RoundButton testID="step-back" icon="chevron-left" flip onPress={onBack} light={light} /> : null}</View>
      <Txt className={`text-[17px] font-extrabold flex-1 text-center ${light ? 'text-white' : ''}`} numberOfLines={1}>{title}</Txt>
      <View className="w-11 items-end"><RoundButton testID="step-close" icon="close" onPress={onClose} light={light} /></View>
    </View>
  );
}
export const enter = (live: boolean, delay = 0) => (live ? FadeInDown.delay(delay).duration(320) : undefined);
