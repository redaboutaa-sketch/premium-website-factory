# ADR 0006 — Skills de design tiers pour les agents

Statut : accepté · 2026-12-05

## Contexte
Des collections de consignes de design pour agents (« skills ») promettent de corriger les tics des interfaces générées. Trois ont été examinées : Taste Skill, Impeccable, UI Skills (ibelick). Ce sont des **instructions exécutées par l'agent avec ses droits** : elles relèvent de la chaîne d'approvisionnement au même titre qu'une dépendance.

## Décision
1. **Copie, jamais installation dynamique.** Les fichiers retenus sont copiés **sans modification** depuis un commit précis dans `engine/agent/vendor/<source>/`, licence comprise, et verrouillés par empreinte (`engine/agent/vendor/lock.json`). `npx skills add` (dernière version) n'est pas utilisé.
2. **Pas de chargement automatique.** Les copies vivent hors de `.claude/skills/`. La seule entrée est le skill de l'usine `.claude/skills/factory-design/SKILL.md`, qui fixe la priorité : `AGENTS.md` > brief et décisions > orchestration > références tierces.
3. **Texte uniquement.** Aucun script, binaire, hook ou exécutable n'est repris (`factory:skills --check` le refuse).
4. **Retenu :**
   - Impeccable (Apache-2.0) @ `fd00b34` : 14 références (critique et grille, audit, finition, plancher de qualité, mise en page, typographie, sobriété, épure, microcopie, adaptation, robustesse, performance, animation) + LICENSE + NOTICE. Écartés : `SKILL.md` (routage vers `init`, qui propose un compte, et vers `hooks`/`live`/`generate`), `scripts/` (lanceur qui télécharge un binaire, installe des hooks, injecte dans le navigateur), chemins de génération d'images.
   - ibelick/skills (MIT) @ `aa3806d` : `baseline-ui`, `fixing-accessibility`, `fixing-motion-performance`. La section « Stack » de `baseline-ui` (Tailwind, `motion/react`, Radix/Base UI) est écartée par l'orchestration.
5. **Refusé (non copié) :** Taste Skill v2.5 (hook `Stop` exécutant des scripts, 40 Mo de photos et rendus de droits non établis, photos de remplacement imposées, interdiction des numéros d'immatriculation/TVA contraire aux mentions légales) et v1 (React/Next/Tailwind/Framer imposés, images externes, **consigne d'inventer des chiffres réalistes**, contraire à l'invariant 4). Ses idées utiles — réglages variété/densité/mouvement, liste des tics — sont réécrites dans l'orchestration, sans copie.

## Mise à jour d'une source
Cloner l'amont au nouveau commit, copier les mêmes fichiers, **relire le diff**, puis `npm run factory:skills -- --relock` et mettre à jour `commit` dans le verrou. Le diff des copies et du verrou passe en revue comme du code.

## Contrôles
`npm run factory:skills -- --check` (inclus dans `npm run check`) : empreintes, fichiers non déclarés, exécutables, hooks, sources hors verrou, références de l'orchestration absentes ou vers une source refusée. Tests : `engine/tests/agent-skills.test.ts`.

## Limites
Les règles de détection d'Impeccable vivent dans son binaire, non repris : elles ne sont **pas** exécutées. Les vérifications restent celles de l'usine (revue outillée, texte 200 %, recette, Lighthouse). Une consigne tierce n'est jamais une preuve.
