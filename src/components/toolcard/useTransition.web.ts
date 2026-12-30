/**
 * The animation driver of one card on the WEB.
 *
 * Why not Reanimated here: on the web it computes every frame in JavaScript on the main thread, so a slow phone (or a busy page) drops frames,
 * and the only way to keep such a phone smooth was to remove parts of the animation. Instead, every element's `frame` function is sampled once
 * into keyframes and handed to the Web Animations API: transform and opacity are then played by the browser's compositor, off the main thread.
 * Same maths, same elements, on every device.
 *
 * The main thread only does: build the keyframes (once per transition), watch the clock (one rAF, also used to measure the device) and swap
 * the two layers at the end. All elements of a card share one start time, so a window and its counter-transformed photo can never drift apart.
 */
import { useEffect, useState } from 'react';
import { DROP_MS, FADE_CFG, SLOW_MS, type Cfg } from '@/lib/toolCardFx';
import { WARMUP_FRAMES } from '@/lib/deviceTier';
import type { FrameFn, FxStyle, FxValues, PlayStats } from './fxTypes';

export type { FxValues, PlayStats } from './fxTypes';

/**
 * Keyframes per second of animation. Wipes and fades are exact between two samples (translations and angles interpolate linearly, so a window and
 * its inverse stay inverse). Growing windows are not (`lerp(1/s)` is not `1 / lerp(s)`), so they are sampled twice as densely: the photo then
 * stays within a fraction of a pixel.
 */
const SAMPLES_PER_SECOND = 60;
const SCALE_SAMPLES_PER_SECOND = 120;
const MIN_SAMPLES = 24;
const MAX_SAMPLES = 96;
const MAX_SCALE_SAMPLES = 200;
/** A picture that takes longer than this to decode does not hold the transition back. */
const DECODE_WAIT_MS = 250;

const PX = ['left', 'top', 'width', 'height', 'borderRadius'] as const;

/** React Native transform list -> CSS. */
export function cssTransform(list: FxStyle['transform']): string {
  if (!list || !list.length) return 'none';
  return list.map((t) => {
    const key = Object.keys(t)[0];
    const value = (t as unknown as Record<string, number | string>)[key];
    return `${key}(${typeof value === 'number' && key.startsWith('translate') ? `${value}px` : value})`;
  }).join(' ');
}

function cssOf(s: FxStyle): Record<string, string> {
  const out: Record<string, string> = {};
  if (s.opacity !== undefined) out.opacity = String(Math.round(Math.min(1, Math.max(0, s.opacity)) * 10000) / 10000);
  if (s.transform !== undefined) out.transform = cssTransform(s.transform);
  for (const k of PX) if (s[k] !== undefined) out[k] = `${s[k]}px`;
  return out;
}

interface Node { el: HTMLElement; frame: FrameFn; anim: Animation | null }
interface Run { token: number; from: number; ms: number; done: (s: PlayStats) => void; raf: number; started: number; stats: PlayStats; seen: number; last: number; clock: Animation | null }

class Compositor {
  readonly values: FxValues;
  private nodes = new Set<Node>();
  private run: Run | null = null;
  private token = 0;

  constructor() {
    this.values = {
      p: { value: 0 }, backIdx: { value: 1 }, active: { value: 0 }, cfg0: { value: FADE_CFG }, cfg1: { value: FADE_CFG },
      attach: (element, frame) => this.attach(element as HTMLElement | null, frame),
    };
  }

  private frameOf(node: Node, p: number, active: number): Record<string, string> {
    const v = this.values;
    return cssOf(node.frame(p, active, v.backIdx.value, v.cfg0.value, v.cfg1.value));
  }

  /** Writes the element's current state as plain inline style (rest, pause, scrub). */
  private paint(node: Node) {
    Object.assign(node.el.style, this.frameOf(node, this.values.p.value, this.values.active.value));
  }

  private drop(node: Node) {
    node.anim?.cancel();
    node.anim = null;
    node.el.style.willChange = '';
  }

  private animate(node: Node, run: Run) {
    node.anim?.cancel();
    node.anim = null;
    if (typeof node.el.animate !== 'function') return; // very old browser: driven frame by frame in `tick`
    const seconds = run.ms / 1000;
    const scaling = this.values.cfg0.value.k >= 2 || this.values.cfg1.value.k >= 2;
    const n = Math.min(scaling ? MAX_SCALE_SAMPLES : MAX_SAMPLES, Math.max(MIN_SAMPLES, Math.ceil(seconds * (scaling ? SCALE_SAMPLES_PER_SECOND : SAMPLES_PER_SECOND))));
    const frames: Keyframe[] = [];
    for (let i = 0; i <= n; i++) frames.push(this.frameOf(node, run.from + (1 - run.from) * (i / n), 1));
    node.el.style.willChange = 'transform, opacity';
    node.anim = node.el.animate(frames, { duration: run.ms, easing: 'linear', fill: 'both' });
    // Every element runs on the clock of the first one. On a slow device the browser can make animations ready in different frames (and extras
    // may join a running transition): once the clock is running, its start time is copied to the others.
    const clock = run.clock;
    if (!clock) { run.clock = node.anim; return; }
    const anim = node.anim;
    const follow = () => { if (node.anim === anim && clock.startTime != null) anim.startTime = clock.startTime; };
    if (clock.startTime != null) follow();
    else void clock.ready.then(follow, () => {});
  }

