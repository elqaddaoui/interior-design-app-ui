/**
 * Home "tools card" settings and maths. Pure functions only (no React): the card, the admin preview and the tests share them.
 *
 * Where the settings live
 *  - GLOBAL (one value for every card): `settings.toolCards` = { height, textZone, textPlacement, fxEnabled, fxLowEnd }  (content_docs "settings" row).
 *    fxEnabled / fxLowEnd = the admin's "Transition availability" (see lib/toolCardFx.ts).
 *  - PER CARD: `tool.media.fx` (content_items "tools" row, media of type "slideshow"): animation type / effects / hold / speed / gradient.
 *    The pictures themselves are `tool.media.images`.
 * Card height, text zone and text placement are never read from a card; any old per-card `height` / `textZone` / `textPlacement` key is ignored.
 * The transition engine itself (catalogue, geometry, easing, timing) lives in lib/toolCardFx.ts.
 */
import type { Media, ToolCardFx, ToolCardGradient, ToolCardsGlobal, VideoAdvanced, VideoMode, VideoQuality } from '@/data/types';
import { advancedKey, cleanAdvanced, cleanVideoQuality } from './cardVideoPlan';
import { activeStudio, cleanStudio, studioKey, type StudioStyle } from './fxStudio';
import { DEFAULT_ENABLED, DEFAULT_LOW_END, FX_FADE, FX_MAX, clampHold, clampSpeed, effectiveEffect, enabledIds, resolveAvail, type FxAvail } from './toolCardFx';

export { FX_IDS, HOLD_MAX, HOLD_MIN, HOLD_STEP, SPEED_MAX, SPEED_MIN, SPEED_STEP, clampHold, clampSpeed } from './toolCardFx';

/* ------------------------------ constants ------------------------------ */
export const HEIGHT_MIN = 140;
export const HEIGHT_MAX = 420;
export const HEIGHT_STEP = 2;
export const HEIGHT_DEFAULT = 220;
/** Outside text mode: the picture never gets shorter than this. */
export const IMAGE_MIN_HEIGHT = 80;
/** Extra fade room above the text zone, on the image side (inside text mode). */
export const GRADIENT_PAD = 44;
/** Corner radius used when the app has no other card radius (the existing tool card is `rounded-2xl` = 16). */
export const CARD_RADIUS = 16;

export const GRADIENT_STRENGTH: Record<ToolCardGradient, number> = { soft: 0.55, medium: 0.75, strong: 0.9 };
/** The middle colour stop is always this share of the chosen strength. */
export const GRADIENT_MID = 0.55;

/* ------------------------------ resolved settings ------------------------------ */
export interface CardGlobal { height: number; textZone: 'top' | 'bottom'; textPlacement: 'inside' | 'outside'; videoMode: VideoMode; videoExtras: boolean; videoQuality: VideoQuality; /** Advanced render overrides ({} = none). */ videoAdv: VideoAdvanced; /** First Home card starts its first transition at once. */ instantFirst: boolean; /** The global Animation Studio style (null = none). */ studio: StudioStyle | null }
export interface ResolvedFx {
  mode: 'single' | 'multiple';
  /** Multiple mode: the kept effect ids (0 = cross-fade). `null` = never edited = every ENABLED effect. */
  effects: number[] | null;
  /** Single mode: the chosen effect id (0 = cross-fade). */
  effect: number;
  /** Hold time between two transitions, seconds. */
  hold: number;
  speed: number;
  gradient: ToolCardGradient;
  /** This card's own Animation Studio style (undefined = the card uses the global one). */
  studio?: StudioStyle;
}

const snap = (v: number) => Math.round(v / HEIGHT_STEP) * HEIGHT_STEP;
export const clampHeight = (v: unknown) => {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : HEIGHT_DEFAULT;
  return Math.min(HEIGHT_MAX, Math.max(HEIGHT_MIN, snap(n)));
};

