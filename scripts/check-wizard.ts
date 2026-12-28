/** `npm run check:wizard`: the step list (Explore skips what it already decided), progress numbers and the design fallback. */
import { DEFAULT_WIZARD_DESIGN, WIZARD_DESIGNS, keptDesigns, pointsOf, progressOf, wizardDesignOf, wizardSteps } from '../src/lib/wizardDesigns';
import { wizardTexts } from '../src/i18n/locales/wizardx';

const eq = (a: unknown, b: unknown, m: string) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const all = ['room', 'style', 'mode'] as const;

eq(wizardSteps([...all], {}), ['photo', 'room', 'style', 'mode'], 'normal flow');
eq(wizardSteps([...all], { styleId: 's', roomTypeId: 'r' }), ['photo', 'room', 'style', 'mode'], 'a regenerate without Explore keeps every step');
eq(wizardSteps([...all], { inspirationId: 'i', styleId: 's', roomTypeId: 'r' }), ['photo', 'mode'], 'Explore skips room and style');
eq(wizardSteps([...all], { inspirationId: 'i', roomTypeId: 'r' }), ['photo', 'mode'], 'the Explore picture is the style reference');
eq(wizardSteps([...all], { inspirationId: 'i', styleId: 's' }), ['photo', 'room', 'mode'], 'an unknown room type is still asked');
eq(wizardSteps(['mode', 'room'], {}), ['photo', 'room', 'mode'], 'fixed order, only enabled steps');
eq(wizardSteps(undefined, {}), ['photo'], 'no tool');
eq([progressOf(0, 4, false), progressOf(0, 4, true), progressOf(3, 4, true), progressOf(0, 0, true)], [0, 0.25, 1, 0], 'progress');
eq([pointsOf(1, 2, false), pointsOf(1, 2, true), pointsOf(1, 3, false)], [50, 100, 33], 'points');
eq(wizardDesignOf(undefined), DEFAULT_WIZARD_DESIGN, 'default design');
eq(wizardDesignOf('nope'), DEFAULT_WIZARD_DESIGN, 'unknown design');
eq(wizardDesignOf('classic'), 'classic', 'classic stays available');
eq(WIZARD_DESIGNS.filter((d) => d.id !== 'classic').length, 11, 'eleven animated designs');
eq(wizardDesignOf('ring', ['ring']), DEFAULT_WIZARD_DESIGN, 'a deleted design is not used');
eq(wizardDesignOf(undefined, [DEFAULT_WIZARD_DESIGN]), WIZARD_DESIGNS[1].id, 'default deleted: the first kept one');
eq(keptDesigns(['map']).length, WIZARD_DESIGNS.length - 1, 'deleted leaves the list');
eq(keptDesigns(WIZARD_DESIGNS.map((d) => d.id)).length, WIZARD_DESIGNS.length, 'never empty');
for (const lang of ['fr', 'ar', 'dar'] as const) {
  const T = wizardTexts[lang] as Record<string, string>;
  eq(Object.keys(T).length, Object.keys(wizardTexts.fr).length, `${lang} text count`);
  for (const d of WIZARD_DESIGNS) for (const k of [`d_${d.id}`, `d_${d.id}_d`]) if (!T[k]) throw new Error(`wz.${k} missing in ${lang}`);
}
console.log('wizard checks passed');
