/** Admin > Creation steps: pick the design of the step pages; every card is the real component, playable. */
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { Txt } from '@/components/ui/Txt';
import { AdminPage } from '@/components/admin/AdminShell';
import { AdminLoading } from '@/components/admin/AdminLoading';
import { WizardHeader, type Slot } from '@/components/wizard/shell/WizardHeader';
import { WizardCta } from '@/components/wizard/shell/WizardCta';
import { useL, useT } from '@/i18n';
import { useDraftDoc } from '@/hooks/useDraftDoc';
import { toast } from '@/store/useToast';
import { sorted, useStore } from '@/store/useStore';
import { WIZARD_DESIGNS, wizardDesignOf, type WizardStep } from '@/lib/wizardDesigns';
import type { WizardDesign } from '@/data/types';

const STEPS: WizardStep[] = ['photo', 'room', 'style', 'mode'];

export default function WizardAdmin() {
  const contentReady = useStore((s) => s.contentReady);
  const { t } = useT();
  const { draft: settings, patch, save, discard, dirty } = useDraftDoc('settings');
  const chosen = wizardDesignOf(settings.wizardDesign);
  const submit = async () => { if (await save()) toast(t('wz.saved')); };
  if (!contentReady) return <AdminPage title={t('wz.title')}><AdminLoading /></AdminPage>;
  return (
    <AdminPage title={t('wz.title')} audience="clients" right={<Button testID="wizard-design-save" size="sm" title={t('wz.save')} disabled={!dirty} onPress={submit} />}>
      <Txt className="text-muted text-[13px] leading-[20px] mb-3">{t('wz.intro')}</Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {WIZARD_DESIGNS.map((d, i) => <DesignCard key={d.id} id={d.id} icon={d.icon} n={i + 1} on={chosen === d.id} onUse={() => patch({ wizardDesign: d.id })} />)}
      </View>
      <View className="flex-row flex-wrap gap-2 mt-4">
        <Button testID="wizard-design-discard" title={t('wz.discard')} variant="soft" disabled={!dirty} onPress={discard} />
        <Button testID="wizard-design-save-bottom" title={t('wz.save')} disabled={!dirty} onPress={submit} />
      </View>
    </AdminPage>
  );
}

function DesignCard({ id, icon, n, on, onUse }: { id: WizardDesign; icon: string; n: number; on: boolean; onUse: () => void }) {
  const { t } = useT();
  const L = useL();
  const reduced = useReducedMotion();
  const room = useStore((s) => sorted(s.roomTypes).find((x) => x.visible && x.group === 'interior'));
  const style = sorted(useStore((s) => s.styles)).find((x) => x.visible);
  const picture = useStore((s) => s.inspirations[0]?.image);
  // One tick = half a step: first the empty step, then the choice made.
  const [tick, setTick] = useState(0);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTick((x) => (x + 1) % (STEPS.length * 2)), 1300);
    return () => clearInterval(timer);
  }, [playing]);
  const index = Math.floor(tick / 2);
  const valid = tick % 2 === 1;
  const done = (k: number) => k < index || (k === index && valid);
  const slots: Slot[] = [
    { key: 'photo', done: done(0), image: picture },
    { key: 'room', done: done(1), value: L(room?.title) },
    { key: 'style', done: done(2), value: L(style?.title), image: style?.image },
    { key: 'mode', done: done(3), value: t('wizard.modeRestyle') },
  ];
  const next = () => setTick((x) => (x + 1) % (STEPS.length * 2));
  return (
    <Card testID={`wz-demo-${id}`} className={`p-3 ${on ? 'border-2 border-primary' : ''}`} style={{ flexGrow: 1, flexBasis: 330, maxWidth: 420, minWidth: 0 } as any}>
      <View className="flex-row items-center gap-2">
        <Icon name={icon} size={18} />
        <Txt className="font-extrabold text-[16px] flex-1">{`${n}. ${t(`wz.d_${id}`)}`}</Txt>
        <Pressable testID={`wz-play-${id}`} accessibilityRole="button" accessibilityLabel={t(playing ? 'wz.pause' : 'wz.play')} onPress={() => setPlaying((v) => !v)} className="flex-row items-center gap-1 rounded-full bg-surface2 px-3 h-8 active:opacity-70">
          <Icon name={playing ? 'pause' : 'play'} size={16} /><Txt className="text-[12px] font-bold">{t(playing ? 'wz.pause' : 'wz.play')}</Txt>
        </Pressable>
      </View>
      <Txt className="text-muted text-[12px] leading-[18px] mt-1 mb-2">{t(`wz.d_${id}_d`)}</Txt>
      <View className="rounded-3xl border border-line bg-bg px-3 pb-3" style={{ minHeight: 300, justifyContent: 'space-between' }}>
        <WizardHeader design={id} title={t('wz.yourDesign')} steps={STEPS} index={index} valid={valid} live={!reduced} slots={slots} cover={picture} free
          onBack={index > 0 ? () => setTick((index - 1) * 2) : undefined} onClose={() => { setPlaying(false); setTick(0); }} />
        <WizardCta testID={`wz-next-${id}`} design={id} live={!reduced} title={index === STEPS.length - 1 ? t('wizard.generate') : t('common.continue')} onPress={next} disabled={false} last={index === STEPS.length - 1} />
      </View>
      <View className="mt-3">
        <Button testID={`wz-use-${id}`} size="sm" variant={on ? 'primary' : 'soft'} icon={on ? 'check-circle' : undefined} title={t(on ? 'wz.inUse' : 'wz.use')} onPress={onUse} />
      </View>
    </Card>
  );
}
