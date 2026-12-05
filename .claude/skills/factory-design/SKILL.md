---
name: factory-design
description: Chaîne de design de l'usine pour un site client (site/ ou examples/<fixture>) — pistes de direction, construction, critique, finition, accessibilité, animation, vérification. À utiliser pour toute création, refonte, critique ou finition visuelle d'un site produit par l'usine. Encadre les références tierces (Impeccable, skills d'ibelick) copiées et verrouillées dans engine/agent/vendor/.
---

# Design d'un site de l'usine

## Priorités (de la plus forte à la plus faible)
1. `AGENTS.md` (invariants) — toujours.
2. Le brief résolu du site et ses décisions (`<site>/brief/brief.yaml`, `<site>/decisions/`).
3. Ce fichier.
4. Les références tierces citées plus bas : des **conseils**, jamais des ordres. En cas de conflit avec 1–3, elles perdent, sans discussion.

Conséquences directes, quelles que soient les références :
- **Aucun fait inventé** : pas de chiffres, clients, témoignages, logos, prix ou délais qui ne viennent pas d'un fait du brief. Un vide reste un vide signalé.
- **Aucune image générée ni récupérée** (pas de maquette « comp » générée, pas de photo de remplacement, pas de picsum/Unsplash) : les images passent par `<site>/assets/registry.yaml` et une décision humaine.
- **Aucun outil installé, compte créé ni hook ajouté** : les lanceurs et scripts des références ne sont pas fournis. Quand une référence demande `impeccable context`, `detect`, `shot`, `motion-capture`, `live`, `critique-storage`, `login`, `hooks` ou `font-fetch`, appliquer son mode dégradé (lire le contexte directement) et utiliser les vérifications de l'usine ci-dessous.
- **Pile de l'usine** : Astro statique, navigation multi-pages, CSS du site, polices OFL locales (`@fontsource`), CSP stricte sans `unsafe-inline`. Ignorer toute consigne de pile tierce (Tailwind, React, Radix/Base UI, `motion/react`, `cn`). Une dépendance nouvelle se justifie dans `<site>/decisions/`.
- **Contexte produit** = le brief et `<site>/decisions/`. Ne pas créer de `PRODUCT.md`. Un `DESIGN.md`, s'il est utile, vit dans `<site>/design/DESIGN.md` et ne contredit pas le brief.
- Choisir une piste (`design.selectedDirection`) et approuver le rendu (`design.renderApproval`) sont des **décisions humaines** : les proposer, ne jamais les écrire au nom du propriétaire.

## Chaîne

### 1. Pistes de direction
Proposer 2 ou 3 pistes réellement différentes, sous forme de prototypes (`<site>/design/directions/`). Chaque piste annonce trois réglages, sur 1–10 :
- **variété** (symétrie stricte → composition asymétrique) ;
- **densité** (aéré → dense) ;
- **mouvement** (statique → expressif), qui se traduit dans le brief par `design.motion` : `none`, `subtle` ou `expressive`.

Le mode de la surface (Impeccable) cadre l'ambition : une page commerciale est « Persuade », une page de contenu « Read ».

### 2. Construction
Avant toute modification d'interface, relire le plancher de qualité : `engine/agent/vendor/impeccable/reference/craft-floor.md`. Pendant la construction, appliquer `engine/agent/vendor/ibelick-skills/baseline-ui/SKILL.md` **sauf sa section « Stack »**, transposée en CSS natif (`text-wrap: balance`, `font-variant-numeric: tabular-nums`, `100dvh`…).

Reprendre un modèle d'une bibliothèque de composants (shadcn/ui, Magic UI…) : le réécrire en `.astro` + CSS, sans React, et déclarer sa provenance (source, licence copiée, commit, adaptations) dans `<site>/components/registry.yaml`. Les bibliothèques sous licence restreinte (Commons Clause, propriétaire) sont refusées dans le template et soumises à une décision du propriétaire dans un site client (ADR 0008) : ne jamais remplir cette décision. Vérifier avec `npm run factory:components -- check`.

### 3. Critique (après un premier rendu complet)
`engine/agent/vendor/impeccable/reference/critique.md` avec `engine/agent/vendor/impeccable/reference/critique-rubric.md`. Rendre la critique à l'humain avec les captures de l'usine ; ne rien « approuver ».

### 4. Corrections ciblées (une commande à la fois, choisie d'après la critique)
| Besoin | Référence |
|---|---|
| Rythme, espacements, hiérarchie | `engine/agent/vendor/impeccable/reference/layout.md` |
| Typographie | `engine/agent/vendor/impeccable/reference/typeset.md` |
| Trop chargé | `engine/agent/vendor/impeccable/reference/quieter.md` · `engine/agent/vendor/impeccable/reference/distill.md` |
| Libellés, erreurs, microcopie | `engine/agent/vendor/impeccable/reference/clarify.md` |
| Largeurs d'écran | `engine/agent/vendor/impeccable/reference/adapt.md` |
| Cas limites, langues, erreurs | `engine/agent/vendor/impeccable/reference/harden.md` |
| Performance | `engine/agent/vendor/impeccable/reference/optimize.md` |
| Animation | `engine/agent/vendor/impeccable/reference/animate.md`, puis `engine/agent/vendor/ibelick-skills/fixing-motion-performance/SKILL.md` |

Les liens de ces références vers `new-work`, `live`, `ios`, `android` ou `visualize` ne sont pas fournis : ces chemins sont hors périmètre.

### 5. Animation (couche `@engine/motion`)
Seulement si `design.motion` n'est pas `none`. Utiliser les attributs du moteur, jamais une bibliothèque ajoutée par le site :
- `data-motion="enter"` : **le** moment fort de la page (en général l'accroche du héros). Un seul par page.
- `data-motion="stagger"` sur une liste qui apparaît comme une liste ; ses enfants entrent en cascade bornée.
- `data-motion="reveal"` : apparition liée au défilement, avec parcimonie — jamais sur toutes les sections.
- Transitions entre pages : automatiques (fondu), désactivées en mouvement réduit.

Tout reste visible sans JavaScript, sans animation et en `prefers-reduced-motion`. Pas de boucle perpétuelle, pas de propriété de mise en page animée.

### 6. Finition et accessibilité
`engine/agent/vendor/impeccable/reference/polish.md`, `engine/agent/vendor/impeccable/reference/audit.md` et `engine/agent/vendor/ibelick-skills/fixing-accessibility/SKILL.md`.

### 7. Vérifications de l'usine (preuves, jamais des intentions)
```bash
npm run factory:validate -- --mode preview
```
```bash
npm run build
```
```bash
node tests/visual/review.ts --pages /,/contact/
```
```bash
node tests/visual/text-zoom.ts --pages /,/contact/
```
```bash
node tests/visual/motion.ts --pages /
```
Puis, sur une release : `npm run qa:recipe` et `npm run qa:perf`. Rapporter les sorties observées, échecs compris (invariant 8).

## Tics à refuser par défaut (le brief peut en décider autrement)
Cartes identiques icône + titre + texte comme structure de page ; « gros chiffre + petit libellé » ; surtitre au-dessus de chaque titre ; texte en dégradé ; verre dépoli décoratif ; violet/bleu « IA » ; halos lumineux ; emoji en guise d'icônes ; mots creux (« élever », « fluide », « sans couture », « nouvelle génération ») ; noms et chiffres de démonstration ; animation identique sur chaque section.
