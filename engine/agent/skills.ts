/**
 * Skills de design TIERS intégrés à l'usine (consignes pour agents, aucun code
 * livré aux sites). Chaque fichier est copié tel quel depuis un commit précis
 * et verrouillé par empreinte dans `engine/agent/vendor/lock.json` ; le skill
 * d'orchestration de l'usine (`.claude/skills/factory-design/SKILL.md`) est la
 * seule porte d'entrée et fixe les règles de priorité (AGENTS.md d'abord).
 *
 * Les copies vivent hors de `.claude/skills/` : un agent ne les charge pas
 * automatiquement, il les lit quand l'orchestration le demande.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { walkFiles } from '../release/files.ts';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const VENDOR_DIR = join(ROOT, 'engine', 'agent', 'vendor');
export const LOCK_FILE = join(VENDOR_DIR, 'lock.json');
export const ORCHESTRATOR = join(ROOT, '.claude', 'skills', 'factory-design', 'SKILL.md');

export interface VendoredSource {
  id: string;
  repo: string;
  commit: string;
  license: string;
  /** Chemin, dans le dépôt amont, du répertoire copié. */
  upstreamPath: string;
  /** Ce qui n'a PAS été repris, et pourquoi. */
  excluded: string[];
  /** Chemin relatif au répertoire de la source → sha256. */
  files: Record<string, string>;
}

export interface Lock {
  reviewedOn: string;
  sources: VendoredSource[];
  rejected: { id: string; repo: string; commit: string; reason: string }[];
}

/** En-tête YAML d'un SKILL.md (vide s'il n'y en a pas). */
export const frontmatter = (text: string) => (text.startsWith('---\n') ? text.slice(4, Math.max(4, text.indexOf('\n---', 4))) : '');

const sha256 = (path: string) => createHash('sha256').update(readFileSync(path)).digest('hex');

/** Extensions admises dans une copie : du texte, jamais d'exécutable. */
const ALLOWED = /(^|\/)(LICENSE|NOTICE\.md|[^/]+\.md)$/;

export function readLock(): Lock {
  return JSON.parse(readFileSync(LOCK_FILE, 'utf8')) as Lock;
}

/** Contrôle d'intégrité des copies et de l'orchestration. Renvoie la liste des problèmes. */
export function checkSkills(lock: Lock = readLock(), at: { vendorDir?: string; orchestrator?: string; root?: string } = {}): string[] {
  const VENDOR_DIR_ = at.vendorDir ?? VENDOR_DIR;
  const ORCHESTRATOR_ = at.orchestrator ?? ORCHESTRATOR;
  const ROOT_ = at.root ?? ROOT;
  const problems: string[] = [];
  const declaredDirs = new Set<string>();
  for (const s of lock.sources) {
    const dir = join(VENDOR_DIR_, s.id);
    declaredDirs.add(s.id);
    if (!/^[0-9a-f]{40}$/.test(s.commit)) problems.push(`${s.id} : commit non épinglé (${s.commit})`);
    if (!existsSync(dir)) {
      problems.push(`${s.id} : répertoire absent`);
      continue;
    }
    if (!s.files.LICENSE) problems.push(`${s.id} : licence non copiée`);
    const present = walkFiles(dir);
    for (const f of present) {
      if (!(f in s.files)) problems.push(`${s.id}/${f} : fichier non déclaré dans le verrou`);
      if (!ALLOWED.test(f)) problems.push(`${s.id}/${f} : type de fichier refusé (texte uniquement)`);
      if (statSync(join(dir, f)).mode & 0o111) problems.push(`${s.id}/${f} : fichier exécutable refusé`);
    }
    for (const [f, expected] of Object.entries(s.files)) {
      const path = join(dir, f);
      if (!existsSync(path)) problems.push(`${s.id}/${f} : déclaré mais absent`);
      else if (sha256(path) !== expected) problems.push(`${s.id}/${f} : contenu différent du commit verrouillé`);
      else if (/^hooks:/m.test(frontmatter(readFileSync(path, 'utf8')))) problems.push(`${s.id}/${f} : déclare des hooks`);
    }
  }
  for (const d of walkFiles(VENDOR_DIR_).map((f) => f.split('/')[0] ?? '').filter((d) => d !== 'lock.json')) {
    if (!declaredDirs.has(d)) problems.push(`${d} : source présente mais absente du verrou`);
  }
  if (!existsSync(ORCHESTRATOR_)) problems.push('orchestration absente (.claude/skills/factory-design/SKILL.md)');
  else {
    const text = readFileSync(ORCHESTRATOR_, 'utf8');
    for (const [, ref = ''] of text.matchAll(/`(engine\/agent\/vendor\/[^`\s]+)`/g)) {
      if (!existsSync(join(ROOT_, ref))) problems.push(`orchestration : référence introuvable ${ref}`);
    }
    for (const r of lock.rejected) {
      if (text.includes(`engine/agent/vendor/${r.id}`)) problems.push(`orchestration : référence à une source refusée (${r.id})`);
    }
  }
  return problems;
}

/** Recalcule les empreintes après une mise à jour RELUE des copies (le diff passe en revue). */
export function relock(): Lock {
  const lock = readLock();
  for (const s of lock.sources) {
    const dir = join(VENDOR_DIR, s.id);
    s.files = Object.fromEntries(walkFiles(dir).sort().map((f) => [f, sha256(join(dir, f))]));
  }
  writeFileSync(LOCK_FILE, `${JSON.stringify(lock, null, 2)}\n`);
  return lock;
}

export const vendorPath = (p: string) => relative(ROOT, p);
