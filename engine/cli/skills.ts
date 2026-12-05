/**
 * factory:skills --check  — vérifie les copies de skills tiers (empreintes,
 *                           licences, aucun exécutable ni hook) et les
 *                           références de l'orchestration.
 * factory:skills --relock — recalcule les empreintes APRÈS une mise à jour
 *                           relue des copies ; le diff passe en revue.
 */
import { checkSkills, readLock, relock } from '../agent/skills.ts';

export function skillsCmd(opts: { check: boolean; relock: boolean }): number {
  if (opts.relock) {
    const lock = relock();
    for (const s of lock.sources) console.log(`  ↻ ${s.id} @ ${s.commit.slice(0, 12)} : ${Object.keys(s.files).length} fichiers`);
    console.log('  Verrou réécrit. Relire le diff des copies avant de le valider.');
  }
  const lock = readLock();
  const problems = checkSkills(lock);
  if (problems.length) {
    console.error(`✗ skills tiers :\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    return 1;
  }
  for (const s of lock.sources) console.log(`  ✓ ${s.id} @ ${s.commit.slice(0, 12)} (${s.license}) : ${Object.keys(s.files).length} fichiers conformes`);
  for (const r of lock.rejected) console.log(`  ✗ refusé (non copié) : ${r.id} @ ${r.commit.slice(0, 12)}`);
  console.log('✓ skills tiers conformes au verrou');
  return 0;
}
