/**
 * factory:components check [--mode m] — provenance et licences du code
 * d'interface repris de tiers (`<site>/components/registry.yaml`), et
 * recherche de code d'origine restreinte dans le site.
 */
import { relative } from 'node:path';
import { MODES, type Mode } from '../contracts/brief.ts';
import { formatIssues } from '../contracts/issues.ts';
import { siteDir } from '../config/load.ts';
import { checkComponents, classify, componentRegistryPath, isTemplateSite, loadComponentRegistry } from '../components/index.ts';

export function componentsCmd(sub: string | undefined, opts: { mode?: string }): number {
  if (sub !== 'check') {
    console.error('Usage : npm run factory:components -- check [--mode draft|preview|release]');
    return 2;
  }
  const mode = (opts.mode ?? 'preview') as Mode;
  if (!MODES.includes(mode)) return console.error('--mode draft|preview|release'), 2;
  const dir = siteDir();
  const registry = loadComponentRegistry(dir);
  const where = relative(process.cwd(), componentRegistryPath(dir));
  console.log(`  registre : ${where}${Object.keys(registry.components).length ? '' : ' (absent ou vide)'} · ${isTemplateSite(dir) ? 'site du template : licences restreintes interdites' : 'site client'}`);
  for (const [id, c] of Object.entries(registry.components)) {
    const lic = c.source ? `${c.source.project}, ${c.source.license} (${classify(c.source.license, c.source.url, c.source.project).cls})` : 'écrit pour le site';
    console.log(`  · ${id.padEnd(24)} ${c.origin.padEnd(8)} ${lic}`);
  }
  const issues = checkComponents(registry, dir, mode);
  if (issues.length) {
    console.error(`✗ provenance des composants (mode ${mode}) :${formatIssues(issues)}`);
    return 1;
  }
  console.log(`✓ provenance des composants conforme (mode ${mode})`);
  return 0;
}
