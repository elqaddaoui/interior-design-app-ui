import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Icon } from '@/components/ui/Icon';
import { Toggle } from '@/components/ui/Toggle';
import { Txt } from '@/components/ui/Txt';
import { useBackCheckpoint } from '@/hooks/useLeaveGuard';
import { useBp } from '@/hooks/useBp';
import { useDraftDoc } from '@/hooks/useDraftDoc';
import { useT } from '@/i18n';
import { FX_IDS, TIERS, TIER_ORDER, availToStored, resolveAvail, tierState, toggleTier, type FxAvail, type Tier } from '@/lib/toolCardFx';
import { deviceFactsText, resetLowEnd, useDeviceClass } from '@/lib/toolCardPerf';
import { patchGlobal } from '@/lib/toolCards';
import { useStore } from '@/store/useStore';
import { useTheme } from '@/theme/ThemeProvider';
import { BenchStage, type BenchResult } from './BenchStage';

/**
 * Global "Transition availability" popup: all 30 effects grouped by tier, two switches each.
 *  - Enabled: off = the effect can never be chosen or played anywhere (a card using it falls back to the nearest enabled Safe effect,
 *    or the cross-fade).
 *  - Allowed on low-end devices: off = low-end devices play the cross-fade instead (the switch is only meaningful when Enabled is on).
 *  - Buttons: Safe only / Enable all / Reset to defaults. Changes go to the shared store at once (live preview, Home cards), "Done" saves.
 *  - "Test on this phone": plays the effect 3 times on a sample card and reports the average frame time, dropped frames and a verdict.
 * The cross-fade is shown first and has no switches: it is always enabled and cannot be turned off.
 */