/** The one global layout. Missing or invalid values fall back to 220px / bottom / text inside the picture. */
export function resolveGlobal(g?: ToolCardsGlobal): CardGlobal {
  return { height: clampHeight(g?.height), textZone: g?.textZone === 'top' ? 'top' : 'bottom', textPlacement: g?.textPlacement === 'outside' ? 'outside' : 'inside', videoMode: g?.videoMode === 'always' || g?.videoMode === 'off' ? g.videoMode : 'lowEnd', videoExtras: g?.videoExtras === true, videoQuality: cleanVideoQuality(g?.videoQuality), videoAdv: cleanAdvanced(g?.videoAdv), instantFirst: g?.instantFirst !== false, studio: activeStudio(g?.studio) };
}

/** Stable string of the advanced render settings ('' = none): select THIS from the store (an object would re-render on every store change). */
export const videoAdvKeyOf = (g?: ToolCardsGlobal): string => advancedKey(g?.videoAdv);

/** Stable string of the global style ('' = none): select THIS from the store so a card re-renders only when the style really changes. */
export const studioKeyOf = (g?: ToolCardsGlobal): string => studioKey(g?.studio);
/** The style a card really uses: its own when it has one (a default-valued own style means "plain"), else the global one. */
export function effectiveStudio(globalStudio: StudioStyle | null, fx: ResolvedFx): StudioStyle | null {
  return fx.studio !== undefined ? activeStudio(fx.studio) : globalStudio;
}
/**
 * Writes a change of the global tools-card settings WITHOUT losing the keys `resolveGlobal` does not return (the transition availability
 * lists and the Animation Studio style): the stored object is the base, the patch goes on top.
 */
export const patchGlobal = (stored: ToolCardsGlobal | undefined, patch: Partial<ToolCardsGlobal>): ToolCardsGlobal => ({ ...(stored ?? {}), ...patch });

/**
 * Stable string of the availability settings. A component that selects THIS from the store re-renders only when the
 * availability really changes (not when the height slider moves).
 */
export const availKey = (g?: ToolCardsGlobal): string => {
  const a = resolveAvail(g);
  return `${[...a.enabled].sort((x, y) => x - y).join(',')}|${[...a.lowEnd].sort((x, y) => x - y).join(',')}|${a.auto ? 1 : 0}`;
};
/** Inverse of availKey. */
export function availFromKey(key: string): FxAvail {
  const [en, lo, auto] = key.split('|');
  const ids = (s: string) => (s ? s.split(',').map(Number) : []);
  return { enabled: new Set(ids(en)), lowEnd: new Set(ids(lo)), auto: auto === '1' };
}
/** Keep the defaults reachable for callers that only import this module. */
export { DEFAULT_ENABLED, DEFAULT_LOW_END };

const validFx = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= FX_MAX;

/**
 * Per-card settings with defaults. A card that was never edited plays every enabled effect, hold 0.9s, 1x, Medium gradient.
 * Hold and speed are free values (0 - 5 s in 0.1 steps, 0.2x - 2x in 0.1 steps): stored values are clamped, so an old or hand-edited one can never
 * break the engine. The old key `pause` is still read when `hold` is missing.
 */
export function resolveFx(fx?: ToolCardFx): ResolvedFx {
  return {
    mode: fx?.mode === 'single' ? 'single' : 'multiple',
    // undefined = default (every enabled effect); an explicit empty list = nothing kept (still image).
    effects: fx?.effects ? [...new Set(fx.effects.filter(validFx))].sort((a, b) => a - b) : null,
    effect: validFx(fx?.effect) ? fx!.effect! : 1,
    hold: clampHold(fx?.hold ?? fx?.pause),
    speed: clampSpeed(fx?.speed),
    gradient: fx?.gradient === 'soft' || fx?.gradient === 'strong' ? fx.gradient : 'medium',
    studio: fx?.studio !== undefined ? cleanStudio(fx.studio) : undefined,
  };
}

