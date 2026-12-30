/**
 * Runtime guards of the animated home cards.
 *  - VISIBILITY: every card with ANY part on screen animates (even a few pixels); cards outside the viewport, other tabs (screen not focused)
 *    and a backgrounded app pause (pause = hold: no timer, no transition), which is what saves the CPU on phones.
 *  - LOW-END: see lib/deviceTier.ts. Preferences (reduce-motion, data saver) + hardware facts (RAM, 32-bit, old Android, web cores, CPU, GPU) +
 *    frame times measured on this very device (several transitions, warm-up excluded, expires after a week). By default a low-end device
 *    plays every effect and element; only in manual mode is it limited to the admin's low-end list (else the cross-fade, no extras).
 *  - DEV LOG: image load state and dropped frames (development builds only).
 */
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';
import { AppState, Dimensions, Platform, type View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import * as Device from 'expo-device';
import { storage } from '@/data/mock/storage';
import { EVIDENCE_TTL_MS, addOutcome, classifyDevice, judgeTransition, measuredVerdict, type DeviceClass, type DeviceSignals, type Evidence, type FrameStats, type Measured, type Outcome } from './deviceTier';

/** Development-only log (image load state, dropped frames). Silent in production. */
export function fxLog(...args: unknown[]) {
  if (__DEV__) console.log('[toolcard]', ...args);
}

/* ------------------------------ visibility measurement ------------------------------ */
const NEAR_MARGIN = 300;
/** Native polling period for the on-screen check (cheap: one measure per card). Short, so a card that has just entered starts quickly. */
const POLL_MS = 250;

/**
 * `visible` = ANY part of the card (even a few pixels) is on screen, the app is in the foreground and the screen is focused.
 *             Every visible card animates; a card outside the viewport does not (no timer, no transition: nothing runs, to save the CPU).
 * `near`    = within 300px of the viewport: images start loading (lazy loading).
 * Web uses IntersectionObserver (two thresholds: 0 and a tiny one, so one pixel of overlap already counts; edges that only touch do not).
 * Native measures the card in the window (this home list is a plain ScrollView, so FlatList's onViewableItemsChanged does not exist here).
 * There is no contest between cards any more: the old "only the most visible card animates" rule is gone.
 */
export function useOnScreen(ref: RefObject<View | null>) {
  const focused = useIsFocused();
  const [state, setState] = useState({ shown: false, near: Platform.OS !== 'web', known: false });
  const [foreground, setForeground] = useState(true);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const sync = () => setForeground(!document.hidden);
      document.addEventListener('visibilitychange', sync);
      sync();
      return () => document.removeEventListener('visibilitychange', sync);
    }
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (Platform.OS === 'web') {
      const element = ref.current as unknown as Element | null;
      if (!element || typeof IntersectionObserver === 'undefined') { setState({ shown: true, near: true, known: true }); return; }
      const a = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        const shown = entry.isIntersecting && entry.intersectionRatio > 0;
        setState((old) => (old.shown === shown && old.known ? old : { ...old, shown, known: true }));
      }, { threshold: [0, 0.001] });
      const b = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1];
        setState((old) => (old.near === entry.isIntersecting ? old : { ...old, near: entry.isIntersecting }));
      }, { rootMargin: `${NEAR_MARGIN}px`, threshold: 0.01 });
      a.observe(element); b.observe(element);
      return () => { a.disconnect(); b.disconnect(); };
    }
    const poll = () => ref.current?.measureInWindow((_x, y, _w, h) => {
      const screenH = Dimensions.get('window').height;
      const shown = h > 0 && y < screenH && y + h > 0;
      const near = h > 0 && y + h > -NEAR_MARGIN && y < screenH + NEAR_MARGIN;
      setState((old) => (old.shown === shown && old.near === near && old.known ? old : { shown, near, known: true }));
    });
    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => clearInterval(timer);
  }, [ref]);
  return { visible: state.shown && focused && foreground, near: state.near, /** The first real measurement has arrived (before it, `visible` is only a guess). */ known: state.known };
}

/* ------------------------------ device capability ------------------------------ */
/** The GPU name from a throw-away WebGL context (released at once). */
function readGpu(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl') as WebGLRenderingContext | null;
    if (!gl) return null;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name || null;
  } catch { return null; }
}

/** CPU speed probe: a fixed arithmetic / memory loop for 3 x 8 ms; the best round counts (a busy page can only make a device look slower). */
function probeCpu(): number {
  const a = new Float64Array(65536);
  let j = 1, best = 0;
  for (let round = 0; round < 3; round++) {
    const t0 = performance.now();
    let n = 0, t = t0;
    while (t - t0 < 8) {
      for (let i = 0; i < 5000; i++) { j = (Math.imul(j, 1103515245) + 12345) & 65535; a[j] = a[j] * 0.5 + Math.sqrt(i & 1023); }
      n += 5000;
      t = performance.now();
    }
    best = Math.max(best, n / (t - t0));
  }
  return a[7] < 0 ? 0 : Math.round(best);
}

