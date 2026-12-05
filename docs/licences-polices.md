# Licences des polices

| Famille | Paquet (version verrouillée) | Licence | Texte de licence | Fichiers servis |
|---|---|---|---|---|
| Newsreader (variable) | @fontsource-variable/newsreader 5.3.0 | SIL OFL 1.1 | `node_modules/@fontsource-variable/newsreader/LICENSE` | latin, latin-ext (wght normal), latin italique |
| Public Sans (variable) | @fontsource-variable/public-sans 5.3.0 | SIL OFL 1.1 | `node_modules/@fontsource-variable/public-sans/LICENSE` | latin, latin-ext |
| IBM Plex Sans Condensed | @fontsource/ibm-plex-sans-condensed 5.3.0 | SIL OFL 1.1 | `node_modules/@fontsource/ibm-plex-sans-condensed/LICENSE` | 400/500/600, latin, latin-ext |
| IBM Plex Mono | @fontsource/ibm-plex-mono 5.3.0 | SIL OFL 1.1 | `node_modules/@fontsource/ibm-plex-mono/LICENSE` | 400, latin, latin-ext |

Licence relevée dans le champ `license` du registre npm et le fichier LICENSE du paquet le 2026-11-24. L'OFL autorise l'usage commercial et l'intégration web ; la redistribution des fichiers doit rester accompagnée de la licence — à inclure dans l'archive de release (incrément 2). Une fois la piste choisie, les familles de l'autre piste sont retirées de `design/fonts.ts`.

## Code tiers servi au navigateur

| Paquet (version verrouillée) | Licence | Quand il est servi | Licence livrée |
|---|---|---|---|
| motion 14.14.0 (+ framer-motion, motion-dom 14.14.0, motion-utils 14.7.0) | MIT | seulement si `design.motion` ≠ `none` (ADR 0007) | `LICENSES/<paquet>.LICENSE` de la release, contrôle d'audit `licenses.motion` |

Relevé dans les fichiers `LICENSE.md` des paquets le 2026-12-05. GSAP n'est pas utilisé par le moteur (licence propriétaire « no charge » ; voir ADR 0007).
