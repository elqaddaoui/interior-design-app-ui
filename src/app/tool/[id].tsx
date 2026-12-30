import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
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
import { WizardHeader, type Slot } from '@/components/wizard/shell/WizardHeader';
import { WizardCta } from '@/components/wizard/shell/WizardCta';
import { StepPhoto } from '@/components/wizard/StepPhoto';
import { StepRoom } from '@/components/wizard/StepRoom';
import { StepStyle } from '@/components/wizard/StepStyle';
import { StepMode } from '@/components/wizard/StepMode';
import { StepCustom } from '@/components/wizard/StepCustom';
import { ModelBadge } from '@/components/wizard/ModelBadge';
import { FirstStepCard, FirstStepIntro } from '@/components/wizard/shell/FirstStep';
import { ChangePick } from '@/components/wizard/shell/ChangePick';
import { resolveModelId } from '@/lib/models';
import { wizardDesignOf, wizardSteps, type WizardStep } from '@/lib/wizardDesigns';

/** Time the chosen card is admired before the next step opens by itself. */
const AUTO_MS = 1200;
/** Longer after a photo, so a wrong one can be removed in time. */
const PHOTO_MS = 2500;

export default function ToolWizard() {
  const { id, step } = useLocalSearchParams<{ id: string; step?: string }>();
  const { t } = useT();
  const L = useL();
  const tool = useStore((s) => s.tools.find((x) => x.id === id));
  const allModels = useStore((s) => s.models);
  const w = useWizard();
  const i = Math.max(0, Number(step) || 0);
  const user = useUserSession(s => s.user);
  const [checking, setChecking] = useState(false);
  const pickerOn = useStore((s) => s.doc.settings.aiModelPicker) === true;
  const modeChoice = useStore((s) => s.doc.settings.modeChoice) !== false;

  // Ensure the store is primed when the route is opened directly (deep link / refresh).
  useEffect(() => { const wizard = useWizard.getState(); if (id && wizard.toolId !== id) wizard.start(id); }, [id]);

  // A picture chosen in Explore already answers "which room" and "which style": those steps are left out.
  const { inspirationId, roomTypeId, styleId } = w.draft;
  const steps = useMemo(() => wizardSteps(tool?.steps, w.preset), [tool, w.preset]);

  useWizardGuard(Math.min(i, steps.length - 1));

  const settings = useStore((s) => s.doc.settings);
  const design = wizardDesignOf(settings.wizardDesign, settings.wizardHidden);
  const reduced = useReducedMotion();
  // Earlier steps stay mounted under this one: only the visible screen animates.
  const [focused, setFocused] = useState(true);
  const [armed, setArmed] = useState(0);
  const [wait, setWait] = useState(AUTO_MS);
  useFocusEffect(useCallback(() => { setFocused(true); return () => { setFocused(false); setArmed(0); }; }, []));
  // Every device plays the step animations (they are transform / opacity only, the endless ones on the compositor).
  const live = focused && !reduced;
  const room = useStore((s) => s.roomTypes.find((x) => x.id === roomTypeId));
  const style = useStore((s) => s.styles.find((x) => x.id === styleId));
  const inspiration = useStore((s) => s.inspirations.find((x) => x.id === inspirationId));
  // Story design before anything is picked: the first style picture, so the banner is never empty.
  const fallbackCover = useStore((s) => s.styles.find((x) => x.visible)?.image);

  // The next step opens by itself after a choice (Admin > Creation steps can switch it off).
  const goNext = useRef<() => void>(() => {});
  useEffect(() => {
    if (!armed || !focused) return;
    const timer = setTimeout(() => { setArmed(0); goNext.current(); }, wait);
    return () => clearTimeout(timer);
  }, [armed, focused, wait]);
  const [changing, setChanging] = useState(false);
  const categories = useStore((s) => s.categories);
  const inspirations = useStore((s) => s.inspirations);

  const close = () => router.dismissTo('/');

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
  // Opened directly on a later step (reload, shared link) there is no page under this one: go to the previous step.
  const back = () => { if (router.canGoBack()) router.back(); else router.replace({ pathname: '/tool/[id]', params: { id, step: String(index - 1), forward: '1' } }); };

  // The tool or the Explore picture is step 1, already done: every design shows it in front of the asked steps.
  const pickImage = inspiration?.image || tool.media?.images?.[0];
  const pickLabel = t(inspiration ? 'wz.fromExplore' : 'wz.pickTool');
  const pickName = inspiration ? [L(room?.title), L(style?.title)].filter(Boolean).join(' · ') || L(tool.title) : L(tool.title);
  const track: WizardStep[] = ['pick', ...steps];
  const slots: Slot[] = [{ key: 'pick', done: true, image: pickImage, value: pickName }, ...steps.map((s, k): Slot => {
    const done = k < index || (k === index && valid);
    if (s === 'photo') return { key: s, done: done && wizardReady(w), image: w.photoUri || undefined };
    if (s === 'room') return { key: s, done: !!d.roomTypeId, value: L(room?.title) };
    if (s === 'style') return { key: s, done: !!d.styleId, value: L(style?.title), image: style?.image };
    return { key: s, done, value: t(d.mode === 'renovation' ? 'wizard.modeRenovation' : 'wizard.modeRestyle') };
  })];
  const intro = index === 0 && !w.introSeen && w.toolId === id;

  const arm = (ms = AUTO_MS) => { if (settings.wizardAutoNext !== false && !last) { setWait(ms); setArmed((n) => n + 1); } };
  const changeInspiration = (next?: string) => {
    const picture = inspirations.find((x) => x.id === next);
    w.repick({ inspirationId: picture?.id, styleId: picture?.styleId, roomTypeId: categories.find((c) => c.id === picture?.categoryId)?.roomTypeId });
    setArmed(0); setChanging(false);
  };
  const changeTool = (next: string) => {
    setChanging(false);
    if (next === id) return;
    const photo = w.photoUri;
    w.start(next);
    if (photo) w.setPhoto(photo);
    // Let the sheet's history entry go before the page is swapped.
    setTimeout(() => router.replace({ pathname: '/tool/[id]', params: { id: next, forward: '1' } }), 80);
  };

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

  // The timer must call the latest `next`, which sees the choice just made.
  // eslint-disable-next-line react-hooks/refs
  goNext.current = next;

  return (
    <View className="flex-1">
    <Screen
      max={720}
      header={<WizardHeader key={intro ? 'intro' : 'steps'} design={design} title={L(tool.title)} steps={track} index={index + 1} valid={valid} live={live && !intro} slots={slots}
        cover={w.photoUri || inspiration?.image || style?.image || tool.media?.images?.[0] || fallbackCover} free={!user?.freeUsed} onBack={index > 0 ? back : undefined} onClose={close} />}
      footer={<WizardCta design={design} live={live} title={last ? t('wizard.generate') : t('common.continue')} onPress={() => { setArmed(0); next(); }} countdown={armed ? wait : 0} disabled={!valid} loading={checking} last={last} />}
    >
      {/* Another tool can only be picked on the first page; another picture on any step. */}
      <FirstStepCard testID={inspiration ? 'explore-picked' : 'first-step'} live={live} image={pickImage} label={pickLabel} name={pickName}
        onChange={inspiration || index === 0 ? () => { setArmed(0); setChanging(true); } : undefined} />
      <Animated.View key={key} entering={design !== 'classic' && live ? FadeInDown.delay(80).duration(340) : undefined}>
      {key === 'photo' && <StepPhoto titled={titled} photo={w.photoUri} onChange={(uri) => { w.setPhoto(uri); if (uri) arm(PHOTO_MS); else setArmed(0); }} draft={d} onDraft={(p) => w.patch(p)} />}
      {key === 'room' && <StepRoom titled={titled} group={tool.roomGroup} value={d.roomTypeId} onChange={(v) => { w.patch({ roomTypeId: v }); arm(); }} />}
      {key === 'style' && <StepStyle titled={titled} value={d.styleId} onChange={(v) => { w.patch({ styleId: v }); arm(); }} />}
      {key === 'mode' && <StepMode mode={d.mode} paletteId={d.paletteId} onMode={(m) => w.patch({ mode: m })} onPalette={(p) => w.patch({ paletteId: p })} />}
      </Animated.View>
      {last && <StepCustom draft={d} onChange={(p) => w.patch(p)} showPrompt={d.source !== 'text'} />}
      {last && <ModelBadge tool={tool} draft={d} hasPhoto={!!w.photoUri} onChange={(modelId) => w.patch({ modelId })} />}
    </Screen>
    <ChangePick visible={changing} onClose={() => setChanging(false)} toolId={id} inspirationId={d.inspirationId} onInspiration={changeInspiration} onTool={changeTool} />
    {intro ? <FirstStepIntro image={pickImage} name={pickName} label={pickLabel} steps={track} live={!reduced} onDone={w.seeIntro} /> : null}
    </View>
  );
}