/** Static hardware / browser facts. `reducedMotion` is added live by the hook; the CPU score arrives a moment after start-up (web). */
function readSignals(): Omit<DeviceSignals, 'reducedMotion'> {
  if (Platform.OS === 'web') {
    const n = (typeof navigator === 'undefined' ? {} : navigator) as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    return {
      platform: 'web',
      memoryBytes: typeof n.deviceMemory === 'number' ? n.deviceMemory * GB : null,
      cores: typeof n.hardwareConcurrency === 'number' ? n.hardwareConcurrency : null,
      apiLevel: null, is64bit: null, saveData: n.connection?.saveData === true,
    };
  }
  const archs = Device.supportedCpuArchitectures;
  return {
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    memoryBytes: Device.totalMemory ?? null,
    cores: null,
    apiLevel: Platform.OS === 'android' ? Device.platformApiLevel ?? null : null,
    // Every iPhone that runs this app is 64-bit; on Android a phone that lists no 64-bit ABI is a 2013-2017 device.
    is64bit: Platform.OS === 'ios' ? true : archs && archs.length ? archs.some((a) => /64/.test(a)) : null,
    saveData: false,
  };
}
const GB = 1024 * 1024 * 1024;
let staticSignals = readSignals();

const STORE_KEY = 'fxEvidence';
let evidence: Evidence | null = null;
const lowListeners = new Set<() => void>();
let version = 0;
const notify = () => { version += 1; lowListeners.forEach((fn) => fn()); };

/* ------------------------------ automatic probe (web) ------------------------------ */
/** Stored probe result. The best score of the last week is kept, so one start-up on a busy phone does not stick. */
const PROBE_KEY = 'fxProbe';
interface Probe { at: number; cpu: number }
async function runProbe() {
  const stored = await storage.read<Probe>(PROBE_KEY).catch(() => null);
  const fresh = stored && typeof stored.cpu === 'number' && Date.now() - stored.at < EVIDENCE_TTL_MS ? stored : null;
  if (fresh) { staticSignals = { ...staticSignals, cpuScore: fresh.cpu }; notify(); }
  const cpu = Math.max(probeCpu(), fresh?.cpu ?? 0);
  staticSignals = { ...staticSignals, cpuScore: cpu };
  void storage.write(PROBE_KEY, { at: fresh?.at ?? Date.now(), cpu });
  fxLog(`device probe: cpu ${cpu} it/ms, gpu ${staticSignals.gpu ?? 'hidden'}`);
  notify();
}
if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof document !== 'undefined') {
  staticSignals = { ...staticSignals, gpu: readGpu() };
  // After the first paint, when the start-up work has calmed down.
  const later = () => setTimeout(() => void runProbe(), 600);
  if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
}
/** Evidence of an earlier session is restored at startup; it is only used while it is less than a week old. */
void storage.read<Evidence>(STORE_KEY).then((v) => {
  if (v && Array.isArray(v.runs) && typeof v.at === 'number' && !evidence) { evidence = { at: v.at, runs: v.runs.filter((r) => typeof r === 'boolean') }; notify(); }
});
// The previous version stored a permanent boolean verdict that wrongly condemned healthy phones: forget it.
void storage.write('fxLowEnd', false);

/** Verdict of the measurements (a primitive: safe as a useSyncExternalStore snapshot). */
const measuredNow = (): Measured => measuredVerdict(evidence, Date.now());

/** Records the frame times of one transition played on this device (never the admin preview; see `shouldRecord`). */
export function recordTransition(stats: FrameStats): Outcome {
  const outcome = judgeTransition(stats);
  if (outcome === 'skip') return outcome;
  const before = measuredNow();
  evidence = addOutcome(evidence, outcome, Date.now());
  void storage.write(STORE_KEY, evidence);
  fxLog(`transition judged ${outcome} (${stats.frames} frames, avg ${(stats.sumMs / Math.max(1, stats.frames)).toFixed(1)} ms, ${stats.slow} slow) -> device ${measuredNow()}`);
  if (measuredNow() !== before) notify();
  return outcome;
}

/** Forget what was measured (admin "reset detection"): the device is classified from its hardware again, and probed again. */
export function resetLowEnd() {
  evidence = null;
  void storage.write(STORE_KEY, null);
  notify();
  if (Platform.OS === 'web') void storage.write(PROBE_KEY, null).then(runProbe);
}

/** Full classification of this device: verdict, reason, whether measurement can still change it, measured state. */
export function useDeviceClass(): DeviceClass {
  const reduced = useReducedMotion();
  const subscribe = (fn: () => void) => { lowListeners.add(fn); return () => { lowListeners.delete(fn); }; };
  // `version` re-renders when the probe result arrives (the signals are not React state).
  useSyncExternalStore(subscribe, () => version, () => 0);
  const measured = useSyncExternalStore(subscribe, measuredNow, () => 'unknown' as Measured);
  return classifyDevice({ ...staticSignals, reducedMotion: reduced }, measured);
}

/** Raw facts shown to the admin on the "device" line. */
export const deviceFacts = () => ({
  platform: staticSignals.platform,
  memoryGB: staticSignals.memoryBytes == null ? null : Math.round((staticSignals.memoryBytes / GB) * 10) / 10,
  api: staticSignals.apiLevel,
  cores: staticSignals.cores,
  cpu: staticSignals.cpuScore ?? null,
  gpu: staticSignals.gpu ?? null,
});
/** The facts as one line for the admin panel. */
export const deviceFactsText = () => {
  const f = deviceFacts();
  const gpu = f.gpu ? f.gpu.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60) : null;
  return [f.platform, f.memoryGB != null ? `${f.memoryGB} GB` : null, f.cores != null ? `${f.cores} cores` : null, f.api != null ? `API ${f.api}` : null, f.cpu != null ? `CPU ${Math.round(f.cpu / 1000)}k` : null, gpu].filter(Boolean).join(' · ');
};
