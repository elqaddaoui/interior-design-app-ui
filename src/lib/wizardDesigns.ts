import type { Draft, StepKey, WizardDesign } from '@/data/types';

/**
 * The creation steps (/tool/[id]): which steps a client goes through and which design draws them (Admin > Creation steps).
 * Pure (no React): `scripts/check-wizard.ts` checks it. The designs are drawn by components/wizard/shell/.
 */
/** 'pick' is the step already done on arrival (the tool or the Explore picture): it is shown, never asked. */
export type WizardStep = 'pick' | 'photo' | StepKey;
export const WIZARD_DESIGNS: { id: WizardDesign; icon: string }[] = [
  { id: 'map', icon: 'map-legend' },
  { id: 'stamps', icon: 'stamper' },
  { id: 'reveal', icon: 'compare-horizontal' },
  { id: 'build', icon: 'sofa' },
  { id: 'coach', icon: 'robot-happy-outline' },
  { id: 'gauge', icon: 'format-paint' },
  { id: 'journey', icon: 'map-marker-path' },
  { id: 'ring', icon: 'progress-check' },
  { id: 'ticket', icon: 'ticket-confirmation-outline' },
  { id: 'story', icon: 'movie-open-outline' },
  { id: 'quest', icon: 'trophy-outline' },
  { id: 'classic', icon: 'view-sequential-outline' },
];
export const DEFAULT_WIZARD_DESIGN: WizardDesign = 'map';
/** The designs the admin kept (Admin > Creation steps can delete and restore them). Never empty. */
export function keptDesigns(hidden?: readonly string[]) {
  const kept = WIZARD_DESIGNS.filter((d) => !hidden?.includes(d.id));
  return kept.length ? kept : WIZARD_DESIGNS;
}
export function wizardDesignOf(v: unknown, hidden?: readonly string[]): WizardDesign {
  const kept = keptDesigns(hidden);
  return (kept.find((d) => d.id === v) ?? kept.find((d) => d.id === DEFAULT_WIZARD_DESIGN) ?? kept[0]).id;
}

const ORDER: StepKey[] = ['room', 'style', 'mode'];

/**
 * The photo step, then the tool's enabled steps. A picture picked in Explore already decided the style (and the room type, when its
 * category has one), so those questions are not asked again.
 */
export function wizardSteps(enabled: StepKey[] | undefined, draft: Pick<Draft, 'inspirationId' | 'roomTypeId' | 'styleId'>): WizardStep[] {
  const explore = !!draft.inspirationId;
  return ['photo', ...ORDER.filter((s) => enabled?.includes(s) && !(explore && (s === 'style' || (s === 'room' && !!draft.roomTypeId))))];
}

/** Share of the steps already completed (0-1): the earlier ones, plus the current one once its choice is made. */
export const progressOf = (index: number, total: number, valid: boolean) => (total > 0 ? Math.min(1, Math.max(0, (index + (valid ? 1 : 0)) / total)) : 0);
/** Game points of the Quest design: 100 for the whole flow, shared equally between the steps. */
export const pointsOf = (index: number, total: number, valid: boolean) => Math.round(progressOf(index, total, valid) * 100);
