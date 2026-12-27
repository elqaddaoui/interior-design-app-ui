import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Redirect, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { router } from '@/hooks/useLeaveGuard';
import { useStore } from '@/store/useStore';
import { useWizard, wizardReady } from '@/store/useWizard';
import { useL, useT } from '@/i18n';
import { useUserSession } from '@/store/useUserSession';
import { freshUser, needsPro } from '@/lib/credits';
import { useWizardGuard } from '@/hooks/useWizardGuard';
import { Screen } from '@/components/ui/Screen';
import { Icon } from '@/components/ui/Icon';
import { Txt } from '@/components/ui/Txt';
import { WizardHeader, type Slot } from '@/components/wizard/shell/WizardHeader';
import { WizardCta } from '@/components/wizard/shell/WizardCta';
import { StepPhoto } from '@/components/wizard/StepPhoto';
import { StepRoom } from '@/components/wizard/StepRoom';
import { StepStyle } from '@/components/wizard/StepStyle';
import { StepMode } from '@/components/wizard/StepMode';
import { StepCustom } from '@/components/wizard/StepCustom';
import { ModelBadge } from '@/components/wizard/ModelBadge';
import { resolveModelId } from '@/lib/models';
import { wizardDesignOf, wizardSteps } from '@/lib/wizardDesigns';
import { useLowEnd } from '@/lib/toolCardPerf';

export default function ToolWizard() {
  const { id, step } = useLocalSearchParams<{ id: string; step?: string }>();
  const { t } = useT();
  const L = useL();
  const tool = useStore((s) => s.tools.find((x) => x.id === id));
  const allModels = useStore((s) => s.models);
  const w = useWizard();
  const i = Math.max(0, Number(step) || 0);
  useWizardGuard();
  const user = useUserSession(s => s.user);
  const [checking, setChecking] = useState(false);
  const pickerOn = useStore((s) => s.doc.settings.aiModelPicker) === true;
  const modeChoice = useStore((s) => s.doc.settings.modeChoice) !== false;

  // Ensure the store is primed when the route is opened directly (deep link / refresh).
  useEffect(() => { const wizard = useWizard.getState(); if (id && wizard.toolId !== id) wizard.start(id); }, [id]);

  // A picture chosen in Explore already answers "which room" and "which style": those steps are left out.
  const { inspirationId, roomTypeId, styleId } = w.draft;
  const steps = useMemo(() => wizardSteps(tool?.steps, w.preset), [tool, w.preset]);

  const design = wizardDesignOf(useStore((s) => s.doc.settings.wizardDesign));
  const reduced = useReducedMotion();
  const lowEnd = useLowEnd();
  // Earlier steps stay mounted under this one: only the visible screen animates.
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  const live = focused && !reduced && !lowEnd;
  const room = useStore((s) => s.roomTypes.find((x) => x.id === roomTypeId));
  const style = useStore((s) => s.styles.find((x) => x.id === styleId));
  const inspiration = useStore((s) => s.inspirations.find((x) => x.id === inspirationId));
  // Story design before anything is picked: the first style picture, so the banner is never empty.
  const fallbackCover = useStore((s) => s.styles.find((x) => x.visible)?.image);

  const close = () => router.dismissTo('/');
  const back = () => router.back();

  if (!tool) return <Redirect href="/" />;

  const index = Math.min(i, steps.length - 1);
  const key = steps[index];
  const d = w.draft;
  const valid =
    key === 'photo' ? wizardReady(w) :
    key === 'room' ? !!d.roomTypeId :
    key === 'style' ? !!d.styleId :
    true;
  const last = index === steps.length - 1;
  const titled = design === 'classic';

  const slots: Slot[] = steps.map((s, k) => {
    const done = k < index || (k === index && valid);
    if (s === 'photo') return { key: s, done: done && wizardReady(w), image: w.photoUri || undefined };
    if (s === 'room') return { key: s, done: !!d.roomTypeId, value: L(room?.title) };
    if (s === 'style') return { key: s, done: !!d.styleId, value: L(style?.title), image: style?.image };
    return { key: s, done, value: t(d.mode === 'renovation' ? 'wizard.modeRenovation' : 'wizard.modeRestyle') };
  });
  const picked = [L(room?.title), L(style?.title)].filter(Boolean).join(' · ');

  const next = async () => {
    if (!valid || checking) return;
    if (!last) { router.push({ pathname: '/tool/[id]', params: { id, step: String(index + 1), forward: '1' } }); return; }
    // The AI model is chosen by the admin (tool config), never by the user.
    const allowed = d.modelId && allModels.some((m) => m.id === d.modelId && m.enabled && tool.modelIds.includes(m.id));
    const modelId = pickerOn && allowed ? d.modelId : resolveModelId(tool, allModels);
    w.patch({ modelId, mode: modeChoice ? d.mode ?? 'restyle' : 'restyle' });
    // First free render => collect name + WhatsApp, the design is delivered there.
    if (!user) { router.push('/lead'); return; }
    // The admin may have granted credits since this device last synced: always check the server first.
    setChecking(true);
    const current = (await freshUser()) ?? user;
    setChecking(false);
    if (needsPro(current)) router.push({ pathname: '/pro', params: { generation: '1' } });
    else router.push('/render');
  };

  return (
    <Screen
      max={720}
      header={<WizardHeader design={design} title={L(tool.title)} steps={steps} index={index} valid={valid} live={live} slots={slots}
        cover={w.photoUri || inspiration?.image || style?.image || tool.media?.images?.[0] || fallbackCover} free={!user?.freeUsed} onBack={index > 0 ? back : undefined} onClose={close} />}
      footer={<WizardCta design={design} live={live} title={last ? t('wizard.generate') : t('common.continue')} onPress={next} disabled={!valid} loading={checking} last={last} />}
    >
      {inspiration && key === 'photo' ? (
        <Animated.View testID="explore-picked" entering={live ? FadeInDown.duration(300) : undefined} className="flex-row items-center gap-3 bg-soft rounded-2xl p-2.5 mb-4">
          <Image source={{ uri: inspiration.image }} style={{ width: 52, height: 52, borderRadius: 12 }} contentFit="cover" />
          <View className="flex-1">
            <Txt className="text-[13px] font-extrabold">{t('wz.fromExplore')}</Txt>
            {picked ? <Txt className="text-muted text-[12px]" numberOfLines={1}>{picked}</Txt> : null}
          </View>
          <Icon name="check-circle" size={22} tone="primary" />
        </Animated.View>
      ) : null}
      <Animated.View key={key} entering={design !== 'classic' && live ? FadeInDown.delay(80).duration(340) : undefined}>
      {key === 'photo' && <StepPhoto titled={titled} photo={w.photoUri} onChange={w.setPhoto} draft={d} onDraft={(p) => w.patch(p)} />}
      {key === 'room' && <StepRoom titled={titled} group={tool.roomGroup} value={d.roomTypeId} onChange={(v) => w.patch({ roomTypeId: v })} />}
      {key === 'style' && <StepStyle titled={titled} value={d.styleId} onChange={(v) => w.patch({ styleId: v })} />}
      {key === 'mode' && <StepMode mode={d.mode} paletteId={d.paletteId} onMode={(m) => w.patch({ mode: m })} onPalette={(p) => w.patch({ paletteId: p })} />}
      </Animated.View>
      {last && <StepCustom draft={d} onChange={(p) => w.patch(p)} showPrompt={d.source !== 'text'} />}
      {last && <ModelBadge tool={tool} draft={d} hasPhoto={!!w.photoUri} onChange={(modelId) => w.patch({ modelId })} />}

    </Screen>
  );
}
