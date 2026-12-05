/**
 * Provenance des composants d'interface : licences, template, décision
 * humaine, code restreint non déclaré. Ce fichier nomme les sources
 * restreintes : il est exclu de la recherche (policy.ts).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkComponents, isTemplateSite, REPO_ROOT, scanRestricted } from '../components/rules.ts';
import { classify } from '../components/policy.ts';
import { ComponentRegistry } from '../components/contract.ts';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function site(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'components-'));
  temps.push(dir);
  for (const [f, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), text);
  }
  return dir;
}

const registry = (components: Record<string, unknown>) => ComponentRegistry.parse({ schemaVersion: 1, components });
const rules = (issues: { rule: string }[]) => issues.map((i) => i.rule).sort();

const shadcn = {
  files: ['src/components/Accordion.astro'],
  origin: 'adapted',
  source: { project: 'shadcn/ui', url: 'https://github.com/shadcn-ui/ui', commit: 'a'.repeat(40), path: 'apps/v4/registry/new-york-v4/ui/accordion.tsx', license: 'MIT', licenseFile: 'components/licenses/shadcn-ui.LICENSE', retrieved: '2026-12-05' },
  changes: 'Réécrit en Astro + <details>, sans React ni Tailwind.',
};
const reactBits = {
  files: ['src/components/Shiny.astro'],
  origin: 'adapted',
  source: { project: 'React Bits', url: 'https://github.com/DavidHDev/react-bits', commit: 'b'.repeat(40), license: 'MIT', licenseFile: 'components/licenses/react-bits.LICENSE', retrieved: '2026-12-05' },
  changes: 'Réécrit en CSS.',
};

describe('provenance des composants', () => {
  it('aucune trace de source restreinte dans le moteur ni dans le template', () => {
    const hits = ['engine', 'examples', '.claude'].flatMap((d) => scanRestricted(join(REPO_ROOT, d)));
    expect(hits).toEqual([]);
    expect(scanRestricted(REPO_ROOT).filter((h) => h.file === 'package.json')).toEqual([]);
  });

  it('classe les licences, et une source restreinte le reste malgré une licence déclarée permissive', () => {
    expect(classify('MIT', 'https://github.com/shadcn-ui/ui').cls).toBe('permissive');
    expect(classify('Apache-2.0 OR MIT', 'https://example.org').cls).toBe('permissive');
    expect(classify('MIT', 'https://github.com/DavidHDev/react-bits').cls).toBe('restricted');
    expect(classify('MIT', 'https://ui.aceternity.com/components/x').cls).toBe('restricted');
    expect(classify('MIT AND Commons-Clause', 'https://example.org').cls).toBe('restricted');
    expect(classify('LicenseRef-Proprietary', 'https://example.org').cls).toBe('restricted');
    expect(classify('GPL-3.0-only', 'https://example.org').cls).toBe('unknown');
  });

  it('accepte un composant adapté sous licence permissive, complet', () => {
    const dir = site({ 'src/components/Accordion.astro': '<details></details>', 'components/licenses/shadcn-ui.LICENSE': 'MIT' });
    expect(checkComponents(registry({ accordion: shadcn }), dir, 'release', { template: true })).toEqual([]);
  });

  it('refuse fichier absent, licence absente, source manquante, double déclaration, adaptation non décrite, version non épinglée', () => {
    const dir = site({ 'src/components/Accordion.astro': '' });
    const r = registry({
      accordion: { ...shadcn, changes: null, source: { ...shadcn.source, commit: null } },
      doublon: { files: ['src/components/Accordion.astro', 'src/components/Absent.astro'], origin: 'copied', source: null },
      faux: { files: ['src/components/Accordion.astro'], origin: 'original', source: shadcn.source },
    });
    expect(rules(checkComponents(r, dir, 'draft', { template: false }))).toEqual(
      ['component.file-missing', 'component.file-twice', 'component.file-twice', 'component.license-file-missing', 'component.original-with-source', 'component.source-missing'].sort(),
    );
    expect(rules(checkComponents(r, dir, 'preview', { template: false }))).toEqual(expect.arrayContaining(['component.changes-missing', 'component.unpinned']));
  });

  it('interdit une source restreinte dans le template, même déclarée et autorisée', () => {
    const dir = site({ 'src/components/Shiny.astro': '<span/>', 'components/licenses/react-bits.LICENSE': 'MIT + Commons Clause' });
    const r = registry({ shiny: { ...reactBits, decision: { by: 'Propriétaire', on: '2026-12-05' } } });
    expect(rules(checkComponents(r, dir, 'draft', { template: true }))).toEqual(['component.restricted-in-template']);
  });

  it('site client : source restreinte bloquée sans décision humaine, admise avec', () => {
    const dir = site({ 'src/components/Shiny.astro': '<span/>', 'components/licenses/react-bits.LICENSE': 'MIT + Commons Clause' });
    expect(rules(checkComponents(registry({ shiny: reactBits }), dir, 'preview', { template: false }))).toEqual(['component.restricted-no-decision']);
    expect(checkComponents(registry({ shiny: { ...reactBits, decision: { by: 'Propriétaire', on: '2026-12-05' } } }), dir, 'release', { template: false })).toEqual([]);
  });

  it('détecte du code restreint non déclaré (code, import, dépendance) et le refuse', () => {
    const dir = site({
      'src/components/Spotlight.tsx': "// adapté de https://ui.aceternity.com/components/spotlight\nexport const Spotlight = () => null;",
      'src/pages/index.astro': "---\nimport Text from '../vendor/reactbits/ShinyText.jsx';\n---",
      'package.json': JSON.stringify({ dependencies: { 'react-bits-pro': '1.0.0' } }),
    });
    const issues = checkComponents(registry({}), dir, 'draft', { template: false });
    expect(rules(issues)).toEqual(['component.undeclared-restricted', 'component.undeclared-restricted', 'component.undeclared-restricted']);
    expect(issues.map((i) => i.path).sort()).toEqual(['components:package.json', 'components:src/components/Spotlight.tsx', 'components:src/pages/index.astro']);
  });

  it('reconnaît les sites du template', () => {
    expect(isTemplateSite(join(REPO_ROOT, 'examples/fixture-a-services'))).toBe(true);
    expect(isTemplateSite(join(REPO_ROOT, 'site'))).toBe(false);
  });

  it('le schéma refuse chemins remontants, commit tronqué et URL non https', () => {
    const ok = (patch: object) => ComponentRegistry.safeParse({ schemaVersion: 1, components: { x1: { ...shadcn, ...patch } } }).success;
    expect(ok({ files: ['../engine/x.ts'] })).toBe(false);
    expect(ok({ source: { ...shadcn.source, commit: 'abc123' } })).toBe(false);
    expect(ok({ source: { ...shadcn.source, url: 'http://github.com/shadcn-ui/ui' } })).toBe(false);
    expect(ok({})).toBe(true);
  });
});
