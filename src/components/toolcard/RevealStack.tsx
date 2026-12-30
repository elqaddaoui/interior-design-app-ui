import React, { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Icon } from '@/components/ui/Icon';
import { Shape } from './PieceShape';
import { StudioLayer } from './StudioExtras';
import { AURA_EDGE, AURA_TONES, AURA_WASH, MIN_SCALE, auraBandWidth, auraEnvelope, auraShift, backMotion, circleDiameter, decoAt, decoColor, decoCount, ease, extraRamp, featherPx, frontMotion, haloCount, haloFrame, layerFrame, layerGeometry, motionTransform, originPx, wipePivot, wipeR, withAlpha, type AuraTone, type Cfg, type Deco, type Extra, type FxDef } from '@/lib/toolCardFx';
import { studioHasExtras, type StudioStyle } from '@/lib/fxStudio';
import type { Quality } from '@/lib/deviceTier';
import { FxView } from './FxView';
import type { FrameFn, FxValues } from './fxTypes';

/**
 * The two identical layers of a card (L0, L1) + the optional extras.
 *
 * Layer = clipping container (overflow hidden) holding ONE photo of exactly the card's size. At rest one layer is FRONT (FULL state, static)
 * and the other is BACK (START state, invisible, holding the next photo). During a transition only the BACK container's transform / opacity
 * change, and the photo inside gets the exact inverse transform from the same progress `p`. Nothing else moves: no width / height / clip-path /
 * mask / blur. Every animated element is one pure `frame` function (see fxTypes.ts): a worklet on native, compositor keyframes on the web.
 *
 * z-order is plain React state, changed only while the layer is hidden (the BACK layer sits above FRONT, invisible until p > 0), so no
 * animated zIndex is needed and the role swap never changes what is on top.
 */
const WHITE = '#FFFFFF';
/** Above the layers: see-through copies of a feathered edge, then the light, then the decorative extras. */
const HALO_Z = 3;
const AURA_Z = 4;
const EXTRA_Z = 5;

type LayerProps = {
  idx: 0 | 1; uri: string | null; cfg: Cfg; W: number; H: number; pr: number; z: number; v: FxValues; raster: boolean;
  onLoad: (idx: 0 | 1, uri: string) => void; onError: (idx: 0 | 1, uri: string) => void;
};

/** Container + photo state of layer `idx`: FRONT = FULL (plus the departure motion of the effect covering it), BACK = the effect at `p`. */
function layerState(idx: 0 | 1, W: number, H: number, pr: number, p: number, back: number, c0: Cfg, c1: Cfg) {
  'worklet';
  const c = idx === 0 ? c0 : c1;
  if (back !== idx) {
    const f = layerFrame(c, W, H, pr, 1);
    const bc = idx === 0 ? c1 : c0;
    // The covered photo keeps growing / is pushed (same transform list at every p, so that keyframes interpolate function by function).
    if (bc.zo > 0 || bc.pu > 0) {
      const q = p > 0 ? ease(bc.e, p, bc.ep) : 0;
      return { o: 1, ct: f.ct, it: [...f.it, ...motionTransform(frontMotion(bc, W, H, q))] };
    }
    return { o: 1, ct: f.ct, it: f.it };
  }
  const q = p > 0 ? ease(c.e, p, c.ep) : 0;
  const f = layerFrame(c, W, H, pr, q);
  const o = p > 0 ? f.o : 0;
  // The incoming photo arrives zoomed in and settles while the window opens.
  return { o, ct: f.ct, it: c.zi > 0 ? [...f.it, ...motionTransform(backMotion(c, q))] : f.it };
}

