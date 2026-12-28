/** Compact game-like step headers (the choices stay high on small phones): level map, stamps, before/after, room, coach, paint roller. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, { Easing, ZoomIn, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { Icon } from '@/components/ui/Icon';
import { Txt } from '@/components/ui/Txt';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { Burst, CountUp, Fill, Pulse } from './fx';
import { STEP_ICON, TopBar, enter, useLeft, type DesignProps } from './shared';

const doneAt = (p: DesignProps, i: number) => i < p.index || (i === p.index && p.valid);

/** One line: the question of the step and how much is left. */
function Caption({ p }: { p: DesignProps }) {
  const { t } = useT();
  const left = useLeft(p.index, p.steps.length, p.valid);
  return (
    <Animated.View entering={enter(p.live, 120)} className="flex-row items-center justify-between mt-2" style={{ gap: 8 }}>
      <Txt className="text-[16px] font-black flex-1" numberOfLines={1}>{t(`wz.h_${p.steps[p.index]}`)}</Txt>
      <View className="rounded-full bg-soft px-3 h-6 justify-center"><Txt testID="wizard-left" className="text-[11px] font-extrabold">{left}</Txt></View>
    </Animated.View>
  );
}

function Frame({ p, children }: { p: DesignProps; children: React.ReactNode }) {
  return (
    <View className="pt-1 pb-2">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="mt-1">{children}<Burst shot={p.shot} /></View>
      <Caption p={p} />
    </View>
  );
}

/** Moves from the previous progress to the current one. */
function useProgress(p: DesignProps) {
  const v = useSharedValue(p.live ? p.from : p.to);
  useEffect(() => { v.value = p.live ? withDelay(150, withTiming(p.to, { duration: 750, easing: Easing.out(Easing.cubic) })) : p.to; }, [p.to, p.live, v]);
  return v;
}

const MAP_H = 82;
/** Level map: a named road; the marker hops to the current level, the gift waits at the end. */
export function LevelMap(p: DesignProps) {
  const { t, rtl } = useT();
  const { colors } = useTheme();
  const [w, setW] = useState(0);
  const n = p.steps.length + 1; // + the gift
  const point = (i: number) => {
    const x = 26 + (i * (w - 52)) / (n - 1);
    return { x: rtl ? w - x : x, y: i % 2 ? 36 : 46 };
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
    { translateY: a.y + (b.y - a.y) * hop.value - Math.sin(hop.value * Math.PI) * 18 },
  ] }));
  return (
    <Frame p={p}>
      <View className="rounded-2xl bg-surface2" style={{ height: MAP_H, direction: 'ltr' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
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
                  {gift ? null : <Txt className={`text-[9.5px] text-center ${i === p.index ? 'font-extrabold' : 'text-muted'}`} style={{ position: 'absolute', top: 34, left: -13, width: 60 }} numberOfLines={1}>{t(`wz.k_${p.steps[i]}`)}</Txt>}
                </View>
              );
            })}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -12, top: -40, width: 24, height: 28, alignItems: 'center' }, marker]}>
              <Icon name="map-marker" size={28} color={colors.primary} />
            </Animated.View>
          </>
        ) : null}
      </View>
    </Frame>
  );
}

function Stamp({ p, i, icon }: { p: DesignProps; i: number; icon: string }) {
  // Only the newest stamp slams down; the older ones are already on the card.
  const fresh = i === (p.valid ? p.index : p.index - 1);
  const v = useSharedValue(p.live && fresh ? 0 : 1);
  useEffect(() => { v.value = p.live && fresh ? withDelay(280, withSpring(1, { damping: 11, stiffness: 160 })) : 1; }, [fresh, p.live, v]);
  const s = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: 2.4 - 1.4 * v.value }, { rotate: `${-35 + 22 * v.value}deg` }] }));
  return (
    <Animated.View style={s} className="w-10 h-10 rounded-full bg-primary items-center justify-center">
      <View className="w-8 h-8 rounded-full border border-dashed items-center justify-center" style={{ borderColor: 'rgba(255,255,255,0.7)' }}><Icon name={icon} size={18} tone="onprimary" /></View>
    </Animated.View>
  );
}
/** Stamp card (the loyalty card that starts already stamped). */
export function Stamps(p: DesignProps) {
  const { t } = useT();
  const filled = p.steps.filter((_, i) => doneAt(p, i)).length;
  const full = filled === p.steps.length;
  return (
    <Frame p={p}>
      <View className="flex-row justify-between rounded-2xl bg-surface2 border border-line px-2 py-2">
        {p.steps.map((s, i) => (
          <View key={s} className="items-center flex-1">
            {doneAt(p, i) ? <Stamp p={p} i={i} icon={STEP_ICON[s]} /> : (
              <Pulse on={p.live && i === p.index} amount={0.12}>
                <View className={`w-10 h-10 rounded-full border-2 border-dashed items-center justify-center ${i === p.index ? 'border-primary' : 'border-line'}`}><Txt className="text-[14px] font-black text-muted">{i + 1}</Txt></View>
              </Pulse>
            )}
            <Txt className={`text-[10px] mt-0.5 ${i === p.index ? 'font-extrabold' : 'text-muted'}`} numberOfLines={1}>{t(`wz.k_${s}`)}</Txt>
          </View>
        ))}
        <View className="items-center flex-1">
          <Pulse on={p.live && full} amount={0.18}>
            <View className={`w-10 h-10 rounded-xl items-center justify-center ${full ? 'bg-primary' : 'bg-bg'}`}><Icon name={full ? 'gift-open-outline' : 'gift-outline'} size={22} tone={full ? 'onprimary' : 'muted'} /></View>
          </Pulse>
          <Txt className="text-[10px] mt-0.5 text-muted">{`${filled}/${p.steps.length}`}</Txt>
        </View>
      </View>
    </Frame>
  );
}

