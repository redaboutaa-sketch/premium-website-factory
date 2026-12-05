/**
 * Contrôle après build de la couche d'animation : quand design.motion ≠ none,
 * chaque page du site (hors prototypes) doit porter
 * <html data-motion-level="<niveau>">, sinon la couche est chargée mais inerte
 * — ou, pire, réglée sur un autre niveau que celui décidé dans le brief.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ResolvedConfig } from '../config/resolve.ts';
import { walkFiles } from '../release/files.ts';

export function motionAttributeProblems(outDir: string, level: ResolvedConfig['motion']): string[] {
  const problems: string[] = [];
  for (const f of walkFiles(outDir).filter((p) => p.endsWith('.html') && !p.startsWith('prototypes/'))) {
    const tag = /<html\b[^>]*>/i.exec(readFileSync(join(outDir, f), 'utf8'))?.[0] ?? '';
    const found = /\sdata-motion-level="([^"]*)"/.exec(tag)?.[1];
    if (level === 'none') {
      if (found && found !== 'none') problems.push(`${f} : data-motion-level="${found}" alors que design.motion vaut « none »`);
    } else if (found !== level) {
      problems.push(`${f} : <html> doit porter data-motion-level="${level}" (trouvé : ${found ?? 'absent'})`);
    }
  }
  return problems;
}