function Layer({ idx, uri, cfg, W, H, pr, z, v, raster, onLoad, onError }: LayerProps) {
  const geo = useMemo(() => layerGeometry(cfg, W, H), [cfg, W, H]);
  // `cfg` is a dependency: the web driver re-reads the layer when it is reconfigured.
  const box = useMemo<FrameFn>(() => (p, _a, back, c0, c1) => {
    'worklet';
    const f = layerState(idx, W, H, pr, p, back, c0, c1);
    return { opacity: f.o, transform: f.ct };
  }, [idx, W, H, pr, cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const inner = useMemo<FrameFn>(() => (p, _a, back, c0, c1) => {
    'worklet';
    return { transform: layerState(idx, W, H, pr, p, back, c0, c1).it };
  }, [idx, W, H, pr, cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  // Native: rasterize the two layers only while a transition runs (the web driver sets `will-change` itself).
  const native = Platform.OS === 'web' ? null : { renderToHardwareTextureAndroid: raster, shouldRasterizeIOS: raster };
  return (
    <FxView v={v} frame={box} pointerEvents="none" style={[geo.box, { zIndex: z }]} {...native}>
      <FxView v={v} frame={inner} style={geo.inner}>
        {uri ? (
          <Image
            source={{ uri }} style={{ width: W, height: H }} contentFit="cover" contentPosition="center"
            cachePolicy="memory-disk" transition={0} recyclingKey={uri} accessible={false}
            onLoad={() => onLoad(idx, uri)} onDisplay={() => onLoad(idx, uri)} onError={() => onError(idx, uri)}
          />
        ) : null}
      </FxView>
    </FxView>
  );
}

/** One see-through copy of the incoming photo, a little ahead of the sharp window: together they are the feathered edge (see `haloFrame`). */
function Halo({ v, cfg, uri, W, H, pr, k, n }: { v: FxValues; cfg: Cfg; uri: string; W: number; H: number; pr: number; k: number; n: number }) {
  const geo = useMemo(() => layerGeometry(cfg, W, H), [cfg, W, H]);
  const box = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const f = haloFrame(cfg, W, H, pr, p > 0 ? ease(cfg.e, p, cfg.ep) : 0, k, n);
    return { opacity: active * f.o, transform: f.ct };
  }, [cfg, W, H, pr, k, n]);
  const inner = useMemo<FrameFn>(() => (p) => {
    'worklet';
    const q = p > 0 ? ease(cfg.e, p, cfg.ep) : 0;
    const f = haloFrame(cfg, W, H, pr, q, k, n);
    return { transform: cfg.zi > 0 ? [...f.it, ...motionTransform(backMotion(cfg, q))] : f.it };
  }, [cfg, W, H, pr, k, n]);
  return (
    <FxView v={v} frame={box} pointerEvents="none" style={[geo.box, { zIndex: HALO_Z }]}>
      <FxView v={v} frame={inner} style={geo.inner}>
        <Image source={{ uri }} style={{ width: W, height: H }} contentFit="cover" contentPosition="center" cachePolicy="memory-disk" transition={0} accessible={false} />
      </FxView>
    </FxView>
  );
}

/* ------------------------------ aura (iridescent light) ------------------------------ */
type Stops = readonly [string, string, ...string[]];

/** A pastel wash over the whole card whose colours drift sideways, then fade. */
function AuraWash({ v, cfg, tone, W, H }: { v: FxValues; cfg: Cfg; tone: AuraTone; W: number; H: number }) {
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    return { opacity: active * AURA_WASH * auraEnvelope(p), transform: [{ translateX: auraShift(cfg, W, p) }] };
  }, [cfg, W]);
  return (
    <FxView v={v} frame={frame} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 2 * W, height: H, zIndex: AURA_Z }}>
      <LinearGradient colors={AURA_TONES[tone] as unknown as Stops} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.35 }} style={StyleSheet.absoluteFill} />
    </FxView>
  );
}

