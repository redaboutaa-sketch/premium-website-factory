# Rapport qualité — résultats observés

Seuls figurent des résultats de commandes réellement exécutées, avec leur environnement. « Local » = session de développement (conteneur Linux, Node 26.13.1, PHP CLI 8.3.6, Docker 29.9.3, **Chromium 158 préinstallé, hors révision Playwright**). « CI » = GitHub Actions.

## Îlots interactifs et budget JavaScript — 2026-12-05 (ADR 0009)
- Expérience hors dépôt (Astro 7.4.13) : îlots React 19.3.1 et Preact 11.2.0 hydratés sous la CSP réelle, **0 violation**, `client:load`/`client:visible` fonctionnels, rendu serveur visible sans JavaScript.
- Poids de l'accueil : React **74,5 Ko** gzip (build refusé par le nouveau contrôle), Preact **14,4 Ko**. Décision : aucun îlot dans le moteur ; Preact seulement sur besoin client documenté.
- Contrôle de build `engine/astro/js-budget.ts` (60 Ko gzip par page, partagé avec `qa:perf`) : démo A au plus 5,9 Ko (`/contact/`), démo B aucun JavaScript.

## Provenance des composants tiers — 2026-12-05 (ADR 0008)
Observé localement (Node 26.13.1, PHP 8.3.6, Composer présent) :
- `npm test` : 16 fichiers, **135/135** (dont `engine/tests/components.test.ts` 9/9 et le test de release « composants repris de tiers »).
- `npm run check` (démo A) : schéma, skills, `astro check` 0 erreur, `tsc` du moteur.
- `npm run factory:components -- check --mode release` : démo A conforme (2 entrées `original`) ; démo B et gabarit de départ : aucun registre, conformes.
- Release de test avec un composant adapté (MIT) : `LICENSES/components/<id>.LICENSE` et `provenance.json` livrés, `qa:release` 0 ; licence retirée → audit `licenses.components` en échec ; trace de source restreinte non déclarée → build refusé (`component.undeclared-restricted`).
- Limite : détection par nom (URL, projet, commentaire) ; du code recopié sans aucune mention n'est pas détectable.
- Démo A : numéros du « registre des prestations » qui se coupaient en « 0 / 2 » à 1440 px — corrigé (`1d6afbd`), vérifié par `motion.ts` (4/4), `text-zoom.ts`, `review.ts`.

## Skills de design et couche d'animation — 2026-12-05 (ADR 0006, 0007)

| Contrôle | Commande | Environnement | Résultat |
|---|---|---|---|
| Copies des skills tiers conformes au verrou | `npm run factory:skills -- --check` | local | Impeccable @ `fd00b34` 16 fichiers, ibelick/skills @ `aa3806d` 4 fichiers ; identiques octet pour octet à l'amont ; Taste Skill v2.5 et v1 refusés (motifs dans le verrou) |
| Rejets (copie modifiée, fichier non déclaré, exécutable, source hors verrou, référence absente ou refusée) | `vitest run engine/tests/agent-skills.test.ts` | local | 6/6 |
| Branchement de l'animation (niveau du brief, `none` sans rien charger, layout non branché → échec, niveau inconnu → refus) | `engine/tests/motion.test.ts`, `tests/integration/build.test.ts` | local | 3/3 et 4/4 |
| Suite complète | `npm test` | local | 15 fichiers, 125 tests |
| Animation sous la CSP réelle | `node tests/visual/motion.ts --pages /,/en/,/prestations/diagnostic-achats/` | local, Chromium 158 | 6/6 (3 pages × 390/1440) : 0 violation CSP, 5 éléments masqués sous la ligne de flottaison puis révélés sur l'accueil, aucun résidu ni animation en cours, CLS ≤ 0,0032 ; mouvement réduit et sans JavaScript : tout visible |
| Défaut trouvé par la mesure | même commande | local | script de 73 Ko (moteur complet de Motion) → `motion/mini` : **11,3 Ko bruts, 5,5 Ko transférés** |
| CLS de l'accueil | sonde de décalage, avec et sans la couche | local | 0,002 présent **avant** la phase B (chargement de police) ; non causé par l'animation |
| Release A (niveau `subtle`) | `release`, `qa:release` | local | 29 contrôles dont `licenses.motion` ; 4 licences MIT livrées |
| Recette nginx + PHP-FPM | `qa:recipe` | local (Docker, Chromium 158) | 44/44 |
| Lighthouse, release servie par nginx | `qa:perf` (médiane de 3, mobile) | local, Lighthouse 13.6.0 | accueil, détail, contact, EN : **perf 100, a11y 100**, LCP ≈ 750 ms (inchangé), TBT 0, CLS 0 (0,002 sur `/en/`), 164 Ko transférés (158 avant) |
| Revue outillée et texte 200 % | `review.ts`, `text-zoom.ts` | local | réussis sur 4 pages |

