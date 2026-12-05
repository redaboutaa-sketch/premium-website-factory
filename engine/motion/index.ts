/**
 * Couche d'animation de l'usine (`@engine/motion`), injectée par l'intégration
 * quand `design.motion` ≠ `none`. Repose sur Motion (MIT), API sans React : `animate` de `motion/mini` (Web
 * Animations API), `inView` et `stagger` — quelques Ko, pas le moteur complet.
 *
 *   data-motion="enter"   moment fort de la page — CSS seul (motion.css)
 *   data-motion="reveal"  apparition unique quand l'élément entre à l'écran
 *   data-motion="stagger" apparition en cascade bornée des enfants d'une liste
 *
 * Garanties (vérifiées par tests/visual/motion.ts) :
 *  - rien n'est masqué sans JavaScript, en mouvement réduit, ni à l'impression ;
 *  - seul ce qui est ENTIÈREMENT sous la ligne de flottaison au chargement est
 *    masqué puis animé : aucun contenu déjà vu ne clignote ;
 *  - seules opacity et transform sont animées ; les styles posés sont retirés
 *    à la fin (aucun résidu) ;
 *  - une erreur d'animation rend le contenu visible.
 */
import { inView, stagger } from 'motion';
import { animate } from 'motion/mini';

export const MOTION_LEVELS = ['none', 'subtle', 'expressive'] as const;
export type MotionLevel = (typeof MOTION_LEVELS)[number];

export const TUNING = {
  subtle: { distance: 12, duration: 0.5, step: 0.06 },
  expressive: { distance: 28, duration: 0.8, step: 0.09 },
} as const;

/** Délai cumulé maximal d'une cascade, en secondes, quel que soit le nombre d'éléments. */
export const MAX_STAGGER_DELAY = 0.48;
const EASE = [0.16, 1, 0.3, 1] as const;

export function initMotion(doc: Document = document): void {
  const level = doc.documentElement.dataset.motionLevel;
  if (level !== 'subtle' && level !== 'expressive') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const tune = TUNING[level];
  const fold = innerHeight;
  const unseen = (el: Element) => el.getBoundingClientRect().top >= fold;

  // Lectures d'abord (géométrie), écritures ensuite : pas d'alternance lecture/écriture.
  const groups: { trigger: HTMLElement; items: HTMLElement[] }[] = [];
  for (const el of doc.querySelectorAll<HTMLElement>('[data-motion="reveal"]')) {
    if (unseen(el)) groups.push({ trigger: el, items: [el] });
  }
  for (const el of doc.querySelectorAll<HTMLElement>('[data-motion="stagger"]')) {
    const items = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
    if (items.length && unseen(el)) groups.push({ trigger: el, items });
  }
  if (!groups.length) return;

  const show = (items: HTMLElement[]) => {
    for (const i of items) {
      i.style.removeProperty('opacity');
      i.style.removeProperty('transform');
    }
  };
  const hidden = groups.flatMap((g) => g.items);
  for (const i of hidden) {
    i.style.opacity = '0';
    i.style.transform = `translateY(${tune.distance}px)`;
  }
  addEventListener('beforeprint', () => show(hidden), { once: true });

  for (const { trigger, items } of groups) {
    inView(
      trigger,
      () => {
        try {
          const step = items.length > 1 ? Math.min(tune.step, MAX_STAGGER_DELAY / (items.length - 1)) : 0;
          animate(
            items,
            { opacity: [0, 1], transform: [`translateY(${tune.distance}px)`, 'translateY(0px)'] },
            { duration: tune.duration, delay: stagger(step), ease: EASE },
          ).then(
            () => show(items),
            () => show(items),
          );
        } catch {
          show(items);
        }
      },
      { margin: '0px 0px -8% 0px' },
    );
  }
}
