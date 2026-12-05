/**
 * Interface « composants » : registre de provenance du code d'interface repris
 * de tiers, règles de licence, recherche de code d'origine restreinte.
 * Rien n'est exposé aux pages : c'est un contrôle de build et de release.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { ComponentRegistry } from './contract.ts';

export * from './contract.ts';
export { classify, RESTRICTED_SOURCES } from './policy.ts';
export { checkComponents, isTemplateSite, licensedComponents, scanRestricted } from './rules.ts';

export const componentRegistryPath = (siteDir: string) => join(siteDir, 'components', 'registry.yaml');

export function loadComponentRegistry(siteDir: string): ComponentRegistry {
  const file = componentRegistryPath(siteDir);
  if (!existsSync(file)) return { schemaVersion: 1, components: {} };
  const parsed = ComponentRegistry.safeParse(parse(readFileSync(file, 'utf8')));
  if (!parsed.success) throw new Error(`components/registry.yaml invalide : ${parsed.error.issues.map((i) => `${i.path.join('.')} ${i.message}`).join(' ; ')}`);
  return parsed.data;
}
