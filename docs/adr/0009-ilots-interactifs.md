# ADR 0009 — Îlots interactifs (React, Preact) : expérience et budget JavaScript

Statut : accepté · 2026-12-05 · **aucun îlot intégré au moteur** ; budget JavaScript par page contrôlé au build.

## Question
Les bibliothèques de composants examinées (shadcn/ui, Magic UI, React Bits…) sont en React. L'usine produit des pages statiques, sans `unsafe-inline`, avec un budget de 60 Ko de JavaScript transféré par page (`qa:perf`). Deux inconnues : (1) les îlots hydratés d'Astro 7 passent-ils la CSP native par empreintes ? (2) que coûtent-ils ?

## Expérience (2026-12-05, copie jetable du dépôt, rien de commité)
Démo A + un composant `Toggle` (compteur dans un `<button aria-pressed>`) en `client:load`, `client:idle` et `client:visible` ; intégration ajoutée à la configuration ; build puis Chromium 158 sous la CSP réelle (balise `meta` émise par Astro ; l'en-tête nginx ne contient pas de `script-src`). Versions : Astro 7.4.13, `@astrojs/react` 7.1.9 + React 19.3.1, puis `@astrojs/preact` 6.1.6 + Preact 11.2.0 (toutes publiées depuis plus de deux semaines).

| | React | Preact |
|---|---|---|
| Scripts inline d'Astro (définition d'`astro-island`, directives) | 4, tous hachés dans `script-src` | idem |
| Violations CSP | 0 | 0 |
| Hydratation (`load` après clic, `visible` après défilement puis clic) | ✓ | ✓ |
| `client:visible` chargé avant défilement | non | non |
| Sans JavaScript | rendu serveur visible, bouton inerte | idem |
| JS de l'accueil (gzip, mesuré par le contrôle ci-dessous, animation comprise) | **74,5 Ko** — dont `react-dom` client 212 836 o bruts / 65 559 o gzip -9 | **14,4 Ko** |
| Budget 60 Ko | **dépassé** (build refusé) | respecté |
| Dépendances de développement ajoutées | 10 paquets | 63 paquets (dont la chaîne Babel du préréglage Vite) |

Seule erreur console observée : `404` sur `/favicon.ico` (la démo n'a pas de favicon), sans lien avec les îlots.

## Décision
1. **Aucun îlot dans le moteur pour l'instant.** Aucun site de l'usine n'en a besoin : les interactions existantes (formulaire, animation) sont servies par quelques Ko de JavaScript.
2. **React : refusé** comme mécanisme d'îlot par défaut — son seul moteur de rendu dépasse le budget d'une page.
3. **Preact : voie retenue si un client a un besoin d'interactivité réel** (filtre, configurateur, simulateur). Conditions : décision consignée dans `<site>/decisions/` ; ajout de `design.islands` (opt-in) et chargement dynamique de l'intégration par le moteur, avec ses tests (CSP, hydratation, sans JavaScript, budget) ; composants réécrits ou adaptés avec leur provenance (ADR 0008) ; le contenu essentiel reste servi en HTML (amélioration progressive).
4. **Budget JavaScript par page contrôlé au build** (`engine/astro/js-budget.ts`), pour tous les sites, îlots ou non : scripts inline + externes + `modulepreload` + `component-url` / `renderer-url` / `before-hydration-url`, avec la fermeture des imports statiques et dynamiques ; poids gzip (niveau 6) de chaque fichier, une fois par page ; plafond **60 Ko** (`JS_BUDGET_BYTES`, partagé avec `qa:perf`). Dépassement = build refusé, page et fichiers listés.

## Contrôles
- `engine/tests/js-budget.test.ts` : imports statiques/dynamiques sans double compte, îlots et scripts inline comptés, JSON-LD exclu, dépassement détecté.
- `tests/integration/build.test.ts` : budget annoncé sur la démo A ; page avec 96 Ko aléatoires importés → build refusé.
- Observé : démo A au plus 5,9 Ko par page (contact) ; démo B, aucun JavaScript ; copie expérimentale React refusée (74,5 Ko sur `/` et `/en/`).

## Reproduire l'expérience
Dans une copie du dépôt (jamais dans le template) : `npm i -D @astrojs/react@7.1.9 react@19.3.1 react-dom@19.3.1` (ou `@astrojs/preact@6.1.6 preact@11.2.0`), ajouter l'intégration en tête de `integrations` dans `factoryConfig`, `"jsx": "react-jsx"` et `jsxImportSource` dans `tsconfig.json`, un composant `.tsx` utilisé avec `client:load` / `client:visible`, puis `npm run build` et un contrôle navigateur sous CSP (modèle : `tests/visual/motion.ts`).

## Limites
Laboratoire, un seul composant minimal : un vrai composant (et ses dépendances) pèse davantage. Estimation gzip au build ≠ transfert réel (niveau de compression nginx) : `qa:perf` reste la mesure servie. INP non mesuré.
