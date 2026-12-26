/**
 * The interior-design marks of a logo (`spec.decor` beyond underline / badge): arch, roofline, seal tile, frame corners, side rules,
 * divider, dot and horizon. Pure geometry: every shape is a plain rect or a path in logo units, so the preview, the SVG / PNG export
 * and phones draw exactly the same thing. All sizes are proportional to the type size.
 */
import { readable } from './color';
import type { Block, Node, Paint } from './layout';
import type { Decor } from './spec';

export const MARKS = ['arch', 'roof', 'tile', 'corners', 'rules', 'divider', 'dot', 'horizon'] as const;
export type Mark = (typeof MARKS)[number];
export const isMark = (d: Decor): d is Mark => (MARKS as readonly string[]).includes(d);

const n = (v: number) => Math.round(v * 100) / 100;
const shift = (node: Node, dx: number, dy: number): Node => (node.k === 'text' ? { ...node, cx: node.cx + dx, y: node.y + dy } : { ...node, x: node.x + dx, y: node.y + dy });
const move = (b: Block, x: number, y: number) => b.nodes.map((node) => shift(node, x, y));
const rect = (x: number, y: number, w: number, h: number, fill: Paint, r = Math.min(w, h) / 2): Node => ({ k: 'rect', x, y, w, h, r, fill });
const path = (d: string, fill: Paint): Node => ({ k: 'path', x: 0, y: 0, s: 1, d, fill });
/** A doorway outline (round top, straight sides) of thickness `t`, as one filled shape. */
const arch = (w: number, h: number, t: number) => {
  const R = w / 2, r = R - t;
  return `M0 ${n(h)}V${n(R)}A${n(R)} ${n(R)} 0 0 1 ${n(w)} ${n(R)}V${n(h)}H${n(w - t)}V${n(R)}A${n(r)} ${n(r)} 0 0 0 ${n(t)} ${n(R)}V${n(h)}Z`;
};
/** A shallow gable of thickness `t`. */
const gable = (w: number, rise: number, t: number) => `M0 ${n(rise)}L${n(w / 2)} 0L${n(w)} ${n(rise)}V${n(rise + t)}L${n(w / 2)} ${n(t * 1.15)}L0 ${n(rise + t)}Z`;

/** The glyph / monogram framed by an arch (with a sill) or set in a solid tile. */
export function frameGlyph(glyph: Block, decor: 'arch' | 'tile', ink: Paint): Block {
  const side = Math.max(glyph.w, glyph.h);
  if (decor === 'tile') {
    const S = side * 1.5, color = readable(ink.t === 'solid' ? ink.c : ink.c1);
    const inner = glyph.nodes.map((node) => (node.k === 'path' || node.k === 'text' ? { ...node, fill: { t: 'solid', c: color } as Paint } : node));
    return { w: S, h: S, nodes: [rect(0, 0, S, S, ink, S * 0.28), ...move({ ...glyph, nodes: inner }, (S - glyph.w) / 2, (S - glyph.h) / 2)] };
  }
  // A letter needs less air than an icon to stay readable inside the doorway.
  const letter = glyph.nodes.some((node) => node.k === 'text');
  const t = Math.max(1.5, side * 0.065), W = side * (letter ? 1.2 : 1.4), H = side * (letter ? 1.45 : 1.7);
  return { w: W, h: H, nodes: [path(arch(W, H - t * 1.8, t), ink), rect(0, H - t, W, t, ink), ...move(glyph, (W - glyph.w) / 2, H - t * 1.8 - glyph.h - side * (letter ? 0.1 : 0.14))] };
}

/** Wraps a whole lockup. `size` is the type size, `rtl` mirrors the parts that have a reading side. */
export function frameBlock(b: Block, decor: Mark, ink: Paint, size: number, rtl: boolean): Block {
  const t = Math.max(1.5, size * 0.07);
  switch (decor) {
    case 'roof': {
      const rise = Math.min(size * 0.5, b.w * 0.16), gap = size * 0.14, top = rise + t + gap;
      return { w: b.w, h: b.h + top, nodes: [path(gable(b.w, rise, t), ink), ...move(b, 0, top)] };
    }
    case 'arch': { // a lockup without a glyph: a small doorway stands above the name
      const w = size * 0.95, h = size * 1.05, gap = size * 0.22, W = Math.max(w, b.w);
      return { w: W, h: h + gap + b.h, nodes: [shift(path(arch(w, h, t * 1.2), ink), (W - w) / 2, 0), ...move(b, (W - b.w) / 2, h + gap)] };
    }
    case 'corners': {
      const px = size * 0.5, py = size * 0.3, W = b.w + px * 2, H = b.h + py * 2, a = size * 0.5;
      const bar = (x: number, y: number, w: number, h: number) => rect(x, y, w, h, ink, 0);
      return { w: W, h: H, nodes: [bar(0, 0, a, t), bar(0, 0, t, a), bar(W - a, H - t, a, t), bar(W - t, H - a, t, a), ...move(b, px, py)] };
    }
    case 'rules': {
      const len = size * 0.9, gap = size * 0.35, W = b.w + (len + gap) * 2, y = (b.h - t) / 2;
      return { w: W, h: b.h, nodes: [rect(0, y, len, t, ink), rect(W - len, y, len, t, ink), ...move(b, len + gap, 0)] };
    }
    case 'divider': {
      const w = Math.max(2, size * 0.11), gap = size * 0.35, W = b.w + w + gap;
      return { w: W, h: b.h, nodes: [rect(rtl ? W - w : 0, 0, w, b.h, ink), ...move(b, rtl ? 0 : w + gap, 0)] };
    }
    case 'dot': {
      const d = Math.max(3, size * 0.2), gap = size * 0.1, W = b.w + d + gap;
      return { w: W, h: b.h, nodes: [rect(rtl ? 0 : W - d, b.h * 0.7 - d / 2, d, d, ink, d * 0.18), ...move(b, rtl ? d + gap : 0, 0)] };
    }
    case 'horizon': { // a floor line under the name with a half sun rising from it
      const gap = size * 0.14, R = size * 0.46, r = R - t, y = b.h + gap + R, c = b.w / 2;
      const rising = `M${n(c - R)} ${n(y)}A${n(R)} ${n(R)} 0 0 1 ${n(c + R)} ${n(y)}H${n(c + r)}A${n(r)} ${n(r)} 0 0 0 ${n(c - r)} ${n(y)}Z`;
      const core = `M${n(c - r * 0.5)} ${n(y)}A${n(r * 0.5)} ${n(r * 0.5)} 0 0 1 ${n(c + r * 0.5)} ${n(y)}Z`;
      return { w: b.w, h: y + t, nodes: [path(rising, ink), path(core, ink), rect(0, y, b.w, t, ink), ...move(b, 0, 0)] };
    }
    case 'tile': { // no glyph to set in the tile: a small solid square leads the name
      const s = size * 0.5, gap = size * 0.3, W = b.w + s + gap;
      return { w: W, h: b.h, nodes: [rect(rtl ? W - s : 0, (b.h - s) / 2, s, s, ink, s * 0.28), ...move(b, rtl ? 0 : s + gap, 0)] };
    }
  }
}