const SCENE_H = 92;
/** Before / after: the picture is blurred and dim; each finished step wipes more of it into colour, like a comparison slider. */
export function Reveal(p: DesignProps) {
  const { t, rtl } = useT();
  const { colors } = useTheme();
  const v = useProgress(p);
  const [w, setW] = useState(0);
  const side = rtl ? 'right' : 'left';
  const clip = useAnimatedStyle(() => ({ width: v.value * w }));
  return (
    <Frame p={p}>
      <View className="rounded-2xl overflow-hidden bg-surface2" style={{ height: SCENE_H }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {p.cover ? <Image source={{ uri: p.cover }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={14} /> : null}
        <View style={StyleSheet.absoluteFill} className="bg-black/45" />
        <Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, overflow: 'hidden', [side]: 0 }, clip]}>
          {p.cover ? <Image source={{ uri: p.cover }} style={{ position: 'absolute', top: 0, [side]: 0, width: w, height: SCENE_H }} contentFit="cover" /> : null}
          <View style={{ position: 'absolute', top: 0, bottom: 0, [rtl ? 'left' : 'right']: 0, width: 3, backgroundColor: colors.primary }} />
        </Animated.View>
        <View className="absolute bottom-1.5 end-1.5 flex-row items-center rounded-full bg-black/65 px-2.5 h-7" style={{ gap: 4 }}>
          <CountUp live={p.live} from={Math.round(p.from * 100)} value={Math.round(p.to * 100)} suffix="%" className="text-white text-[13px] font-black" />
          <Txt className="text-white/80 text-[10.5px] font-bold">{t('wz.revealed')}</Txt>
        </View>
      </View>
    </Frame>
  );
}

const FLOOR = 18;
/** Furniture in the order it arrives, each where it belongs: `x` is % from the left (a picture does not mirror), `y` px from the floor line or the ceiling. */
const PIECES: { icon: string; size: number; x: number; y: number; hang?: boolean }[] = [
  { icon: 'sofa', size: 56, x: 40, y: -9 },
  { icon: 'window-closed-variant', size: 38, x: 8, y: 26 },
  { icon: 'floor-lamp', size: 52, x: 63, y: -8 },
  { icon: 'image-frame', size: 28, x: 44, y: 40 },
  { icon: 'flower-tulip', size: 34, x: 26, y: -5 },
  { icon: 'ceiling-light', size: 30, x: 23, y: 0, hang: true },
];
/** A real little room (wall and floor): every finished step brings in furniture until it is complete. */
export function BuildRoom(p: DesignProps) {
  const { colors } = useTheme();
  const count = Math.round(p.to * PIECES.length);
  const before = Math.round(p.from * PIECES.length);
  return (
    <Frame p={p}>
      <View className="rounded-2xl overflow-hidden bg-surface2" style={{ height: SCENE_H, direction: 'ltr' }}>
        <View className="absolute start-0 end-0 bottom-0 bg-soft border-t-2 border-line" style={{ height: FLOOR }} />
        {PIECES.map((x, i) => (
          <View key={x.icon} style={{ position: 'absolute', left: `${x.x}%`, ...(x.hang ? { top: x.y } : { bottom: FLOOR + x.y }) }}>
            {i < count ? (
              <Animated.View entering={p.live && i >= before ? ZoomIn.springify().delay(200 + (i - before) * 180) : undefined}><Icon name={x.icon} size={x.size} color={colors.primary} /></Animated.View>
            ) : <View style={{ opacity: 0.2 }}><Icon name={x.icon} size={x.size} tone="muted" /></View>}
          </View>
        ))}
        <View className="absolute rounded-full bg-bg px-2.5 h-6 justify-center" style={{ top: 6, right: 8 }}>
          <CountUp live={p.live} from={Math.round(p.from * 100)} value={Math.round(p.to * 100)} suffix="%" className="text-[12px] font-black" />
        </View>
      </View>
    </Frame>
  );
}