export function AvailabilityModal({ images, onClose }: { images: string[]; onClose: () => void }) {
  const { t } = useT();
  const { tablet, height: screenH } = useBp();
  const { style: themeStyle, colors } = useTheme();
  const settings = useDraftDoc('settings');
  const avail = resolveAvail(settings.draft.toolCards);
  const device = useDeviceClass();
  const lowEnd = device.low;
  const reason = device.reason;
  const factsText = deviceFactsText();
  const auto = avail.auto !== false;
  const setAuto = (on: boolean) => settings.patch({ toolCards: patchGlobal(useStore.getState().doc.settings.toolCards, { fxLowMode: on ? undefined : 'manual' }) });

  /** Writes a new availability into the shared store (live), keeping the other global settings (height, text zone). */
  const apply = useCallback((next: FxAvail) => settings.patch({ toolCards: patchGlobal(useStore.getState().doc.settings.toolCards, availToStored(next)) }), [settings]);
  const edit = (id: number, key: 'enabled' | 'lowEnd', on: boolean) => {
    const enabled = new Set(avail.enabled), low = new Set(avail.lowEnd);
    const set = key === 'enabled' ? enabled : low;
    if (on) set.add(id); else set.delete(id);
    // Turning an effect off everywhere also removes its low-end permission (it can no longer play at all).
    if (key === 'enabled' && !on) low.delete(id);
    apply({ ...avail, enabled, lowEnd: low });
  };
  /** A tier checkbox turns every effect of its tier on (none / some) or off (all); see toggleTier. */
  const tapTier = (tier: Tier) => apply(toggleTier(tier, avail));
  const TIER_ICON: Record<Tier, string> = { safe: 'shield-check-outline', medium: 'gauge', heavy: 'fire', creative: 'creation' };
  const TIER_TONE: Record<Tier, string> = { safe: '#1D9E75', medium: '#EF9F27', heavy: '#E24B4A', creative: '#8B5CF6' };

  const done = async () => { if (!settings.dirty || (await settings.save())) onClose(); };
  const cancel = () => { settings.discard(); onClose(); };
  useBackCheckpoint(true, cancel, 3);

  // One benchmark at a time.
  const [bench, setBench] = useState<{ id: number; run: number } | null>(null);
  const [results, setResults] = useState<Record<number, BenchResult>>({});
  const onProgress = useCallback((run: number) => setBench((b) => (b ? { ...b, run } : b)), []);
  const onBenchDone = useCallback((r: BenchResult) => { setBench((b) => { if (b) setResults((old) => ({ ...old, [b.id]: r })); return null; }); }, []);

  const verdictColor = (v: BenchResult['verdict']) => (v === 'smooth' ? '#1D9E75' : v === 'borderline' ? '#EF9F27' : '#E24B4A');
  const enabledCount = avail.enabled.size;

  const row = (id: number) => {
    const on = avail.enabled.has(id);
    const r = results[id];
    const testing = bench?.id === id;
    return (
      <View key={id} testID={`avail-row-${id}`} className="rounded-xl bg-surface2 px-3 py-2 mb-2" style={{ opacity: on ? 1 : 0.7 }}>
        <View className="flex-row items-center gap-2">
          <Txt className="w-6 text-muted text-[12px] font-bold">{id}</Txt>
          <Txt className="flex-1 text-[14px] font-semibold" numberOfLines={2}>{t(`tc.fx.${id}`)}</Txt>
        </View>
        <View className="flex-row items-center gap-4 mt-2">
          <View className="flex-row items-center gap-2 flex-1">
            <Toggle testID={`avail-en-${id}`} label={`${t('tc.enabledSw')} ${t(`tc.fx.${id}`)}`} value={on} onValueChange={(v) => edit(id, 'enabled', v)} />
            <Txt className="text-[12px] flex-1" numberOfLines={2}>{t('tc.enabledSw')}</Txt>
          </View>
          <View className="flex-row items-center gap-2 flex-1" style={{ opacity: on && !auto ? 1 : 0.4 }}>
            <Toggle testID={`avail-low-${id}`} label={`${t('tc.lowEndSw')} ${t(`tc.fx.${id}`)}`} value={on && (auto || avail.lowEnd.has(id))} disabled={!on || auto} onValueChange={(v) => edit(id, 'lowEnd', v)} />
            <Txt className="text-[12px] flex-1" numberOfLines={2}>{t('tc.lowEndSw')}</Txt>
          </View>
        </View>
        <View className="flex-row items-center gap-2 mt-2 flex-wrap">
          <Button testID={`avail-test-${id}`} size="sm" variant="soft" icon="speedometer" title={testing ? t('tc.testing', { n: bench?.run ?? 1 }) : t('tc.testPhone')} loading={testing} disabled={!!bench && !testing} onPress={() => { setResults(({ [id]: _drop, ...rest }) => { void _drop; return rest; }); setBench({ id, run: 0 }); }} />
          {r ? (
            <View testID={`avail-result-${id}`} className="flex-row items-center gap-2 flex-1">
              <View style={{ backgroundColor: verdictColor(r.verdict), borderRadius: 999, paddingHorizontal: 10, height: 24, justifyContent: 'center' }}>
                <Txt className="text-[12px] font-extrabold" style={{ color: '#fff' }}>{t(`tc.verdict.${r.verdict}`)}</Txt>
              </View>
              <Txt className="text-muted text-[12px] flex-1">{t('tc.testResult', { avg: r.avgMs.toFixed(1), dropped: r.dropped, frames: r.frames })}</Txt>
            </View>
          ) : null}
        </View>
        {testing ? <View className="mt-2"><BenchStage key={`${id}-${bench?.run === 0 ? 'a' : 'b'}`} effect={id} images={images} onProgress={onProgress} onDone={onBenchDone} /></View> : null}
      </View>
    );
  };

  return (
    <Modal visible transparent animationType={tablet ? 'fade' : 'slide'} onRequestClose={cancel} statusBarTranslucent>
      <View style={[themeStyle, { flex: 1 }]}>
        <Pressable onPress={cancel} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: tablet ? 'center' : 'flex-end', alignItems: 'center' }}>
          <Pressable onPress={() => {}} testID="avail-modal" className={`bg-bg w-full overflow-hidden ${tablet ? 'rounded-2xl max-w-[720px]' : 'rounded-t-2xl'}`} style={{ height: screenH * (tablet ? 0.9 : 0.94), width: tablet ? '92%' : '100%' }}>
            <View className="px-3 pt-2 pb-2 border-b border-line">
              <View className="flex-row items-center gap-2 mb-1">
                <Txt className="text-[16px] font-extrabold flex-1" accessibilityRole="header" numberOfLines={1}>{t('tc.availTitle')}</Txt>
                <Txt testID="avail-count" className="text-muted text-[12px] font-bold">{t('tc.availCount', { on: enabledCount, total: FX_IDS.length })}</Txt>
                <Pressable testID="avail-close" accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={cancel} hitSlop={8} className="w-8 h-8 rounded-full bg-surface2 items-center justify-center"><Icon name="close" size={18} /></Pressable>
              </View>
              {/* One checkbox per type of animation: it checks / unchecks every animation of the type (a dash = only some are on). */}
              <View testID="avail-tiers" className="rounded-xl bg-surface2 mt-1 overflow-hidden">
                {TIER_ORDER.map((tier, i) => {
                  const st = tierState(tier, avail);
                  const total = TIERS[tier].length;
                  const n = TIERS[tier].filter((id) => avail.enabled.has(id)).length;
                  return (
                    <Pressable key={tier} testID={`avail-tier-check-${tier}`} accessibilityRole="checkbox" accessibilityLabel={t(`tc.tier.${tier}`)} accessibilityState={{ checked: st === 'all' ? true : st === 'some' ? 'mixed' : false }} onPress={() => tapTier(tier)}
                      className={`flex-row items-center gap-3 px-3 ${i > 0 ? 'border-t border-line' : ''}`} style={{ minHeight: 46 }}>
                      <Checkbox testID={`avail-tier-box-${tier}`} label={t(`tc.tier.${tier}`)} state={st === 'all' ? true : st === 'some' ? 'mixed' : false} onPress={() => tapTier(tier)} />
                      <Icon name={TIER_ICON[tier]} size={18} color={TIER_TONE[tier]} />
                      <Txt className="flex-1 text-[14px] font-bold" numberOfLines={2}>{t(`tc.tier.${tier}`)}</Txt>
                      <View style={{ width: 38, height: 5, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' }}>
                        <View style={{ width: `${(n / total) * 100}%`, height: 5, backgroundColor: TIER_TONE[tier] }} />
                      </View>
                      <Txt testID={`avail-tier-count-${tier}`} className="text-muted text-[12px] font-bold" style={{ minWidth: 38, textAlign: 'center' }}>{n}/{total}</Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 12, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
              <Txt className="text-muted text-[12px] mb-2">{t('tc.availIntro')}</Txt>
              <View className="rounded-xl bg-surface2 px-3 py-2 mb-3 flex-row items-center gap-3">
                <Toggle testID="avail-auto" label={t('tc.autoLow')} value={auto} onValueChange={setAuto} />
                <View className="flex-1">
                  <Txt className="text-[13.5px] font-extrabold">{t('tc.autoLow')}</Txt>
                  <Txt className="text-muted text-[12px]">{t(auto ? 'tc.autoLowOn' : 'tc.autoLowOff')}</Txt>
                </View>
              </View>
              <View className="flex-row items-center gap-2 mb-3 flex-wrap">
                <Icon name={lowEnd ? 'speedometer-slow' : 'speedometer'} size={18} tone={lowEnd ? 'danger' : 'muted'} />
                <Txt testID="avail-device" className="text-[12px] flex-1">{lowEnd ? t('tc.devLow', { why: reason ? t(`tc.why.${reason}`) : '' }) : t('tc.devOk')}</Txt>
                {device.measured !== 'unknown' || factsText.includes('CPU') ? <Button testID="avail-reset-detection" size="sm" variant="soft" title={t('tc.resetDetection')} onPress={resetLowEnd} /> : null}
              </View>
              <Txt testID="avail-device-facts" className="text-muted text-[11px] mb-3">{factsText}{device.measured !== 'unknown' ? ` · ${t(`tc.measured.${device.measured}`)}` : ''}</Txt>
              <View className="rounded-xl px-3 py-2 mb-2 flex-row items-center gap-2" style={{ backgroundColor: colors.surface2 }}>
                <Txt className="w-6 text-muted text-[12px] font-bold">0</Txt>
                <Txt className="flex-1 text-[14px] font-semibold">{t('tc.fx.0')}</Txt>
                <Txt className="text-muted text-[12px]">{t('tc.alwaysOn')}</Txt>
              </View>
              {TIER_ORDER.map((tier) => (
                <View key={tier} testID={`avail-tier-${tier}`}>
                  <Txt className="font-extrabold text-[14px] mt-3 mb-2">{t(`tc.tier.${tier}`)}</Txt>
                  {[...TIERS[tier]].sort((a, b) => a - b).map(row)}
                </View>
              ))}
            </ScrollView>
            <View className="px-3 pt-2.5 pb-3 border-t border-line bg-bg">
              <Button testID="avail-done" title={t('common.done')} onPress={done} full />
            </View>
          </Pressable>
        </Pressable>
      </View>
    </Modal>
  );
}