**Échecs CI observés puis corrigés** — runs [45417081490](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45417081490) (`fb52529`, documentation seule) et [47520708738](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/47520708738) (`7e989fc`, phase A) : `qa:deploy` 17/18, **1 requête sur 987 puis 741** en « fetch failed » pendant la bascule. Cause : le client de charge réutilisait une connexion keep-alive que l'ancien worker fermait au `nginx -s reload` ; la requête n'atteignait aucun worker (aucun statut HTTP). Le test passait jusque-là par chance. Correction du **test**, pas du serveur : une relance unique, seulement pour cette erreur (`UND_ERR_SOCKET`), comptée dans le rapport, comme le fait un navigateur ; statut ≠ 200, connexion refusée ou échec après relance restent des erreurs. Local après correction : 18/18, 442 requêtes, 0 erreur, 1 relance.

**CI observée — run [47521984973](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/47521984973) (`589c4bb`) : succès.** validate Node 26.13.1 et 24.22.3 ; recette formulaire 62/62 (Chromium 159, Firefox 159, WebKit 27.2) ; bascule 18/18 (1000 requêtes, 0 erreur, 0 relance pendant la charge) ; Lighthouse : 100 / 100 / 98 / 100 / 97 (TBT ≈ 190 ms sur contact et résultat, variation du runner déjà observée), CLS 0, JS 5,5 Ko ; animation 8/8 sous Chromium 159 verrouillé.

Non vérifié : Firefox et WebKit pour l'animation (CI : Chromium verrouillé seulement) ; aucune mesure terrain. Le rendu animé de la démo A reste à approuver par le propriétaire.

## Publication attestée — 2026-11-24
**Run [45414963273](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45414963273) (`fc6769f`), `release.yml`, démo A en preview : succès.**

| Étape | Résultat observé (journal) |
|---|---|
| build : assemblage, audit, `qa:release` | réussi ; release `ostral-demo-preview-b475330de9c6` |
| empreinte de l'archive | `2e0228089ff5882bd45bfab642b3deed307d11eefd6dbbbcb21cc91b56d05af3` |
| attestation de provenance | signée ; Rekor logIndex 4080020675 ; attestation du dépôt 71651493 |
| publish : empreinte après transfert | identique |
| publish : `gh attestation verify --signer-workflow` | réussi |
| release GitHub | créée en **brouillon** (archive, `.sha256`, `release.json`) |

Rien déployé. Environnement `release` sans relecteur requis (non activé). `release:verify` côté opérateur sur l'archive téléchargée du brouillon : **vérifiée** (exit 0, même sha256) ; copie altérée : refusée (exit 1). Premier essai refusé faute d'accès réseau aux racines TUF Sigstore et au stockage des bundles — échec fermé, comme prévu ; hôtes ajoutés à l'environnement de développement.

## Incrément 4 — 2026-11-24 (registre d'actifs, publication des faits par surface)

| Contrôle | Commande | Environnement | Résultat |
|---|---|---|---|
| Règles d'actifs, observation, module virtuel | `vitest run engine/tests/assets.test.ts` | local | 10/10 |
| Builds réels : sitemap de production sans pages noindex ; fait « html seulement » recopié en meta → échec ; actif non approuvé demandé → échec ; image hors registre → échec ; og:image émise seulement après approbation | `vitest run tests/integration/build.test.ts` | local | 11/11 |
| Release de production : contrôles d'indexation (accueil, sitemap, exclusion noindex, robots) | `vitest run tests/integration/release.test.ts` | local | 5/5 |
| Fixture B : 3 schémas émis, benchmark et photo en conflit absents | `tests/integration/reuse.test.ts` | local | réussi |
| Suite complète | `npm test` | local | 11 fichiers, 96 tests |
| Release + recettes | `release`, `qa:release`, `qa:recipe`, `qa:deploy` | local (Docker, Chromium 158) | audit 28 contrôles ; 44/44 ; 18/18 |

