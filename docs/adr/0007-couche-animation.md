# ADR 0007 — Couche d'animation `@engine/motion`

Statut : accepté · 2026-12-05

## Contexte
Les sites premium utilisent le mouvement pour guider l'attention. Les risques sont connus : poids JavaScript, CSP, décalages de mise en page, contenu masqué si un script échoue, inconfort (vestibulaire) sans `prefers-reduced-motion`, et effets décoratifs répétés sur chaque section. Outils examinés : Motion (MIT) et GSAP (licence « no charge » propriétaire de Webflow).

## Décision
1. **Une décision du brief** : `design.motion` = `none` (défaut, rien n'est chargé) · `subtle` · `expressive`. Le layout du site porte `<html data-motion-level={config.motion}>` ; le build échoue si une page ne porte pas le niveau décidé.
2. **CSS d'abord** (`engine/motion/motion.css`, injecté par l'intégration seulement si le niveau n'est pas `none`) :
   - `data-motion="enter"` : le moment fort de la page, en CSS seul (aucune dépendance au script) ;
   - transitions entre pages par `@view-transition` (navigation MPA, sans `ClientRouter`).
3. **Motion pour le reste** (`engine/motion/index.ts`, script injecté) : `data-motion="reveal"` et `data-motion="stagger"` (cascade bornée à 0,48 s), apparition unique à l'entrée dans l'écran. Uniquement `animate` de `motion/mini` (Web Animations API), `inView` et `stagger` : **11,3 Ko bruts, 5,5 Ko transférés** (le moteur complet de Motion en pesait 73). Version **14.14.0**, publiée le 2026-11-13 (la 15.0 avait un jour).
4. **Garanties** : tout est sous `prefers-reduced-motion: no-preference` ; sans JavaScript, rien n'est masqué ; seuls les éléments entièrement sous la ligne de flottaison au chargement sont masqués puis animés ; seules `opacity` et `transform` sont animées ; les styles posés sont retirés à la fin ; impression et erreur d'animation → contenu visible.
5. **Licences** : quand le niveau n'est pas `none`, la release livre les licences MIT de `motion`, `framer-motion`, `motion-dom`, `motion-utils` dans `LICENSES/` (contrôle d'audit `licenses.motion`).
6. **GSAP n'est pas intégré au moteur.** Gratuit mais propriétaire, plus lourd, réservé à un besoin exceptionnel (chronologie complexe, SVG) : décision consignée dans `<site>/decisions/`, chargement limité à la page concernée, licence livrée, mêmes contrôles.

## Contrôles
- Build : `engine/tests/motion.test.ts`, `tests/integration/build.test.ts` (niveau injecté, script < 16 Ko, CSP sans `unsafe-inline`, `none` sans style ni script, mise en page non branchée → échec, niveau inconnu → brief refusé).
- Navigateur, sous la CSP réelle : `node tests/visual/motion.ts --pages …` (normal / mouvement réduit / sans JavaScript ; violations CSP, contenu masqué, résidus, animations en cours, CLS ≤ 0,01, navigation). Exécuté en CI.
- Lighthouse (`qa:perf`) sur la release servie par nginx.

## Limites
Laboratoire uniquement (aucune mesure terrain, aucun INP). Les transitions entre pages dépendent du navigateur (Chromium et Safari récents ; ailleurs, navigation normale). Le choix du niveau et le rendu animé restent des décisions humaines (`renderApproval`).