/** A coach who cheers each choice over one segment per step. */
export function Coach(p: DesignProps) {
  const { t } = useT();
  const done = p.steps.filter((_, i) => doneAt(p, i)).length;
  const left = useLeft(p.index, p.steps.length, p.valid);
  const words = p.valid ? t(`wz.cheer${(p.index % 3) + 1}`) : t(`wz.h_${p.steps[p.index]}`);
  return (
    <View className="pt-1 pb-2">
      <TopBar title={p.title} onBack={p.onBack} onClose={p.onClose} />
      <View className="flex-row mt-1" style={{ gap: 4 }}>
        {p.steps.map((s, i) => <View key={s} style={{ flex: 1 }}><Fill live={p.live && i === done - 1} from={0} to={doneAt(p, i) ? 1 : 0} height={9} /></View>)}
      </View>
      <View className="flex-row items-center mt-2" style={{ gap: 8 }}>
        <Pulse on={p.live && p.valid} amount={0.08}>
          <View className="w-12 h-12 rounded-full bg-primary items-center justify-center"><Icon name={p.valid ? 'party-popper' : STEP_ICON[p.steps[p.index]]} size={25} tone="onprimary" /></View>
        </Pulse>
        <Animated.View key={words} entering={p.live ? ZoomIn.duration(260) : undefined} className="flex-1 rounded-2xl bg-surface2 border border-line px-3 py-1.5">
          <Txt className="text-[16px] font-black" numberOfLines={1}>{words}</Txt>
          <Txt testID="wizard-left" className="text-muted text-[11.5px] font-bold">{`${done}/${p.steps.length} · ${left}`}</Txt>
        </Animated.View>
      </View>
      <Burst shot={p.shot} />
    </View>
  );
}

const ROLLER = 40;
const WALL_H = 76;
/** A paint roller: the cylinder leads, the metal arm and the grip trail over the fresh paint. */
function Roller({ paint, metal }: { paint: string; metal: string }) {
  return (
    <Svg width={ROLLER} height={WALL_H - 10}>
      <Rect x={22} y={3} width={16} height={46} rx={7} fill={paint} stroke={metal} strokeWidth={2} />
      <Path d="M 22 26 L 12 26 L 12 44" stroke={metal} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Rect x={8} y={42} width={8} height={22} rx={4} fill={metal} />
    </Svg>
  );
}
/** Paint roller: the wall gets painted as the steps are done, with the share painted in large figures. */
export function PaintRoller(p: DesignProps) {
  const { t, rtl } = useT();
  const { colors } = useTheme();
  const v = useProgress(p);
  const [w, setW] = useState(0);
  const side = rtl ? 'right' : 'left';
  const paint = useAnimatedStyle(() => ({ width: v.value * w }));
  const roller = useAnimatedStyle(() => ({ transform: [{ translateX: (rtl ? -1 : 1) * Math.max(0, v.value * w - ROLLER + 8) }] }));
  const mood = p.to >= 1 ? t('wz.ready') : p.to >= 0.66 ? t('wz.mood3') : p.to >= 0.4 ? t('wz.mood2') : t('wz.mood1');
  return (
    <Frame p={p}>
      <View className="rounded-2xl overflow-hidden bg-surface2 border border-line" style={{ height: WALL_H, direction: 'ltr' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
        {/* three strokes of slightly different lengths, so the edge looks painted */}
        {[0, 1, 2].map((i) => (
          <Animated.View key={i} style={[{ position: 'absolute', top: (i * WALL_H) / 3 - 1, height: WALL_H / 3 + 1, [side]: 0, overflow: 'hidden' }, paint]}>
            <View style={{ flex: 1, [rtl ? 'marginLeft' : 'marginRight']: [6, 0, 10][i], borderRadius: 9, backgroundColor: colors.primary, opacity: 0.4 }} />
          </Animated.View>
        ))}
        <Animated.View style={[{ position: 'absolute', top: 5, [side]: 0, width: ROLLER }, roller]}>
          <View style={{ transform: [{ scaleX: rtl ? -1 : 1 }] }}><Roller paint={colors.primary} metal={colors.fg} /></View>
        </Animated.View>
        <View className="absolute top-0 bottom-0 justify-center" style={rtl ? { left: 12 } : { right: 12 }}>
          <View className="rounded-2xl bg-bg px-3 py-0.5 items-center">
            <CountUp live={p.live} from={Math.round(p.from * 100)} value={Math.round(p.to * 100)} suffix="%" className="text-[24px] leading-[31px] font-black" />
            <Txt className="text-[11px] font-extrabold">{mood}</Txt>
          </View>
        </View>
      </View>
    </Frame>
  );
}
