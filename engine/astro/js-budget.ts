/**
 * Budget JavaScript par page, contrôlé au build (avant toute release).
 *
 * Pour chaque page HTML : scripts inline + scripts externes, modulepreload,
 * composants hydratés (`astro-island` : component-url, renderer-url,
 * before-hydration-url), et la fermeture transitive de leurs imports
 * statiques ET dynamiques (un îlot `client:visible` finit par charger son
 * code). Poids = taille gzip (niveau 6) de chaque fichier, compté une fois
 * par page : une estimation du transfert. La mesure servie par nginx reste
 * `qa:perf` (Lighthouse), avec le même budget.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { gzipSync } from 'node:zlib';
import { walkFiles } from '../release/files.ts';

/** Budget de JavaScript transféré par page (identique à `qa:perf`). */
export const JS_BUDGET_BYTES = 60 * 1024;

export interface PageWeight {
  page: string;
  bytes: number;
  files: string[];
}

const gz = (buf: Buffer | string) => gzipSync(buf, { level: 6 }).length;

/** URL de script → chemin dans la sortie, ou null (externe, data:…). */
function local(outDir: string, from: string, url: string): string | null {
  if (/^[a-z]+:|^\/\//i.test(url)) return null;
  const clean = url.split(/[?#]/)[0] ?? '';
  const rel = clean.startsWith('/') ? clean.slice(1) : posix.join(from, clean);
  return existsSync(join(outDir, rel)) ? posix.normalize(rel) : null;
}

const IMPORT = /(?:\bimport|\bexport)\s*(?:[\w*{}\s,$]+\s*from\s*)?["']([^"']+\.m?js)["']|\bimport\(\s*["']([^"']+\.m?js)["']\s*\)/g;

export function pageJsWeights(outDir: string): PageWeight[] {
  const sizes = new Map<string, number>();
  const size = (rel: string) => sizes.get(rel) ?? (sizes.set(rel, gz(readFileSync(join(outDir, rel)))), sizes.get(rel)!);
  const out: PageWeight[] = [];
  for (const page of walkFiles(outDir).filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(join(outDir, page), 'utf8');
    const base = dirname(page) === '.' ? '' : dirname(page);
    const roots = [
      ...[...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map((m) => m[1]!),
      ...[...html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*href="([^"]+)"/g)].map((m) => m[1]!),
      ...[...html.matchAll(/\b(?:component-url|renderer-url|before-hydration-url)="([^"]+)"/g)].map((m) => m[1]!),
    ];
    const seen = new Set<string>();
    const queue = roots.map((u) => local(outDir, base, u)).filter((p): p is string => p !== null);
    while (queue.length) {
      const f = queue.pop()!;
      if (seen.has(f)) continue;
      seen.add(f);
      for (const m of readFileSync(join(outDir, f), 'utf8').matchAll(IMPORT)) {
        const next = local(outDir, posix.dirname(f), m[1] ?? m[2] ?? '');
        if (next && !seen.has(next)) queue.push(next);
      }
    }
    const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)]
      .filter((m) => !/type="application\/(ld\+)?json"/.test(m[0]))
      .reduce((n, m) => n + (m[1]!.trim() ? gz(m[1]!) : 0), 0);
    const files = [...seen].sort();
    out.push({ page, bytes: inline + files.reduce((n, f) => n + size(f), 0), files });
  }
  return out;
}