/** A band of prism light centred on the soft edge of a wipe. */
function AuraBand({ v, cfg, tone, W, H, pr }: { v: FxValues; cfg: Cfg; tone: AuraTone; W: number; H: number; pr: number }) {
  const R = wipeR(W, H), L = 2 * R;
  const { x: px, y: py } = wipePivot(W, H);
  const band = auraBandWidth(cfg, W, H), mid = featherPx(cfg, W, H) / 2;
  const c = AURA_TONES[tone];
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const f = layerFrame(cfg, W, H, pr, ease(cfg.e, p, cfg.ep));
    return { opacity: active * AURA_EDGE * auraEnvelope(p), transform: f.ct };
  }, [cfg, W, H, pr]);
  return (
    <FxView v={v} frame={frame} pointerEvents="none" style={{ position: 'absolute', left: px - L, top: py - L, width: L, height: 2 * L, transformOrigin: '100% 50%', zIndex: AURA_Z }}>
      <LinearGradient colors={[withAlpha(c[0], 0), withAlpha(c[0], 0.55), withAlpha(c[1], 0.95), withAlpha(c[2], 0.55), withAlpha(c[3], 0)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={{ position: 'absolute', left: L + mid - band / 2, top: L - R, width: band, height: 2 * R }} />
    </FxView>
  );
}

/* ------------------------------ extras (optional visuals) ------------------------------ */
/** A small view riding the wipe edge: same container geometry and transform as the wipe window, no clipping, no photo. */
function WipeRider({ v, cfg, W, H, pr, x, accent }: { v: FxValues; cfg: Cfg; W: number; H: number; pr: number; x: Extra; accent: string }) {
  const L = 2 * wipeR(W, H);
  const { x: px, y: py } = wipePivot(W, H);
  const ride = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const f = layerFrame(cfg, W, H, pr, ease(cfg.e, p, cfg.ep));
    return { opacity: active, transform: f.ct };
  }, [cfg, W, H, pr]);
  const sparkle = useMemo<FrameFn>(() => (p) => {
    'worklet';
    return { opacity: Math.sin(Math.PI * Math.min(1, Math.max(0, p))) };
  }, []);
  const edge = (w: number, more: object) => ({ position: 'absolute', left: L - w, top: 0, width: w, height: 2 * L, ...more }) as const;
  return (
    <FxView v={v} frame={ride} pointerEvents="none" style={{ position: 'absolute', left: px - L, top: py - L, width: L, height: 2 * L, transformOrigin: '100% 50%', zIndex: EXTRA_Z }}>
      {x === 'line' || x === 'knob' || x === 'sparkle' || x === 'ribbon' ? <View style={{ position: 'absolute', left: L - 1, top: 0, width: 2, height: 2 * L, backgroundColor: WHITE }} /> : null}
      {x === 'knob' ? <View style={{ position: 'absolute', left: L - 15, top: L - 15, width: 30, height: 30, borderRadius: 15, backgroundColor: WHITE }} /> : null}
      {x === 'glow' ? <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.85)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={edge(32, {})} /> : null}
      {x === 'ribbon' ? (
        <LinearGradient colors={[withAlpha(accent, 0), withAlpha(accent, 0.55), WHITE]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={edge(64, {})} />
      ) : null}
      {x === 'colorbar' ? <View style={edge(16, { backgroundColor: accent })} /> : null}
      {x === 'shine' ? (
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={{ position: 'absolute', left: L - 20, top: 0, width: 40, height: 2 * L, transform: [{ skewX: '-20deg' }] }} />
      ) : null}
      {x === 'sparkle' ? (
        <FxView v={v} frame={sparkle} style={{ position: 'absolute', left: L - 7, top: L - H * 0.3, width: 14, height: H * 0.6, alignItems: 'center', justifyContent: 'space-between' }}>
          <Icon name="star" size={14} color={WHITE} /><Icon name="star" size={14} color={WHITE} /><Icon name="star" size={14} color={WHITE} />
        </FxView>
      ) : null}
    </FxView>
  );
}

/** Rect / circle growth at progress p (same formula as the layer: scale 0.2 -> 1). */
const grow = (cfg: Cfg, p: number) => {
  'worklet';
  const e = Math.min(1, Math.max(0, ease(cfg.e, p, cfg.ep)));
  return { e, s: MIN_SCALE + (1 - MIN_SCALE) * e };
};

