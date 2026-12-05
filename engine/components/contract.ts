/**
 * Registre de provenance des composants du site (`<site>/components/registry.yaml`).
 *
 * Un composant d'interface repris ou adapté d'une bibliothèque tierce
 * (shadcn/ui, Magic UI…) est du CODE de tiers : sa source, sa licence, le
 * commit repris et les adaptations sont consignés ici, sur le modèle du
 * registre d'actifs. Un composant écrit pour le site n'a pas besoin d'y
 * figurer ; le déclarer `original` documente simplement ce fait.
 *
 * L'autorisation d'utiliser un composant sous licence restreinte (`decision`)
 * est une décision HUMAINE : un agent ne la remplit jamais.
 */
import { z } from 'zod';

const text = (max: number) => z.string().trim().min(1).max(max);
/** Chemin relatif au répertoire du site, sans remontée. */
const SitePath = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,200}$/, 'chemin relatif au site attendu')
  .refine((p) => !p.split('/').includes('..'), 'chemin remontant interdit');

export const ORIGINS = ['original', 'adapted', 'copied'] as const;

export const ComponentSource = z.strictObject({
  /** Nom du projet amont, tel qu'il se présente (ex. « shadcn/ui »). */
  project: text(120),
  url: z.url({ protocol: /^https$/ }),
  /** Commit amont repris (40 caractères hexadécimaux), exigé en mode release. */
  commit: z.string().regex(/^[0-9a-f]{40}$/, 'commit complet attendu (40 caractères hexadécimaux)').nullable().default(null),
  /** Version publiée, à défaut de commit (ex. composant copié depuis un site). */
  version: text(60).nullable().default(null),
  /** Chemin du fichier repris, dans le projet amont. */
  path: text(300).nullable().default(null),
  /** Identifiant SPDX, ou `LicenseRef-…` pour une licence non standard. */
  license: text(120),
  /** Texte de la licence, copié dans le site (relatif au site). Repris dans la release. */
  licenseFile: SitePath,
  retrieved: z.iso.date(),
});

export const ComponentRecord = z.strictObject({
  /** Fichiers du site qui contiennent ce code (relatifs au site). */
  files: z.array(SitePath).min(1),
  origin: z.enum(ORIGINS),
  source: ComponentSource.nullable().default(null),
  /** Ce qui a été changé par rapport à la source (pile, accessibilité, style…). */
  changes: text(600).nullable().default(null),
  /** Décision HUMAINE pour une licence restreinte ou non reconnue. */
  decision: z.strictObject({ by: text(120), on: z.iso.date(), note: text(400).optional() }).nullable().default(null),
});
export type ComponentRecord = z.infer<typeof ComponentRecord>;

export const ComponentRegistry = z.strictObject({
  $schema: z.string().optional(),
  schemaVersion: z.literal(1),
  components: z.record(z.string().regex(/^[a-z0-9][a-z0-9-]{1,60}$/), ComponentRecord).default({}),
});
export type ComponentRegistry = z.infer<typeof ComponentRegistry>;
