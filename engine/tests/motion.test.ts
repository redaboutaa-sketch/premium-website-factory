import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { motionAttributeProblems } from '../astro/motion.ts';
import { Brief } from '../contracts/brief.ts';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

function out(pages: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'motion-'));
  dirs.push(dir);
  for (const [f, html] of Object.entries(pages)) {
    mkdirSync(join(dir, f, '..'), { recursive: true });
    writeFileSync(join(dir, f), html);
  }
  return dir;
}

describe('couche d’animation — branchement', () => {
  it('niveau actif : chaque page doit porter le même niveau que le brief (prototypes exclus)', () => {
    const dir = out({
      'index.html': '<html lang="fr" data-motion-level="subtle"><body></body></html>',
      'contact/index.html': '<html lang="fr"><body></body></html>',
      'en/index.html': '<html lang="en" data-motion-level="expressive"><body></body></html>',
      'prototypes/a/index.html': '<html><body></body></html>',
    });
    const p = motionAttributeProblems(dir, 'subtle');
    expect(p).toHaveLength(2);
    expect(p.join('\n')).toMatch(/contact\/index\.html.*trouvé : absent/);
    expect(p.join('\n')).toMatch(/en\/index\.html.*trouvé : expressive/);
  });

  it('niveau « none » : un niveau actif codé en dur est refusé, l’absence ou « none » acceptés', () => {
    const dir = out({
      'index.html': '<html data-motion-level="none"></html>',
      'a/index.html': '<html></html>',
      'b/index.html': '<html data-motion-level="subtle"></html>',
    });
    expect(motionAttributeProblems(dir, 'none')).toEqual(['b/index.html : data-motion-level="subtle" alors que design.motion vaut « none »']);
  });

  it('le brief n’accepte que none, subtle, expressive (défaut : none)', () => {
    const design = Brief.shape.design;
    expect(design.parse({}).motion).toBe('none');
    expect(design.safeParse({ motion: 'expressive' }).success).toBe(true);
    expect(design.safeParse({ motion: 'cinematic' }).success).toBe(false);
  });
});
