/** Game-like step headers: level map, stamp card, hidden picture, room being built, coach, gauge. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, FadeOut, ZoomIn, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { Icon } from '@/components/ui/Icon';
import { Txt } from '@/components/ui/Txt';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { Burst, CountUp, Fill, Pulse } from './fx';
import { STEP_ICON, TopBar, enter, useLeft, type DesignProps } from './shared';

const doneAt = (p: DesignProps, i: number) => i < p.index || (i === p.index && p.valid);

/** The question of the step and how much is left, under the drawing. */
function Caption({ p, note }: { p: DesignProps; note?: string }) {
  const { t } = useT();
  const left = useLeft(p.index, p.steps.length, p.valid);
  return (
    <Animated.View entering={enter(p.live, 120)} className="flex-row items-center justify-between mt-2.5" style={{ gap: 8 }}>
      <View className="flex-1">
        <Txt className="text-[18px] font-black">{t(`wz.h_${p.steps[p.index]}`)}</Txt>
        {note ? <Txt className="text-muted text-[12px] font-bold">{note}</Txt> : null}
      </View>
      <View className="rounded-full bg-soft px-3 h-7 justify-center"><Txt testID="wizard-left" className="text-[11.5px] font-extrabold">{left}</Txt></View>
    </Animated.View>
  );
}

const MAP_H = 118;
/** Level map: a winding road; the marker hops to the current level, the gift waits at the end. */
export function LevelMap(p: DesignProps) {
  const { rtl } = useT();
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const n = p.steps.length + 1; // + the gift
  const point = (i: number) => {
    const x = 26 + (i * (w - 52)) / (n - 1);
    return { x: rtl ? w - x : x, y: i % 2 ? 42 : 90 };
  };
  const road = (a: number, b: number) => {
    const s = point(a), e = point(b), mx = (s.x + e.x) / 2;
    return `M ${s.x} ${s.y} C ${mx} ${s.y} ${mx} ${e.y} ${e.x} ${e.y}`;
  };
  const here = p.valid ? p.index + 1 : p.index;
  const hop = useSharedValue(p.live ? 0 : 1);
  useEffect(() => { if (w) { hop.value = p.live ? 0 : 1; if (p.live) hop.value = withDelay(200, withTiming(1, { duration: 800, easing: Easing.inOut(Easing.cubic) })); } }, [here, w, p.live, hop]);
  const a = w ? point(Math.max(0, here - 1)) : { x: 0, y: 0 };
  const b = w ? point(here) : { x: 0, y: 0 };
  const marker = useAnimatedStyle(() => ({ transform: [
    { translateX: a.x + (b.x - a.x) * hop.value },
    { translateY: a.y + (b.y - a.y) * hop.value - Math.sin(hop.value * Math.PI) * 26 },
  ] }));
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="rounded-3xl bg-surface2 mt-2" style={{ height: MAP_H, direction: 'ltr' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {w ? (
          <>
            <Svg width={w} height={MAP_H} style={StyleSheet.absoluteFill}>
              {Array.from({ length: n - 1 }).map((_, i) => (
                <Path key={i} d={road(i, i + 1)} stroke={i < here ? colors.primary : colors.line} strokeWidth={i < here ? 7 : 5} strokeLinecap="round" strokeDasharray={i < here ? undefined : '2 10'} fill="none" />
              ))}
            </Svg>
            {Array.from({ length: n }).map((_, i) => {
              const gift = i === n - 1;
              const s = gift ? undefined : p.slots[i];
              const done = i < here;
              const c = point(i);
              return (
                <View key={i} style={{ position: 'absolute', left: c.x - 17, top: c.y - 17, width: 34, height: 34 }}>
                  <Pulse on={p.live && (i === here || (gift && here === n - 1))} amount={0.14}>
                    <View className={`w-[34px] h-[34px] rounded-full overflow-hidden items-center justify-center border-2 ${done ? 'bg-primary border-primary' : i === here ? 'bg-bg border-primary' : 'bg-bg border-line'}`}>
                      {s?.image && done ? <Image source={{ uri: s.image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : <Icon name={gift ? 'gift-outline' : done ? 'check' : STEP_ICON[p.steps[i]]} size={18} tone={done ? 'onprimary' : i === here ? 'fg' : 'muted'} />}
                    </View>
                  </Pulse>
                </View>
              );
            })}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -12, top: -44, width: 24, height: 28, alignItems: 'center' }, marker]}>
              <Icon name="map-marker" size={28} color={colors.primary} />
            </Animated.View>
          </>
        ) : null}
        <Burst shot={p.shot} />
      </View>
      <Caption p={p} />
    </View>
  );
}