/**
 * The effect ids a card asks for, before availability is applied: one in Single mode, the kept ones in Multiple mode
 * (or every enabled one when the card was never edited).
 */
export const requestedEffects = (fx: ResolvedFx, enabled: number[]): number[] => (fx.mode === 'single' ? [fx.effect] : fx.effects ?? enabled);

/**
 * The effects a card really plays, in order, after the availability rules (and, on a low-end phone, the low-end rules). Empty = still image.
 * Shared by the live engine and by the video renderer (which renders with `lowEnd = false`: a video costs the phone nothing, so it carries the full animation).
 */
export function cardEffectList(fx: ResolvedFx, avail: FxAvail, lowEnd: boolean, studio?: StudioStyle | null): number[] {
  // The Animation Studio's main transition replaces the card's own list: one transition on every card (it still follows the low-end rule).
  if (studio && studio.force > 0 && studio.force <= FX_MAX) return [effectiveEffect(studio.force, forceAvail(avail, studio.force), lowEnd)];
  const requested = requestedEffects(fx, enabledIds(avail));
  // Never edited and every effect disabled by the admin: the cross-fade (always available) plays.
  if (fx.mode === 'multiple' && fx.effects === null && requested.length === 0) return [FX_FADE];
  return requested.map((id) => effectiveEffect(id, avail, lowEnd));
}

/** A forced transition counts as enabled (the admin chose it explicitly); the low-end permission stays what the admin set. */
const forceAvail = (a: FxAvail, id: number): FxAvail => (a.enabled.has(id) ? a : { ...a, enabled: new Set([...a.enabled, id]) });

/** Stored shape for a card: drops any legacy per-card height / text zone / text placement / pause (those are global or renamed) and undefined keys. */
export function cleanFx(fx: ToolCardFx): ToolCardFx {
  const { height: _h, textZone: _z, textPlacement: _p, pause, ...rest } = fx as ToolCardFx & { height?: unknown; textZone?: unknown; textPlacement?: unknown };
  void _h; void _z; void _p;
  const out: ToolCardFx = { ...rest };
  if (out.hold === undefined && pause !== undefined) out.hold = resolveFx({ pause }).hold;
  (Object.keys(out) as (keyof ToolCardFx)[]).forEach((k) => { if (out[k] === undefined) delete out[k]; });
  return out;
}

/** The pictures of a slideshow media (empty strings dropped). Any other media type has none. */
export const slideshowImages = (media?: Media): string[] => (media?.type === 'slideshow' ? (media.images ?? []).filter((u) => typeof u === 'string' && u) : []);

/** Settings of a card: only a slideshow carries them; every other media uses the defaults (Medium gradient). */
export const mediaFx = (media?: Media): ResolvedFx => resolveFx(media?.type === 'slideshow' ? media.fx : undefined);

/* ------------------------------ layout ------------------------------ */
/**
 * Image height inside a card of total height `height`.
 * Inside text mode the picture fills the card. Outside mode it is the card minus the measured text zone, never below 80px.
 */
export const imageHeight = (height: number, inside: boolean, zoneHeight: number) => (inside ? height : Math.max(IMAGE_MIN_HEIGHT, height - Math.max(0, zoneHeight)));

/**
 * Transparent gradient behind inside text. `zone` = where the text sits. Stops run from the image side to the card edge:
 * transparent -> 55% of the strength -> the strength. Never a solid strip: the image-side stop is fully transparent.
 */
export function gradientFor(strength: ToolCardGradient, zone: 'top' | 'bottom') {
  const s = GRADIENT_STRENGTH[strength];
  const a = (v: number) => `rgba(0,0,0,${+v.toFixed(4)})`;
  const stops: [string, string, string] = [a(0), a(s * GRADIENT_MID), a(s)];
  return { colors: zone === 'bottom' ? stops : ([stops[2], stops[1], stops[0]] as [string, string, string]), locations: [0, 0.5, 1] as const, start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } };
}
