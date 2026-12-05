/**
 * Règles du registre de provenance des composants, et recherche de code
 * d'origine restreinte. Toute anomalie est bloquante pour le mode concerné :
 * du code de tiers sans provenance établie ne part pas en preview.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Mode } from '../contracts/brief.ts';
import { type Issue, issue } from '../contracts/issues.ts';
import type { ComponentRegistry } from './contract.ts';
import { classify, CODE_FILE, RESTRICTED_SCAN_EXCLUDE, RESTRICTED_SOURCES } from './policy.ts';

export const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

/** Un site du template (exemples, gabarit de départ) est redistribué avec l'usine. */
export function isTemplateSite(siteDir: string, root = REPO_ROOT): boolean {
  const rel = relative(root, siteDir).split('\\').join('/');
  return rel.startsWith('examples/') || rel.startsWith('engine/');
}

const SKIP_DIRS = new Set(['node_modules', '.generated', 'dist', '.astro', 'captures', '.git']);

export interface RestrictedHit {
  file: string;
  line: number;
  project: string;
}

/** Cherche, dans le code (et les dépendances de package.json), une trace de source restreinte. */
export function scanRestricted(dir: string, root = REPO_ROOT): RestrictedHit[] {
  const hits: RestrictedHit[] = [];
  const go = (d: string) => {
    if (!existsSync(d)) return;
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      const rel = relative(root, p).split('\\').join('/');
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) go(p);
        continue;
      }
      if (!e.isFile() || RESTRICTED_SCAN_EXCLUDE.includes(rel)) continue;
      if (e.name === 'package.json') {
        const pkg = JSON.parse(readFileSync(p, 'utf8')) as Record<string, Record<string, string> | undefined>;
        for (const name of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies, ...pkg.peerDependencies, ...pkg.optionalDependencies })) {
          for (const s of RESTRICTED_SOURCES) if (s.pattern.test(name)) hits.push({ file: rel, line: 0, project: s.project });
        }
        continue;
      }
      if (!CODE_FILE.test(e.name)) continue;
      readFileSync(p, 'utf8')
        .split('\n')
        .forEach((text, i) => {
          for (const s of RESTRICTED_SOURCES) if (s.pattern.test(text)) hits.push({ file: rel, line: i + 1, project: s.project });
        });
    }
  };
  go(dir);
  return hits;
}

const ORDER: Mode[] = ['draft', 'preview', 'release'];

export function checkComponents(registry: ComponentRegistry, siteDir: string, mode: Mode, opts: { template?: boolean; root?: string } = {}): Issue[] {
  const template = opts.template ?? isTemplateSite(siteDir, opts.root);
  const out: Issue[] = [];
  const seen = new Map<string, string>();
  /** Fichiers couverts par un composant restreint dûment déclaré (et autorisé). */
  const declaredRestricted = new Set<string>();

  for (const [id, c] of Object.entries(registry.components)) {
    const p = `components.${id}`;
    const add = (rule: string, phase: 'draft' | 'preview' | 'release', message: string, action: string) => out.push(issue(p, rule, phase, message, action));
    for (const f of c.files) {
      if (!existsSync(join(siteDir, f))) add('component.file-missing', 'draft', `fichier absent : ${f}`, 'Corriger le chemin ou retirer l’entrée.');
      const other = seen.get(f);
      if (other) add('component.file-twice', 'draft', `${f} est déjà déclaré par « ${other} »`, 'Un fichier relève d’une seule provenance ; scinder le fichier si besoin.');
      seen.set(f, id);
    }
    if (c.origin === 'original') {
      if (c.source) add('component.original-with-source', 'draft', 'déclaré original mais avec une source amont', 'Choisir origin: adapted (ou copied) si du code a été repris.');
      continue;
    }
    if (!c.source) {
      add('component.source-missing', 'draft', `origine « ${c.origin} » sans source`, 'Renseigner source (projet, url, licence, fichier de licence, date).');
      continue;
    }
    const s = c.source;
    if (!existsSync(join(siteDir, s.licenseFile))) add('component.license-file-missing', 'draft', `texte de licence absent : ${s.licenseFile}`, 'Copier le fichier LICENSE du projet amont dans le site.');
    if (!s.commit && !s.version) add('component.unpinned', 'preview', 'ni commit ni version : impossible de savoir quel code a été repris', 'Renseigner source.commit (de préférence) ou source.version.');
    if (c.origin === 'adapted' && !c.changes) add('component.changes-missing', 'preview', 'adaptation non décrite', 'Décrire les changements (pile, accessibilité, style) dans changes.');

    const { cls, reason } = classify(s.license, s.url, s.project);
    if (cls === 'permissive') continue;
    if (template) {
      add('component.restricted-in-template', 'draft', `${reason} — interdit dans le template de l’usine`, 'Retirer ce code des exemples ; le réécrire depuis une source permissive ou à partir de zéro.');
      continue;
    }
    if (!c.decision) add('component.restricted-no-decision', 'preview', `${reason} — utilisation non autorisée`, 'Décision du propriétaire requise (decision : personne, date) après lecture de la licence. Un agent ne la prend pas.');
    else for (const f of c.files) declaredRestricted.add(f);
  }

  // Code d'origine restreinte présent dans le site mais non déclaré comme tel.
  for (const h of scanRestricted(siteDir, siteDir)) {
    if (template) out.push(issue(`components:${h.file}`, 'component.restricted-in-template', 'draft', `trace de ${h.project} (${h.file}${h.line ? `:${h.line}` : ''}) — interdit dans le template`, 'Retirer ce code des exemples.'));
    else if (!declaredRestricted.has(h.file)) out.push(issue(`components:${h.file}`, 'component.undeclared-restricted', 'draft', `trace de ${h.project} (${h.file}${h.line ? `:${h.line}` : ''}) sans entrée autorisée au registre`, 'Déclarer le composant dans components/registry.yaml (source, licence) et obtenir la décision du propriétaire, ou retirer le code.'));
  }
  return out.filter((i) => ORDER.indexOf(mode) >= ORDER.indexOf(i.phase as Mode));
}

/** Composants dont la licence doit accompagner la release. */
export const licensedComponents = (registry: ComponentRegistry) => Object.entries(registry.components).filter(([, c]) => c.origin !== 'original' && c.source);