function Stamp({ p, i, icon }: { p: DesignProps; i: number; icon: string }) {
  // Only the newest stamp slams down; the older ones are already on the card.
  const fresh = i === (p.valid ? p.index : p.index - 1);
  const v = useSharedValue(p.live && fresh ? 0 : 1);
  useEffect(() => { v.value = p.live && fresh ? withDelay(280, withSpring(1, { damping: 11, stiffness: 160 })) : 1; }, [fresh, p.live, v]);
  const s = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: 2.4 - 1.4 * v.value }, { rotate: `${-35 + 22 * v.value}deg` }] }));
  return (
    <Animated.View style={s} className="w-12 h-12 rounded-full bg-primary items-center justify-center">
      <View className="w-10 h-10 rounded-full border border-dashed items-center justify-center" style={{ borderColor: 'rgba(255,255,255,0.7)' }}><Icon name={icon} size={20} tone="onprimary" /></View>
    </Animated.View>
  );
}
/** Stamp card (the loyalty card that starts already stamped). */
export function Stamps(p: DesignProps) {
  const { t } = useT();
  const filled = p.steps.filter((_, i) => doneAt(p, i)).length;
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="rounded-3xl bg-surface2 border border-line p-3 mt-2">
        <View className="flex-row items-center justify-between mb-2.5">
          <Txt className="text-[13px] font-extrabold">{t('wz.stampCard')}</Txt>
          <Txt className="text-[12px] font-black text-muted">{t('wz.stamps', { n: filled, total: p.steps.length })}</Txt>
        </View>
        <View className="flex-row justify-between">
          {p.steps.map((s, i) => (
            <View key={s} className="items-center flex-1">
              {doneAt(p, i) ? <Stamp p={p} i={i} icon={STEP_ICON[s]} /> : (
                <Pulse on={p.live && i === p.index} amount={0.12}>
                  <View className={`w-12 h-12 rounded-full border-2 border-dashed items-center justify-center ${i === p.index ? 'border-primary' : 'border-line'}`}><Txt className="text-[15px] font-black text-muted">{i + 1}</Txt></View>
                </Pulse>
              )}
              <Txt className={`text-[10.5px] mt-1 ${i === p.index ? 'font-extrabold' : 'text-muted'}`} numberOfLines={1}>{t(`wz.k_${s}`)}</Txt>
            </View>
          ))}
          <View className="items-center flex-1">
            <Pulse on={p.live && filled === p.steps.length} amount={0.18}>
              <View className={`w-12 h-12 rounded-2xl items-center justify-center ${filled === p.steps.length ? 'bg-primary' : 'bg-bg'}`}><Icon name={filled === p.steps.length ? 'gift-open-outline' : 'gift-outline'} size={24} tone={filled === p.steps.length ? 'onprimary' : 'muted'} /></View>
            </Pulse>
          </View>
        </View>
        <Burst shot={p.shot} />
      </View>
      <Caption p={p} />
    </View>
  );
}

