/**
 * Politique de licences des composants d'interface.
 *
 *  - permissive : utilisable partout (template, moteur, site client), avec la
 *    licence reprise dans la release ;
 *  - restricted : la licence interdit de redistribuer les composants (Commons
 *    Clause, licence propriétaire). JAMAIS dans `engine/` ni dans le template
 *    (`examples/`, `engine/starter/`). Dans le site d'un client : seulement
 *    après décision humaine enregistrée ;
 *  - unknown : licence non reconnue, traitée comme restreinte.
 *
 * Certaines sources sont restreintes QUELLE QUE SOIT la licence déclarée
 * (une déclaration erronée ne les rend pas redistribuables).
 *
 * Ce fichier nomme les sources restreintes : il est exclu de la recherche de
 * code restreint (voir RESTRICTED_SCAN_EXCLUDE).
 */

const PERMISSIVE = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', '0BSD', 'CC0-1.0', 'Unlicense', 'MIT-0']);

/** Sources dont la licence interdit la redistribution des composants. */
export const RESTRICTED_SOURCES = [
  { project: 'React Bits', pattern: /react-?bits|reactbits\.dev/i, reason: 'MIT + Commons Clause : redistribution des composants interdite, même « dans un lot »' },
  { project: 'Aceternity UI', pattern: /aceternity/i, reason: 'licence propriétaire : redistribution interdite (conditions des composants gratuits non vérifiées)' },
] as const;

/** Marqueur générique d'une licence qui restreint la redistribution. */
const RESTRICTIVE_LICENSE = /commons[- ]clause|proprietary|propri[ée]taire|LicenseRef-/i;

export type LicenseClass = 'permissive' | 'restricted' | 'unknown';

export function classify(license: string, url: string, project = ''): { cls: LicenseClass; reason: string } {
  const hit = RESTRICTED_SOURCES.find((s) => s.pattern.test(url) || s.pattern.test(project));
  if (hit) return { cls: 'restricted', reason: `${hit.project} — ${hit.reason}` };
  if (RESTRICTIVE_LICENSE.test(license)) return { cls: 'restricted', reason: `licence « ${license} » : redistribution restreinte` };
  // Expression SPDX simple : toutes les licences combinées doivent être permissives.
  const parts = license.split(/\s+(?:AND|OR)\s+/).map((p) => p.replace(/[()]/g, '').trim());
  if (parts.every((p) => PERMISSIVE.has(p))) return { cls: 'permissive', reason: license };
  return { cls: 'unknown', reason: `licence « ${license} » non reconnue par l'usine` };
}

/** Fichiers de code examinés par la recherche de code restreint. */
export const CODE_FILE = /\.(astro|ts|tsx|js|jsx|mjs|cjs|css|scss|vue|svelte|html)$/;
/** Exclus : la politique elle-même et ses tests, qui nomment les sources. */
export const RESTRICTED_SCAN_EXCLUDE = ['engine/components/policy.ts', 'engine/tests/components.test.ts'];
