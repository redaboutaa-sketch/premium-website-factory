import { chmodSync, cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ORCHESTRATOR, ROOT, VENDOR_DIR, checkSkills, frontmatter, readLock } from '../agent/skills.ts';

const temps: string[] = [];
afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Copie du vendor et de l'orchestration dans un répertoire jetable, pour y introduire des défauts. */
function sandbox() {
  const root = mkdtempSync(join(tmpdir(), 'skills-'));
  temps.push(root);
  const vendorDir = join(root, 'engine/agent/vendor');
  cpSync(VENDOR_DIR, vendorDir, { recursive: true });
  const orchestrator = join(root, '.claude/skills/factory-design/SKILL.md');
  cpSync(ORCHESTRATOR, orchestrator);
  return { root, vendorDir, orchestrator };
}

describe('skills de design tiers', () => {
  it('les copies correspondent au verrou et l’orchestration ne référence que des fichiers présents', () => {
    expect(checkSkills()).toEqual([]);
  });

  it('chaque source est épinglée par commit, licenciée, et les refus sont motivés', () => {
    const lock = readLock();
    for (const s of lock.sources) {
      expect(s.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(s.files.LICENSE).toBeDefined();
      expect(s.excluded.length).toBeGreaterThan(0);
    }
    expect(lock.rejected.map((r) => r.id)).toEqual(['taste-skill', 'taste-skill-v1']);
    for (const r of lock.rejected) expect(r.reason.length).toBeGreaterThan(40);
  });

  it('refuse une copie modifiée, un fichier non déclaré, un exécutable, une source hors verrou', () => {
    const box = sandbox();
    const critique = join(box.vendorDir, 'impeccable/reference/critique.md');
    writeFileSync(critique, `${readFileSync(critique, 'utf8')}\nRun npx something.\n`);
    writeFileSync(join(box.vendorDir, 'impeccable/reference/extra.md'), '# ajouté\n');
    writeFileSync(join(box.vendorDir, 'impeccable/run.sh'), 'echo hi\n');
    chmodSync(join(box.vendorDir, 'impeccable/run.sh'), 0o755);
    cpSync(join(box.vendorDir, 'ibelick-skills'), join(box.vendorDir, 'inconnu'), { recursive: true });
    const problems = checkSkills(readLock(), box).join('\n');
    expect(problems).toMatch(/critique\.md : contenu différent du commit verrouillé/);
    expect(problems).toMatch(/extra\.md : fichier non déclaré/);
    expect(problems).toMatch(/run\.sh : type de fichier refusé/);
    expect(problems).toMatch(/run\.sh : fichier exécutable refusé/);
    expect(problems).toMatch(/inconnu : source présente mais absente du verrou/);
  });

  it('refuse une orchestration qui pointe vers un fichier absent ou une source refusée', () => {
    const box = sandbox();
    writeFileSync(box.orchestrator, `${readFileSync(box.orchestrator, 'utf8')}\n\`engine/agent/vendor/impeccable/reference/live.md\`\n\`engine/agent/vendor/taste-skill/SKILL.md\`\n`);
    const problems = checkSkills(readLock(), box).join('\n');
    expect(problems).toMatch(/référence introuvable engine\/agent\/vendor\/impeccable\/reference\/live\.md/);
    expect(problems).toMatch(/source refusée \(taste-skill\)/);
  });

  it('aucun skill tiers n’est chargé automatiquement et l’orchestration ne déclare pas de hook', () => {
    const own = readFileSync(ORCHESTRATOR, 'utf8');
    expect(frontmatter(own)).toMatch(/^name: factory-design$/m);
    expect(frontmatter(own)).not.toMatch(/^hooks:/m);
    expect(frontmatter('---\nname: x\nhooks:\n  Stop: []\n---\n')).toMatch(/^hooks:/m);
    // .claude/skills ne contient que les skills de l'usine
    const loaded = readFileSync(join(ROOT, 'factory.manifest.json'), 'utf8');
    expect(loaded).not.toMatch(/\.claude\/skills\/(impeccable|baseline-ui|taste)/);
  });

  it('l’orchestration rappelle la priorité des invariants et les interdits', () => {
    const text = readFileSync(ORCHESTRATOR, 'utf8');
    expect(text).toMatch(/AGENTS\.md/);
    expect(text).toMatch(/Aucun fait inventé/);
    expect(text).toMatch(/Aucune image générée/);
    expect(text).toMatch(/section « Stack »/);
    expect(text).toMatch(/décisions humaines/);
  });
});
