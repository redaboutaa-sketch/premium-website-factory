/**
 * Budget JavaScript par page : fermeture des imports (statiques et
 * dynamiques), îlots hydratés, scripts inline, dépassement détecté.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { JS_BUDGET_BYTES, pageJsWeights } from '../astro/js-budget.ts';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
function out(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'jsbudget-'));
  temps.push(dir);
  for (const [f, t] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, f)), { recursive: true });
    writeFileSync(join(dir, f), t);
  }
  return dir;
}
/** Contenu incompressible : sa taille gzip reste proche de sa taille brute. */
const noise = (kb: number) => `/*${randomBytes(kb * 1024).toString('base64')}*/`;

describe('budget JavaScript par page', () => {
  it('suit les imports statiques et dynamiques, une seule fois par fichier', () => {
    const dir = out({
      'index.html': '<script type="module" src="/_astro/page.js"></script>',
      'a/index.html': '<p>sans script</p>',
      '_astro/page.js': 'import{a as b}from"./shared.js";import"./side.js";const c=()=>import("./lazy.js");',
      '_astro/shared.js': 'export const a=1;import("./lazy.js")',
      '_astro/side.js': 'console.log(1)',
      '_astro/lazy.js': 'export default 2',
    });
    const w = pageJsWeights(dir);
    expect(w.find((x) => x.page === 'index.html')?.files).toEqual(['_astro/lazy.js', '_astro/page.js', '_astro/shared.js', '_astro/side.js']);
    expect(w.find((x) => x.page === 'a/index.html')?.bytes).toBe(0);
  });

  it('compte les îlots hydratés (composant, moteur de rendu) et les scripts inline, pas le JSON-LD', () => {
    const dir = out({
      'index.html': `<astro-island component-url="/_astro/Toggle.js" renderer-url="/_astro/client.js"></astro-island><script>${noise(2)}</script><script type="application/ld+json">${noise(20)}</script>`,
      '_astro/Toggle.js': 'import{j}from"./react.js";',
      '_astro/client.js': 'import"./react.js";',
      '_astro/react.js': noise(1),
    });
    const [w] = pageJsWeights(dir);
    expect(w?.files).toEqual(['_astro/Toggle.js', '_astro/client.js', '_astro/react.js']);
    expect(w!.bytes).toBeGreaterThan(3 * 1024);
    expect(w!.bytes).toBeLessThan(6 * 1024);
  });

  it('signale une page au-delà du budget (exemple : un moteur de rendu de 70 Ko)', () => {
    const dir = out({ 'index.html': '<astro-island component-url="/_astro/I.js" renderer-url="/_astro/client.js"></astro-island>', '_astro/I.js': '', '_astro/client.js': noise(70) });
    expect(pageJsWeights(dir)[0]!.bytes).toBeGreaterThan(JS_BUDGET_BYTES);
  });
});
