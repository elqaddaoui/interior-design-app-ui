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
import { Toggle } from '@/components/ui/Toggle';
import { WIZARD_DESIGNS, keptDesigns, wizardDesignOf, type WizardStep } from '@/lib/wizardDesigns';
import type { WizardDesign } from '@/data/types';

const STEPS: WizardStep[] = ['pick', 'photo', 'room', 'style', 'mode'];

export default function WizardAdmin() {
  const contentReady = useStore((s) => s.contentReady);
  const { t } = useT();
  const { draft: settings, patch, save, discard, dirty } = useDraftDoc('settings');
  const hidden = settings.wizardHidden ?? [];
  const chosen = wizardDesignOf(settings.wizardDesign, hidden);
  const kept = keptDesigns(hidden);
  const deleted = WIZARD_DESIGNS.filter((d) => !kept.includes(d));
  const submit = async () => { if (await save()) toast(t('wz.saved')); };
  if (!contentReady) return <AdminPage title={t('wz.title')}><AdminLoading /></AdminPage>;
  return (
    <AdminPage title={t('wz.title')} audience="clients" right={<Button testID="wizard-design-save" size="sm" title={t('wz.save')} disabled={!dirty} onPress={submit} />}>
      <Txt className="text-muted text-[13px] leading-[20px] mb-3">{t('wz.intro')}</Txt>
      <Card className="p-3 mb-3 flex-row items-center gap-3">
        <Txt className="flex-1 font-bold text-[14px]">{t('wz.autoNext')}</Txt>
        <Toggle testID="wz-auto-next" value={settings.wizardAutoNext !== false} onValueChange={(v) => patch({ wizardAutoNext: v })} />
      </Card>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {kept.map((d) => <DesignCard key={d.id} id={d.id} icon={d.icon} n={WIZARD_DESIGNS.indexOf(d) + 1} on={chosen === d.id} onUse={() => patch({ wizardDesign: d.id })}
          onDelete={kept.length > 1 && chosen !== d.id ? () => patch({ wizardHidden: [...hidden, d.id], wizardDesign: chosen }) : undefined} />)}
      </View>
      {deleted.length ? (
        <Card testID="wz-deleted" className="p-3 mt-4">
          <Txt className="font-extrabold text-[14px] mb-2">{t('wz.deletedTitle')}</Txt>
          <View className="flex-row flex-wrap gap-2">
            {deleted.map((d) => <Button key={d.id} testID={`wz-restore-${d.id}`} size="sm" variant="soft" icon="restore" title={`${t('wz.restore')} · ${t(`wz.d_${d.id}`)}`} onPress={() => patch({ wizardHidden: hidden.filter((x) => x !== d.id) })} />)}
          </View>
        </Card>
      ) : null}
      <View className="flex-row flex-wrap gap-2 mt-4">
        <Button testID="wizard-design-discard" title={t('wz.discard')} variant="soft" disabled={!dirty} onPress={discard} />
        <Button testID="wizard-design-save-bottom" title={t('wz.save')} disabled={!dirty} onPress={submit} />
      </View>
    </AdminPage>
  );
}

/** The preview loops over the asked steps (step 1 is always done). */
const advance = (x: number) => (x + 1 >= STEPS.length * 2 ? 2 : x + 1);

function DesignCard({ id, icon, n, on, onUse, onDelete }: { id: WizardDesign; icon: string; n: number; on: boolean; onUse: () => void; onDelete?: () => void }) {
  const { t } = useT();
  const L = useL();
  const reduced = useReducedMotion();
  const room = useStore((s) => sorted(s.roomTypes).find((x) => x.visible && x.group === 'interior'));
  const style = sorted(useStore((s) => s.styles)).find((x) => x.visible);
  const picture = useStore((s) => s.inspirations[0]?.image);
  // One tick = half a step: first the empty step, then the choice made.
  const [tick, setTick] = useState(2);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => setTick(advance), 1300);
    return () => clearInterval(timer);
  }, [playing]);
  const index = Math.floor(tick / 2);
  const valid = tick % 2 === 1;
  const done = (k: number) => k < index || (k === index && valid);
  const slots: Slot[] = [
    { key: 'pick', done: true, image: picture },
    { key: 'photo', done: done(1), image: picture },
    { key: 'room', done: done(2), value: L(room?.title) },
    { key: 'style', done: done(3), value: L(style?.title), image: style?.image },
    { key: 'mode', done: done(4), value: t('wizard.modeRestyle') },
  ];
  const next = () => setTick(advance);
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
          onBack={index > 1 ? () => setTick((index - 1) * 2) : undefined} onClose={() => { setPlaying(false); setTick(2); }} />
        <WizardCta testID={`wz-next-${id}`} design={id} live={!reduced} title={index === STEPS.length - 1 ? t('wizard.generate') : t('common.continue')} onPress={next} disabled={false} last={index === STEPS.length - 1} />
      </View>
      <View className="mt-3 flex-row gap-2">
        <Button testID={`wz-use-${id}`} size="sm" className="flex-1" variant={on ? 'primary' : 'soft'} icon={on ? 'check-circle' : undefined} title={t(on ? 'wz.inUse' : 'wz.use')} onPress={onUse} />
        {onDelete ? <Button testID={`wz-delete-${id}`} size="sm" variant="outline" icon="trash-can-outline" title={t('wz.del')} onPress={onDelete} /> : null}
      </View>
    </Card>
  );
}