/** One door: a 2px white line that travels with one edge of the growing window (horizontal doors: left / right, vertical: up / down). */
function Door({ v, cfg, W, H, vertical, sign }: { v: FxValues; cfg: Cfg; W: number; H: number; vertical: boolean; sign: 1 | -1 }) {
  const half = (vertical ? H : W) / 2;
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const { e, s } = grow(cfg, p);
    const t = sign * s * half;
    return { opacity: active * extraRamp(e), transform: [vertical ? { translateY: t } : { translateX: t }] };
  }, [cfg, half, vertical, sign]);
  const base = vertical
    ? ({ position: 'absolute', left: 0, top: Math.round(H / 2) - 1, width: W, height: 2, backgroundColor: WHITE, zIndex: EXTRA_Z } as const)
    : ({ position: 'absolute', left: Math.round(W / 2) - 1, top: 0, width: 2, height: H, backgroundColor: WHITE, zIndex: EXTRA_Z } as const);
  return <FxView v={v} frame={frame} pointerEvents="none" style={base} />;
}

/** Frame zoom: a 2px white frame the size of the card, scaling with the window about the same origin. */
function Frame({ v, cfg, W, H }: { v: FxValues; cfg: Cfg; W: number; H: number }) {
  const { x, y } = originPx(cfg, W, H);
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const { e, s } = grow(cfg, p);
    // A spinning window (kind 4) turns its frame with it: same rotate-then-scale order as the window's own transform.
    const turn = cfg.k === 4 ? [{ rotate: `${cfg.a0 * (1 - e)}deg` }] : [];
    return { opacity: active * extraRamp(e), transform: [...turn, { scaleX: s }, { scaleY: s }] };
  }, [cfg]);
  return <FxView v={v} frame={frame} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, borderWidth: 2, borderColor: WHITE, transformOrigin: `${x}px ${y}px`, zIndex: EXTRA_Z }} />;
}

/** Iris ring: a 2px white circle with the diameter of the circle container, scaling with it; it fades in the last 15% (out, so nothing pops). */
function Ring({ v, cfg, W, H }: { v: FxValues; cfg: Cfg; W: number; H: number }) {
  const { x, y } = originPx(cfg, W, H);
  const D = circleDiameter(cfg, W, H);
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const { e, s } = grow(cfg, p);
    return { opacity: active * extraRamp(e), transform: [{ scale: s }] };
  }, [cfg]);
  return <FxView v={v} frame={frame} pointerEvents="none" style={{ position: 'absolute', left: x - D / 2, top: y - D / 2, width: D, height: D, borderRadius: D / 2, borderWidth: 2, borderColor: WHITE, transformOrigin: '50% 50%', zIndex: EXTRA_Z }} />;
}

/** Iris flash: white overlay, opacity = sin(pi p) x 0.55. */
function Flash({ v }: { v: FxValues }) {
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    return { opacity: active * 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, p))) };
  }, []);
  return <FxView v={v} frame={frame} pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: WHITE, zIndex: EXTRA_Z }]} />;
}

/**
 * One Creative piece (dot, ring, diamond, plus, bar, triangle) riding the effect: position / scale / opacity / turn come from `decoAt`, the same
 * maths as the window it decorates. One frame function per piece, transform + opacity only.
 */
function DecoView({ v, cfg, deco, W, H, i, accent }: { v: FxValues; cfg: Cfg; deco: Deco; W: number; H: number; i: number; accent: string }) {
  const half = Math.ceil(deco.size * 0.75);
  const frame = useMemo<FrameFn>(() => (p, active) => {
    'worklet';
    const b = decoAt(deco, cfg, W, H, p, i);
    return { opacity: active * b.o, transform: [{ translateX: b.x - half }, { translateY: b.y - half }, { rotate: `${b.r}deg` }, { scale: b.s }] };
  }, [deco, cfg, W, H, i, half]);
  return (
    <FxView v={v} frame={frame} pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 2 * half, height: 2 * half, alignItems: 'center', justifyContent: 'center', zIndex: EXTRA_Z }}>
      <Shape shape={deco.shape} size={deco.size} color={decoColor(deco, i, accent)} />
    </FxView>
  );
}

const PIECES = Array.from({ length: 12 }, (_, i) => i);