  private attach(el: HTMLElement | null, frame: FrameFn) {
    if (!el) return () => {};
    const node: Node = { el, frame, anim: null };
    this.nodes.add(node);
    this.paint(node);
    if (this.run?.started) this.animate(node, this.run);
    return () => {
      this.nodes.delete(node);
      if (this.run && node.anim && this.run.clock === node.anim) {
        // The element that served as the clock leaves: hand the clock to another one.
        this.run.clock = null;
        for (const other of this.nodes) if (other.anim) { this.run.clock = other.anim; break; }
      }
      this.drop(node);
    };
  }

  private progress(run: Run, now: number): number {
    const t = run.clock?.currentTime;
    const elapsed = typeof t === 'number' ? t : now - run.started;
    return run.from + (1 - run.from) * Math.min(1, Math.max(0, elapsed / run.ms));
  }

  private tick = (now: number) => {
    const run = this.run;
    if (!run) return;
    // Frame times of the page while the transition plays: the evidence used to classify the device (a stall, e.g. a hidden tab, is ignored).
    if (run.last) {
      const dt = now - run.last;
      if (dt > 0 && dt <= 500 && ++run.seen > WARMUP_FRAMES) {
        run.stats.frames += 1; run.stats.sumMs += dt;
        if (dt > DROP_MS) run.stats.dropped += 1;
        if (dt > SLOW_MS) run.stats.slow += 1;
      }
    }
    run.last = now;
    const p = this.progress(run, performance.now());
    this.values.p.value = p;
    for (const node of this.nodes) if (!node.anim) this.paint(node);
    if (p >= 1) { this.finish(run); return; }
    run.raf = requestAnimationFrame(this.tick);
  };

  /** Same JS task: swap the roles, write the rest styles, then remove the animations: no frame ever shows a half-swapped card. */
  private finish(run: Run) {
    this.run = null;
    this.values.backIdx.value = 1 - this.values.backIdx.value;
    this.values.p.value = 0;
    this.values.active.value = 0;
    for (const node of this.nodes) { this.paint(node); this.drop(node); }
    run.done(run.stats);
  }

  configure = (idx: 0 | 1, cfg: Cfg) => {
    (idx === 0 ? this.values.cfg0 : this.values.cfg1).value = cfg;
    if (!this.run) for (const node of this.nodes) this.paint(node);
  };

  play = (ms: number, done: (s: PlayStats) => void, from = 0) => {
    this.halt();
    const run: Run = { token: ++this.token, from, ms: Math.max(1, ms * (1 - from)), done, raf: 0, started: 0, stats: { frames: 0, sumMs: 0, dropped: 0, slow: 0 }, seen: 0, last: 0, clock: null };
    this.run = run;
    this.values.p.value = from;
    this.values.active.value = 1;
    const start = () => {
      if (this.run?.token !== run.token || run.started) return;
      run.started = performance.now();
      for (const node of this.nodes) this.animate(node, run);
      run.raf = requestAnimationFrame(this.tick);
    };
    // Decode the pictures first: decoding in the middle of a transition is the classic hitch of a slow phone.
    const pictures: Promise<unknown>[] = [];
    for (const node of this.nodes) node.el.querySelectorAll('img').forEach((img) => { if (typeof img.decode === 'function') pictures.push(img.decode().catch(() => {})); });
    if (!pictures.length) { start(); return; }
    const timeout = setTimeout(start, DECODE_WAIT_MS);
    void Promise.all(pictures).then(() => { clearTimeout(timeout); start(); });
  };

  /** Stops the clock and the animations (no repaint). */
  private halt() {
    if (this.run) cancelAnimationFrame(this.run.raf);
    this.run = null;
    for (const node of this.nodes) this.drop(node);
  }

  reset = () => { this.halt(); this.values.p.value = 0; this.values.active.value = 0; for (const node of this.nodes) this.paint(node); };

  freeze = () => {
    if (this.run?.started) this.values.p.value = this.progress(this.run, performance.now());
    for (const node of this.nodes) this.paint(node);
    this.halt();
  };

  scrub = (u: number) => {
    this.halt();
    this.values.p.value = Math.min(1, Math.max(0, u));
    this.values.active.value = u > 0 ? 1 : 0;
    for (const node of this.nodes) this.paint(node);
  };

  cancel = () => this.halt();

  /** The stable object the components receive. */
  readonly driver = { v: null as unknown as FxValues, play: this.play, configure: this.configure, cancel: this.cancel, reset: this.reset, freeze: this.freeze, scrub: this.scrub };
}

/** A compositor with its `driver.v` wired. */
function create() {
  const c = new Compositor();
  c.driver.v = c.values;
  return c;
}

export function useTransition() {
  const [engine] = useState(create);
  useEffect(() => engine.cancel, [engine]);
  return engine.driver;
}
export type Driver = ReturnType<typeof useTransition>;