Décisions en attente (non prises par l'agent) : approbation de l'image de partage de la démo A ; approbation du rendu final de la piste A.

## Incrément 5 — 2026-11-24 (bascule, rollback, mise à jour de l'usine)

| Contrôle | Commande | Environnement | Résultat |
|---|---|---|---|
| Bascule / rollback / intégrité | `npm run qa:deploy` | local : `factory-deploy.sh` exécuté dans le conteneur nginx 1.30.8 (busybox), PHP-FPM 8.4.28, 3 releases réelles | **18/18** : v1 → v2 sous trafic (484 requêtes, 0 erreur), pages ET PHP basculés sans redémarrer PHP-FPM, rollback puis réactivation, archive altérée / empreinte erronée / empreinte absente refusées, v3 défaillante → retour automatique, liste, purge, journal. 3 relances keep-alive côté client de test hors charge (comportement attendu après `nginx -s reload`, documenté) |
| Mise à jour de l'usine | `vitest run tests/integration/upgrade.test.ts` | local, copie client git réelle | 3/3 : conflit détecté et jamais écrasé ; empreinte / version / archive erronées refusées ; application sur `factory-upgrade/0.2.0`, `site/` inchangé, site toujours valide ; retour arrière |
| Plan et migrations | `engine/tests/upgrade-plan.test.ts`, `engine/tests/migrations.test.ts` | local | 10/10 |
| Suite complète | `npm test` | local | 10 fichiers, 79 tests |
| Manifeste | `factory:manifest --check` | local | 149 fichiers gérés, à jour |

**CI observée — run [45401255936](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45401255936) (`d950a5f`) : succès.** Manifeste vérifié (marqueur `.factory-template`) ; 79 tests sur Node 26.13.1 et 24.22.3 (dont upgrade de bout en bout) ; recette formulaire 62/62 (Chromium 159, Firefox 159, WebKit 27.2) ; **recette de bascule 18/18 sur le runner (1020 requêtes pendant la bascule, 0 erreur ; 2 relances keep-alive hors charge)** ; Lighthouse : 98 / 97 / 100 / 97 / 97 (accueil, détail FR, contact, détail EN, résultat), CLS 0 partout. Le TBT d'environ 190 ms touche cette fois les pages SANS script et pas le contact (0 ms) : la variation observée au run 7 relève du processeur du runner, pas du script du formulaire.

Non couvert : serveur réel, TLS, profil Apache mutualisé. (Attestation de provenance : voir la section « Publication attestée ».)

## Incrément 3 — 2026-11-24 (pages de détail, laboratoire de performance, texte agrandi)

| Contrôle | Commande | Environnement | Résultat |
|---|---|---|---|
| Lighthouse, release servie par nginx 1.30.8 (configuration générée, gzip) | `npm run qa:perf -- --release <dir>` | local, Lighthouse 13.6.0, Chromium 158, mobile, throttling simulé, 3 exécutions/page, médiane | 5 pages (accueil, détail FR, contact, détail EN, résultat) : **performance 100, accessibilité 100, CLS 0, TBT 0 ms, LCP simulé ≈ 751 ms** ; JS 0 Ko externe, 2,9 Ko inline (contact) ; 158 Ko transférés (accueil). Rapport : `examples/fixture-a-services/design/reports/lighthouse-local.json` |
| Défaut trouvé par la mesure | même commande | local | page de résultat : CLS 0,141 et perf 95 — police du texte non préchargée et latin-ext préchargé inutilement. **Corrigé** (préchargement Public Sans, sous-ensemble latin seul) → CLS 0, perf 100, accueil 194 → 158 Ko |
| Texte agrandi à 200 % | `node tests/visual/text-zoom.ts` | local, Chromium 158 | 9 pages × 360/1280 px : 18/18 sans débordement ni texte coupé, **après corrections** (grille 12 colonnes limitée à ≥ 60rem, césure, colonne `minmax(0,1fr)`, tableau défilant) |
| Revue outillée | `node tests/visual/review.ts` | local, Chromium 158 | 6 pages × 4 largeurs : aucun problème (mesure du texte courant corrigée : paragraphe le plus long) |
| Tests | `npm test` | local | 66/66 |
| Recette nginx + PHP-FPM | `npm run qa:recipe` | local | 44/44 |

**CI observée — run [45397781935](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45397781935) (`8d71462`) : succès** (validate Node 26.13.1 et 24.22.3, recipe). Lighthouse 13.6.0 / Chromium 159 (révision verrouillée), médiane de 3 : accueil 100 (CLS 0,002), détail FR 100, **contact 97 (TBT 208 ms)**, détail EN 100, résultat 100 ; poids identiques au local (158 Ko accueil, 2,9 Ko de JS inline au contact). Le TBT du contact varie entre l'environnement local (0 ms) et le runner (208 ms) : bruit de mesure CPU probable sur le script du formulaire, à surveiller, budget respecté. Revue outillée 6 pages × 4 largeurs et texte 200 % 18/18 : réussis. Run 6 (`ceab671`) annulé par le push suivant.

Limites : laboratoire uniquement (aucune donnée terrain, aucun INP mesuré) ; HTTP local sans TLS ni HTTP/2 ; preview `noindex` (audits SEO d'indexabilité et HTTPS non pertinents ici, non retenus comme budgets). Scores Lighthouse = indicateurs, pas validation de la direction artistique ni de l'accessibilité complète.

## Incrément 2 — 2026-11-24

| Contrôle | Commande | Environnement | Résultat |
|---|---|---|---|
| Types et schéma | `npm run check` | local | 0 erreur, 0 avertissement ; JSON Schema à jour |
| Tests (contrats, rejets, frontières, builds réels, parité, release, réutilisation) | `npm test` | local | 7 fichiers, 66 tests passés |
| Parité JS/PHP (22 vecteurs) | `vitest run engine/tests/form-parity.test.ts` | local, PHP 8.3.6 et image `php:8.4-fpm-alpine` (8.4.28) | identique sur les deux |
| Release A | `npm run release -- --profile vps-nginx --profile-json tests/recipe/profile.json` | local | 26 contrôles d'audit, 0 bloquant ; `vendorSource: source-fallback` (archive dist Composer inaccessible localement) |
| Reproductibilité | deux assemblages successifs | local | même identité, `SHA256SUMS` identiques |
| Recette nginx + PHP-FPM | `npm run qa:recipe -- --release <dir>` | local : nginx 1.30.8 + PHP 8.4.28 (images épinglées par digest), Chromium 158 | 44/44 contrôles (rapport : `.generated/reports/<id>/recipe.json`, non versionné) |
| Revue visuelle outillée | `node tests/visual/review.ts` | local, Chromium 158 | 5 pages × 4 largeurs : 0 débordement, 0 violation CSP, cibles conformes |
| Fixture B | `astro build` | local | construite sans modification du moteur ; aucune fuite croisée (test) |
| CI complète | `.github/workflows/ci.yml` | CI | run 4 : succès (voir ci-dessous) |

## CI observée
| Run | Commit | Jobs | Conclusion |
|---|---|---|---|
| [45382410714](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45382410714) | `09ceb96` (incrément 1) | validate (Node 26.13.1, 24.22.3) | succès |
| [45392424365](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45392424365) | `f96a6e4` | — | annulé (remplacé par le run 3, `cancel-in-progress`) |
| [45392531749](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45392531749) | `3233a79` | validate ×2 : succès · recipe : **échec** après 26 contrôles réussis — le script de recette (utilisateur non root) ne pouvait pas effacer le compteur de débit créé par `www-data` ; défaut du script, pas de l'endpoint | échec |
| [45393386104](https://github.com/redaboutaa-sketch/premium-website-factory/actions/runs/45393386104) | `0f6e929` | validate (Node 26.13.1, 24.22.3) · recipe | **succès** |

Détail du run 4, job `recipe` (journal GitHub Actions) :
- navigateurs de la révision Playwright 1.65.1 : **Chromium 159.0.8154.6, Firefox 159.0, WebKit 27.2** ;
- parité JS/PHP sur l'image PHP 8.4 : réussie ;
- release assemblée et auditée, `qa:release` (empreintes + ré-audit) : réussi ; 131 fichiers (archive Composer « dist » disponible sur le runner ; 288 en local avec repli sur les sources) ;
- recette nginx 1.30.8 + PHP 8.4.28 : **62/62 contrôles** (HTTP, en-têtes, surfaces non servies, rejets, capture SMTP, panne de transport, parcours sans et avec JavaScript sur les trois moteurs, limitation de débit, journaux sans corps de message) ;
- revue visuelle (Chromium 159) : 5 pages × 4 largeurs, aucun problème relevé ;
- rapports et captures : artefact `recette-0f6e929…` (rétention 14 jours).

## Ce qui reste `pending_external` ou non couvert
- Réception dans une boîte réelle, en-têtes SPF/DKIM/DMARC, DNS, TLS : aucun domaine ni boîte autorisés (démo fictive).
- Hébergement réel, bascule atomique et rollback sur serveur : non exécutés.
- Profils `apache-shared` et `vps-proxy` : non implémentés.
- Performance labo (Lighthouse) et terrain : non mesurées à ce stade.
- Zoom texte 200 %, lecteurs d'écran : non testés ; revue humaine du rendu : en attente du propriétaire.