/** The extras of one effect. They ride the same progress `p`. `uri` = the incoming picture (feathered effects draw copies of it). */
export function Extras({ v, cfg, def, W, H, pr, accent, uri, quality }: { v: FxValues; cfg: Cfg; def: FxDef; W: number; H: number; pr: number; accent: string; uri: string | null; quality: Quality }) {
  const n = decoCount(def);
  const pieces = def.deco && n ? PIECES.slice(0, n).map((i) => <DecoView key={i} v={v} cfg={cfg} deco={def.deco as Deco} W={W} H={H} i={i} accent={accent} />) : null;
  const halos = uri ? haloCount(def, quality) : 0;
  const aura = def.aura;
  let core: React.ReactNode = null;
  switch (def.extra) {
    case 'line': case 'knob': case 'glow': case 'colorbar': case 'sparkle': case 'shine': case 'ribbon':
      core = <WipeRider v={v} cfg={cfg} W={W} H={H} pr={pr} x={def.extra} accent={accent} />; break;
    case 'doorsH': core = <><Door v={v} cfg={cfg} W={W} H={H} vertical={false} sign={-1} /><Door v={v} cfg={cfg} W={W} H={H} vertical={false} sign={1} /></>; break;
    case 'doorsV': core = <><Door v={v} cfg={cfg} W={W} H={H} vertical sign={-1} /><Door v={v} cfg={cfg} W={W} H={H} vertical sign={1} /></>; break;
    case 'frame': core = <Frame v={v} cfg={cfg} W={W} H={H} />; break;
    case 'ring': core = <Ring v={v} cfg={cfg} W={W} H={H} />; break;
    case 'flash': core = <Flash v={v} />; break;
    default: break;
  }
  return (
    <>
      {Array.from({ length: halos }, (_, i) => <Halo key={`h${i}`} v={v} cfg={cfg} uri={uri as string} W={W} H={H} pr={pr} k={i + 1} n={halos} />)}
      {aura && aura.mode !== 'edge' ? <AuraWash v={v} cfg={cfg} tone={aura.tone} W={W} H={H} /> : null}
      {aura && aura.mode !== 'wash' && cfg.k === 1 ? <AuraBand v={v} cfg={cfg} tone={aura.tone} W={W} H={H} pr={pr} /> : null}
      {core}
      {pieces}
    </>
  );
}

/** The stage content: exactly W x H, always LTR (RTL is handled by the effects' maths; a photo is never mirrored). */
export function RevealStack({ W, H, pr, v, uris, cfgs, back, raster, extra, studio, accent, onLoad, onError, quality = 'high' }: {
  W: number; H: number; pr: number; v: FxValues; uris: [string | null, string | null]; cfgs: [Cfg, Cfg]; back: 0 | 1; raster: boolean;
  extra: { def: FxDef; cfg: Cfg } | null;
  /** The Animation Studio style drawn over the transition (bar, pieces, tint). Null / without extras = nothing is drawn. */
  studio?: { def: FxDef; cfg: Cfg; style: StudioStyle } | null; accent: string; onLoad: (idx: 0 | 1, uri: string) => void; onError: (idx: 0 | 1, uri: string) => void;
  /** Device class: only changes how finely the feathered edge is built, never what is drawn. */
  quality?: Quality;
}) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, overflow: 'hidden', direction: 'ltr' }}>
      <Layer idx={0} uri={uris[0]} cfg={cfgs[0]} W={W} H={H} pr={pr} z={back === 0 ? 2 : 1} v={v} raster={raster} onLoad={onLoad} onError={onError} />
      <Layer idx={1} uri={uris[1]} cfg={cfgs[1]} W={W} H={H} pr={pr} z={back === 1 ? 2 : 1} v={v} raster={raster} onLoad={onLoad} onError={onError} />
      {extra ? <Extras v={v} cfg={extra.cfg} def={extra.def} W={W} H={H} pr={pr} accent={accent} uri={uris[back]} quality={quality} /> : null}
      {studio && studioHasExtras(studio.style) ? <StudioLayer v={v} cfg={studio.cfg} def={studio.def} style={studio.style} W={W} H={H} pr={pr} accent={accent} /> : null}
    </View>
  );
}