const COLS = 8;
const ROWS = 4;
const TILES = COLS * ROWS;
/** Fixed scattered order in which the tiles go. */
const ORDER = Array.from({ length: TILES }, (_, i) => (i * 13) % TILES);
/** Hidden picture: every finished step removes a share of the tiles. */
export function Reveal(p: DesignProps) {
  const { t } = useT();
  const open = Math.round(p.to * TILES);
  const before = Math.round(p.from * TILES);
  const [shown, setShown] = useState(p.live ? before : open);
  useEffect(() => { const timer = setTimeout(() => setShown(open), p.live ? 250 : 0); return () => clearTimeout(timer); }, [open, p.live]);
  const gone = new Set(ORDER.slice(0, shown));
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="rounded-3xl overflow-hidden bg-surface2 mt-2" style={{ height: 136 }}>
        {p.cover ? <Image source={{ uri: p.cover }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}
        <View style={[StyleSheet.absoluteFill, { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {Array.from({ length: TILES }, (_, i) => (
            <View key={i} style={{ width: `${100 / COLS}%`, height: `${100 / ROWS}%` }}>
              {gone.has(i) ? null : (
                <Animated.View exiting={p.live ? FadeOut.delay((ORDER.indexOf(i) - before) * 45).duration(300) : undefined} style={{ flex: 1 }} className="bg-surface2 border border-line items-center justify-center">
                  {i % 7 === 3 ? <Icon name="help" size={13} tone="muted" /> : null}
                </Animated.View>
              )}
            </View>
          ))}
        </View>
        <View className="absolute bottom-2 end-2 flex-row items-center rounded-full bg-black/65 px-3 h-8" style={{ gap: 5 }}>
          <CountUp live={p.live} from={Math.round(p.from * 100)} value={Math.round(p.to * 100)} suffix="%" className="text-white text-[14px] font-black" />
          <Txt className="text-white/80 text-[11px] font-bold">{t('wz.revealed')}</Txt>
        </View>
        <Burst shot={p.shot} />
      </View>
      <Caption p={p} note={t('wz.revealHint')} />
    </View>
  );
}

/** Pieces of the room, in the order they arrive: position in % of the scene. */
const PIECES = [
  { icon: 'window-closed-variant', size: 40, left: 10, top: 10 },
  { icon: 'sofa', size: 62, left: 38, top: 44 },
  { icon: 'floor-lamp', size: 52, left: 70, top: 34 },
  { icon: 'image-frame', size: 34, left: 45, top: 8 },
  { icon: 'flower-tulip', size: 34, left: 18, top: 62 },
  { icon: 'ceiling-light', size: 34, left: 68, top: 0 },
];
/** The room furnishes itself as the steps are done. */
export function BuildRoom(p: DesignProps) {
  const { t } = useT();
  const { colors } = useTheme();
  const count = Math.round(p.to * PIECES.length);
  const before = Math.round(p.from * PIECES.length);
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="rounded-3xl overflow-hidden bg-surface2 mt-2" style={{ height: 130 }}>
        <View className="absolute start-0 end-0 bottom-0 bg-soft border-t border-line" style={{ height: 30 }} />
        {PIECES.map((x, i) => (
          <View key={x.icon} style={{ position: 'absolute', left: `${x.left}%`, top: `${x.top}%` }}>
            {i < count ? (
              <Animated.View entering={p.live && i >= before ? ZoomIn.springify().delay(200 + (i - before) * 180) : undefined}><Icon name={x.icon} size={x.size} color={colors.primary} /></Animated.View>
            ) : <View style={{ opacity: 0.18 }}><Icon name={x.icon} size={x.size} tone="muted" /></View>}
          </View>
        ))}
        <Burst shot={p.shot} />
      </View>
      <View className="mt-2"><Fill live={p.live} from={p.from} to={p.to} height={6} /></View>
      <Caption p={p} note={t('wz.building')} />
    </View>
  );
}

/** A coach who cheers each choice, one thick bar and a streak counter. */
export function Coach(p: DesignProps) {
  const { t } = useT();
  const streak = p.steps.filter((_, i) => doneAt(p, i)).length;
  const left = useLeft(p.index, p.steps.length, p.valid);
  const words = p.valid ? t(`wz.cheer${(p.index % 3) + 1}`) : t(`wz.h_${p.steps[p.index]}`);
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="flex-row items-center mt-2" style={{ gap: 10 }}>
        <View className="flex-1"><Fill live={p.live} from={p.from} to={p.to} height={18} /></View>
        <Animated.View key={streak} entering={p.live ? ZoomIn.springify().delay(350) : undefined} className="flex-row items-center rounded-full bg-soft px-2.5 h-8" style={{ gap: 3 }}>
          <Icon name="fire" size={17} tone="primary" /><Txt className="text-[14px] font-black">{t('wz.combo', { n: streak })}</Txt>
        </Animated.View>
      </View>
      <View className="flex-row items-end mt-3" style={{ gap: 8 }}>
        <Pulse on={p.live} amount={0.08}>
          <View className="w-14 h-14 rounded-full bg-primary items-center justify-center"><Icon name={p.valid ? 'party-popper' : 'robot-happy-outline'} size={30} tone="onprimary" /></View>
        </Pulse>
        <Animated.View key={words} entering={p.live ? ZoomIn.duration(260) : undefined} className="flex-1 rounded-2xl bg-surface2 border border-line px-3.5 py-2.5">
          <Txt className="text-[17px] font-black">{words}</Txt>
          <Txt testID="wizard-left" className="text-muted text-[12px] font-bold">{left}</Txt>
        </Animated.View>
      </View>
      <Burst shot={p.shot} />
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const R = 74;
const ARC = Math.PI * R;
const HALF = `M ${90 - R} 88 A ${R} ${R} 0 0 1 ${90 + R} 88`;
/** Speedometer: the needle climbs towards "ready". */
export function Gauge(p: DesignProps) {
  const { t, rtl } = useT();
  const { colors } = useTheme();
  const v = useSharedValue(p.live ? p.from : p.to);
  useEffect(() => { v.value = p.live ? withDelay(150, withSpring(p.to, { damping: 10, stiffness: 70 })) : p.to; }, [p.to, p.live, v]);
  const arc = useAnimatedProps(() => ({ strokeDashoffset: ARC * (1 - Math.min(1, Math.max(0, v.value))) }));
  const needle = useAnimatedStyle(() => ({ transform: [{ rotate: `${-90 + 180 * v.value}deg` }] }));
  const mood = p.to >= 1 ? t('wz.ready') : p.to >= 0.66 ? t('wz.mood3') : p.to >= 0.4 ? t('wz.mood2') : t('wz.mood1');
  return (
    <View className="pt-2 pb-3">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="flex-row items-center rounded-3xl bg-surface2 mt-2 p-3" style={{ gap: 12 }}>
        <View style={{ width: 180, height: 96, direction: 'ltr', transform: [{ scaleX: rtl ? -1 : 1 }] }}>
          <Svg width={180} height={96}>
            <Path d={HALF} stroke={colors.line} strokeWidth={14} strokeLinecap="round" fill="none" />
            <AnimatedPath d={HALF} stroke={colors.primary} strokeWidth={14} strokeLinecap="round" fill="none" strokeDasharray={`${ARC} ${ARC}`} animatedProps={arc} />
          </Svg>
          {/* A square centred on the arc's pivot: rotating it turns the needle. */}
          <Animated.View style={[{ position: 'absolute', left: 90 - 54, top: 88 - 54, width: 108, height: 108, alignItems: 'center' }, needle]}>
            <View style={{ width: 5, height: 56, borderRadius: 3, backgroundColor: colors.fg }} />
          </Animated.View>
          <View style={{ position: 'absolute', left: 82, top: 80, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.fg }} />
        </View>
        <View className="flex-1 items-center">
          <CountUp live={p.live} from={Math.round(p.from * 100)} value={Math.round(p.to * 100)} suffix="%" className="text-[30px] leading-[38px] font-black" />
          <Txt className="text-[13px] font-extrabold text-center">{mood}</Txt>
        </View>
        <Burst shot={p.shot} />
      </View>
      <Caption p={p} />
    </View>
  );
}
