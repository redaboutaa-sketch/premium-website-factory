# ADR 0008 — Provenance des composants d'interface repris de tiers

Statut : accepté · 2026-12-05

## Contexte
Les bibliothèques de composants (shadcn/ui, Magic UI, Aceternity UI, React Bits…) sont surtout utiles à l'usine comme **modèles** : structure, interactions, accessibilité, réécrits en `.astro` + CSS (voir ADR 0007 pour l'animation). Reprendre leur code, même adapté, c'est redistribuer du code de tiers, avec sa licence. Deux d'entre elles l'interdisent :
- **React Bits** : MIT + Commons Clause — redistribution des composants interdite, même « dans un lot » ;
- **Aceternity UI** : licence propriétaire (version Pro non redistribuable ; conditions des composants gratuits non vérifiées, site bloqué par le réseau de la session de revue).

Le dépôt est un **template public** : tout ce qui est dans `engine/` et `examples/` est redistribué à chaque site créé.

## Décision
1. **Registre** `<site>/components/registry.yaml` (`engine/components/`), sur le modèle du registre d'actifs : pour chaque composant repris, les fichiers du site concernés, `origin` (`original` · `adapted` · `copied`), la source (projet, URL https, **commit** de préférence ou version, chemin amont, licence SPDX ou `LicenseRef-…`, texte de licence copié dans le site, date), les adaptations, et la **décision humaine** éventuelle. Un composant écrit pour le site n'a pas à y figurer.
2. **Politique** (`engine/components/policy.ts`) : licences permissives reconnues (MIT, Apache-2.0, BSD, ISC, 0BSD, CC0, Unlicense, MIT-0) ; licence restrictive (Commons Clause, propriétaire, `LicenseRef-…`) ou non reconnue = restreinte. React Bits et Aceternity sont restreints **quelle que soit la licence déclarée**.
3. **Template** (`examples/`, `engine/`) : code restreint refusé, même déclaré, même avec une décision.
4. **Site client** : code restreint admis seulement s'il est déclaré au registre **et** autorisé par une décision du propriétaire (`decision`), qu'un agent ne remplit jamais.
5. **Recherche de traces** dans le code du site (`.astro`, `.ts(x)`, `.js(x)`, `.css`, `.vue`, `.svelte`, `.html`) et dans les dépendances de `package.json` : une trace de source restreinte hors d'une entrée autorisée bloque le build (`component.undeclared-restricted`). C'est une **détection par nom** (URL, nom de projet, commentaire d'origine) : du code recopié sans aucune mention n'est pas détectable ; le registre reste une obligation de l'agent.
6. **Release** : pour chaque composant non original, le texte de licence est copié dans `LICENSES/components/<id>.LICENSE` et la provenance dans `LICENSES/components/provenance.json` (hors `public/`, jamais servi). Contrôles d'audit `licenses.components` et `components.provenance`.

## Contrôles
- Build et `factory:validate` : toute anomalie de provenance bloque (fichier absent, double déclaration, licence absente, source manquante ; en preview : commit ou version, description des adaptations, décision pour une licence restreinte).
- `npm run factory:components -- check [--mode m]`.
- `engine/tests/components.test.ts` : aucune trace restreinte dans `engine/`, `examples/`, `.claude/` ni dans `package.json` ; classement des licences ; refus dans le template ; décision requise dans un site client ; code restreint non déclaré détecté (commentaire, import, dépendance) ; schéma.
- `tests/integration/release.test.ts` : licence et provenance livrées, audit qui détecte une licence retirée, build refusé sur du code restreint non déclaré.

## Limites
La politique ne juge pas la compatibilité fine entre licences (GPL, LGPL… sont « non reconnues » et exigent une décision). Les licences des **dépendances npm** livrées dans le JavaScript (Motion, polices) restent traitées par l'audit de release existant, pas par ce registre.
