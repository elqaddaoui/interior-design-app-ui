import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Dimensions, Platform, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { DragLatest } from './DragHandleDetector';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { Icon } from '@/components/ui/Icon';
import { useVerticalScroller } from '@/hooks/useViewState';
import { isRtl, useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { NO_CONTEXT_MENU, NO_SELECT } from '@/lib/noSelect';
import { dropBarOffset, nearestSlot } from '@/lib/reorder';

type Rect = { x: number; y: number; w: number; h: number };
type DragState = { id: string; hover: string | null; after: boolean; count: number; ids: string[] } | null;

const EDGE = 96;   // px from the top/bottom of the window where the list starts scrolling
const SPEED = 14;  // px per tick (about 30 ms)
const SETTLE_MS = 300; // longer than the 120 ms lift animation that eases a released row back to the identity

export interface Reorder {
  enabled: boolean;
  drag: DragState;
  /** Shared by every row of the dragged group, so a whole selection visibly travels together. */
  tx: SharedValue<number>;
  ty: SharedValue<number>;
  lift: SharedValue<number>;
  views: React.MutableRefObject<Map<string, View | null>>;
  follow: React.MutableRefObject<(() => void) | null>;
  begin(id: string): Promise<void>;
  update(x: number, y: number): void;
  finish(commit: boolean): void;
  scrollDelta(): number;
}

/**
 * Drag-and-drop ordering shared by every admin list and grid.
 * - The dragged row follows the pointer; the row under the pointer shows an insertion bar.
 * - Dragging a row that belongs to the current selection moves the whole selection together.
 * - The page auto-scrolls near the window edges, and the dragged row keeps following the pointer while it scrolls.
 * `commit(ids, targetId)` is called once on drop; the caller owns the actual ordering.
 */
/** Loaded on demand (own chunk with the gesture library); until it arrives the handle is shown, just not draggable yet. */
const DragHandleDetector = React.lazy(() => import('@/components/GestureKit').then((m) => ({ default: m.DragHandleDetector })));
let lastDragEnd = 0;
/** True for a moment after a drag ends, so the release is not also treated as a tap on the row. */
export function justDragged() { return Date.now() - lastDragEnd < 350; }

export function useReorder(ids: string[], selected: string[], commit: (ids: string[], targetId: string) => void, enabled: boolean): Reorder {
  const scroller = useVerticalScroller();
  const [drag, setDrag] = useState<DragState>(null);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const lift = useSharedValue(0);
  const views = useRef(new Map<string, View | null>());
  const follow = useRef<(() => void) | null>(null);
  const live = useRef({ rects: new Map<string, Rect>(), startOffset: 0, x: 0, y: 0, moving: [] as string[], timer: null as ReturnType<typeof setInterval> | null, ready: false, hover: null as string | null, after: false });
  const latest = useRef({ ids, selected, commit, scroller });
  useEffect(() => { latest.current = { ids, selected, commit, scroller }; });

  const scrollDelta = useCallback(() => (latest.current.scroller?.offset.current ?? 0) - live.current.startOffset, []);

  const hoverAt = useCallback(() => {
    const s = live.current;
    if (!s.ready) return;
    const dy = -scrollDelta(); // rows measured at drag start move up when the page scrolls down
    if (Number.isNaN(s.x)) return; // no pointer position yet
    const near = nearestSlot(s.rects, s.x, s.y - dy);
    // Over its own slot (or one of the dragged group) nothing would move: show no bar and drop nowhere.
    const found = near && !s.moving.includes(near) ? near : null;
    const order = latest.current.ids;
    const after = !!found && order.indexOf(s.moving[0]) < order.indexOf(found);
    if (found === s.hover && after === s.after) return;
    s.hover = found; s.after = after;
    setDrag((old) => old && { ...old, hover: found, after });
  }, [scrollDelta]);

  const stopTimer = () => { if (live.current.timer) clearInterval(live.current.timer); live.current.timer = null; };
  useEffect(() => stopTimer, []);

  const begin = useCallback(async (id: string) => {
    const s = live.current;
    const { ids: order, selected: sel, scroller: sc } = latest.current;
    s.moving = sel.includes(id) ? order.filter((x) => sel.includes(x)) : [id];
    s.rects = new Map(); s.ready = false; s.hover = null; s.after = false; s.x = NaN; s.y = NaN;
    s.startOffset = sc?.offset.current ?? 0;
    setDrag({ id, hover: null, after: false, count: s.moving.length, ids: s.moving });
    if (Platform.OS !== 'web') void import('expo-haptics').then((h) => h.selectionAsync()).catch(() => {});
    await Promise.all(order.map((rowId) => new Promise<void>((done) => {
      const node = views.current.get(rowId);
      if (!node) return done();
      // A dragged row may already have left its slot when it is measured: take its translation out so its HOME position is stored.
      const moved = s.moving.includes(rowId);
      node.measureInWindow((x, y, w, h) => { s.rects.set(rowId, { x: moved ? x - tx.get() : x, y: moved ? y - ty.get() : y, w, h }); done(); });
    })));
    s.ready = true;
    hoverAt();
    stopTimer();
    // Auto-scroll while the pointer rests near an edge (the pointer may not move for a while).
    s.timer = setInterval(() => {
      const sc2 = latest.current.scroller;
      const height = Dimensions.get('window').height;
      const step = s.y < EDGE ? -SPEED : s.y > height - EDGE ? SPEED : 0;
      if (!step || !sc2) return;
      const next = Math.max(0, sc2.offset.current + step);
      if (next === sc2.offset.current) return;
      sc2.offset.current = next; // set synchronously so the next tick does not repeat the same step
      sc2.ref.current?.scrollTo({ y: next, animated: false });
      follow.current?.();
      hoverAt();
    }, 30);
  }, [hoverAt, tx, ty]);

  const update = useCallback((x: number, y: number) => { live.current.x = x; live.current.y = y; hoverAt(); }, [hoverAt]);

  const finish = useCallback((doCommit: boolean) => {
    const s = live.current;
    stopTimer();
    lastDragEnd = Date.now();
    const target = s.hover; const moving = s.moving;
    s.ready = false; s.hover = null; s.moving = [];
    setDrag(null);
    if (doCommit && target && moving.length) latest.current.commit(moving, target);
  }, []);

  return useMemo(() => ({ enabled, drag, tx, ty, lift, views, follow, begin, update, finish, scrollDelta }), [enabled, drag, tx, ty, lift, begin, update, finish, scrollDelta]);
}

/**
 * One draggable row/tile. `children` receives the handle element so each layout decides where it sits.
 * The handle is the ONLY drag surface: the rest of the row keeps scrolling, tapping and long-press selection.
 */
export function DragRow({ id, reorder, layout = 'list', gap = 8, pad = 0, handleStyle, handleTone = 'muted', bare, onMove, children, style }: {
  id: string; reorder: Reorder; layout?: 'list' | 'grid';
  /** Space between two neighbouring row boxes, and the padding inside a box around its card: they centre the insertion bar. */
  gap?: number; pad?: number; handleStyle?: StyleProp<ViewStyle>; handleTone?: 'muted' | 'light';
  /** No icon: the handle is an invisible surface (sized by `handleStyle`) so a whole picture can be grabbed. */
  bare?: boolean;
  onMove?: (direction: -1 | 1) => void; children: (handle: React.ReactNode) => React.ReactNode; style?: StyleProp<ViewStyle>;
}) {
  const { t, lang } = useT();
  const { tx, ty, lift } = reorder;
  // Mutable holders (not refs): the gesture callbacks below run outside render, long after these are set.
  const [last] = useState(() => ({ x: 0, y: 0 }));
  const [latest] = useState(() => ({ reorder, committed: false }));
  const ref = useRef<View>(null);
  const active = reorder.drag?.id === id;
  // The other checked rows follow the dragged one, so the whole group is seen moving.
  const follower = !active && !!reorder.drag?.ids.includes(id);
  const hovered = reorder.drag?.hover === id;
  const after = reorder.drag?.after ?? false;
  const count = reorder.drag?.count ?? 1;

  useEffect(() => {
    const views = reorder.views.current;
    const node = ref.current;
    views.set(id, node);
    return () => { if (views.get(id) === node) views.delete(id); };
  }, [id, reorder.views]);

  const place = useCallback(() => { ty.set(last.y + latest.reorder.scrollDelta()); }, [latest, last, ty]);
  const reset = useCallback(() => { tx.set(0); ty.set(0); lift.set(withTiming(0, { duration: 120 })); }, [tx, ty, lift]);
  // eslint-disable-next-line react-hooks/immutability -- `latest` is a mutable holder read by the gesture callbacks, refreshed after every render
  useEffect(() => { latest.reorder = reorder; });

  // BUG FIX (tiles left displaced / lifted after a drop): the animated style used to be detached the moment the drag ended. On the web
  // Reanimated writes the transform as an inline style and never clears it when the style is detached, so whatever value was written last
  // (a translate, or the 1.03 lift scale that `reset` was still easing back to 1) stayed on the tile. The style now stays attached for a
  // short settling window, until `tx`, `ty` and `lift` are back at the identity, and only then is it detached.
  const moving = active || follower;
  const [settling, setSettling] = useState(false);
  if (moving && !settling) setSettling(true); // derived during render (React's recommended pattern), not from an effect
  useEffect(() => {
    if (moving) return;
    const timer = setTimeout(() => setSettling(false), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [moving]);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: 1 + 0.03 * lift.value }],
    opacity: 1 - 0.06 * lift.value,
  }));

  const keys = Platform.OS === 'web' && onMove ? {
    tabIndex: 0,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault(); onMove(e.key === 'ArrowUp' ? -1 : 1);
    },
  } : {};

  const handleView = (
    <View testID={`drag-${id}`} accessible accessibilityRole="adjustable" accessibilityLabel={t('improve.dragHandle')}
      accessibilityActions={onMove ? [{ name: 'increment', label: t('admin.crud.up') }, { name: 'decrement', label: t('admin.crud.down') }] : undefined}
      onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'increment') onMove?.(-1); else if (e.nativeEvent.actionName === 'decrement') onMove?.(1); }}
      {...(keys as object)} {...NO_CONTEXT_MENU}
      style={[NO_SELECT, { width: 32, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 12, cursor: active ? 'grabbing' : 'grab', touchAction: 'none' } as unknown as ViewStyle, handleTone === 'light' ? { backgroundColor: 'rgba(0,0,0,0.45)', height: 32, borderRadius: 16 } : null, handleStyle]}>
      {bare ? null : <Icon name="drag" size={22} color={handleTone === 'light' ? '#fff' : undefined} tone="muted" />}
    </View>
  );
  const handle = reorder.enabled ? (
    <Suspense fallback={handleView}>
      <DragHandleDetector id={id} reorder={reorder} place={place} reset={reset} lift={lift} tx={tx} last={last} latest={latest as DragLatest}>{handleView}</DragHandleDetector>
    </Suspense>
  ) : null;

  return (
    <Animated.View ref={ref as never} collapsable={false}
      style={[{ position: 'relative', zIndex: active ? 100 : follower ? 99 : hovered ? 2 : 0 }, active ? { boxShadow: '0 16px 36px rgba(0,0,0,0.28)', borderRadius: 18 } as ViewStyle : follower ? { boxShadow: '0 10px 24px rgba(0,0,0,0.2)', borderRadius: 18 } as ViewStyle : null, moving || settling ? motion : null, style]}>
      {children(handle)}
      {active && count > 1 ? <View pointerEvents="none" style={{ position: 'absolute', top: -8, ...sideOf('end', -8, isRtl(lang)), minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' }}><DragCount n={count} /></View> : null}
      {hovered ? <DropMark layout={layout} after={after} gap={gap} pad={pad} /> : null}
    </Animated.View>
  );
}

function DragCount({ n }: { n: number }) {
  // Plain RN text: this badge sits on a fixed dark pill, so it never follows the theme.
  return <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>{n}</Text>;
}

/**
 * A reading-side offset. React Native Web resolves `start` / `end` as left-to-right even inside a right-to-left page (the grid bar then
 * showed on the wrong side of the card in Arabic and Darija), so the web gets the physical side; phones keep the logical one.
 */
const sideOf = (side: 'start' | 'end', value: number, rtl: boolean): ViewStyle =>
  Platform.OS !== 'web' ? { [side]: value } : (side === 'start') !== rtl ? { left: value } : { right: value };

/** Insertion bar: where the dragged row will land (before the target when dragging up, after it when dragging down). */
function DropMark({ layout, after, gap, pad }: { layout: 'list' | 'grid'; after: boolean; gap: number; pad: number }) {
  const { colors } = useTheme();
  const rtl = isRtl(useT().lang);
  const common = { position: 'absolute', backgroundColor: colors.primary, borderRadius: 4, zIndex: 5 } as const;
  const bar: ViewStyle = layout === 'list'
    ? { ...common, height: 4, start: pad + 10, end: pad + 10, ...(after ? { bottom: dropBarOffset(gap) } : { top: dropBarOffset(gap) }) }
    : { ...common, width: 4, top: pad, bottom: pad, ...sideOf(after ? 'end' : 'start', dropBarOffset(gap), rtl) };
  return <View testID="drop-mark" pointerEvents="none" style={bar} />;
}
