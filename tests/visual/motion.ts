/**
 * Contrôle de la couche d'animation (`@engine/motion`) sur le build courant,
 * SOUS LA CSP RÉELLE (pas de bypassCSP), à 390 et 1440 px :
 *  1. normal : aucune violation CSP ; le moment fort est visible et immobile
 *     après son entrée ; seuls des éléments entièrement sous la ligne de
 *     flottaison sont masqués au chargement ; après défilement complet, tout
 *     est visible, sans style résiduel ni animation en cours ; CLS ≤ 0,01 ;
 *     navigation vers une autre page sans erreur ;
 *  2. mouvement réduit : rien n'est jamais masqué ni animé ;
 *  3. sans JavaScript : tout le contenu est visible.
 *
 *   node tests/visual/motion.ts --pages /,/prestations/diagnostic-achats/ [--out <dir>]
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from '@playwright/test';
import { launchChromium } from '../support/browser.ts';

const { values } = parseArgs({ options: { pages: { type: 'string', default: '/' }, out: { type: 'string', default: '.generated/motion' } } });
const out = resolve(values.out!);
mkdirSync(out, { recursive: true });
const PORT = 4334;
const server = spawn(process.execPath, ['node_modules/astro/bin/astro.mjs', 'preview', '--port', String(PORT), '--host', '127.0.0.1', '--ignore-lock'], { env: { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise<void>((ok) => server.stdout?.on('data', (d: Buffer) => d.toString().includes(String(PORT)) && ok()));

const problems: string[] = [];
const results: Record<string, unknown>[] = [];

/** Sondes installées avant tout script de la page (CSP, décalages de mise en page). */
const PROBES = `
  window.__csp = [];
  document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' ' + (e.blockedURI || 'inline')));
  window.__cls = 0;
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
`;

/** État de tous les éléments animables (y compris les enfants d'une cascade). */
const snapshot = (page: Page) =>
  page.evaluate(() => {
    const els = [...document.querySelectorAll<HTMLElement>('[data-motion]')].flatMap((el) => (el.dataset.motion === 'stagger' ? [el, ...[...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement)] : [el]));
    return {
      level: document.documentElement.dataset.motionLevel ?? null,
      count: els.length,
      foldHidden: els.filter((e) => e.style.opacity === '0').map((e) => ({ top: e.getBoundingClientRect().top, fold: innerHeight })),
      invisible: els.filter((e) => Number(getComputedStyle(e).opacity) < 1).map((e) => `${e.tagName.toLowerCase()}${e.dataset.motion ? `[${e.dataset.motion}]` : ''}`),
      residue: els.filter((e) => e.style.opacity || e.style.transform).length,
      running: document.getAnimations().filter((a) => a.playState === 'running').length,
      csp: (window as unknown as { __csp: string[] }).__csp ?? [],
      cls: (window as unknown as { __cls: number }).__cls ?? 0,
    };
  });

async function scrollThrough(page: Page) {
  await page.evaluate(async () => {
    const step = Math.round(innerHeight * 0.6);
    while (scrollY + innerHeight < document.documentElement.scrollHeight - 2) {
      scrollBy(0, step);
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await page.waitForTimeout(1500);
}

const browser = await launchChromium();
try {
  for (const width of [390, 1440]) {
    for (const path of values.pages!.split(',')) {
      const url = `http://127.0.0.1:${PORT}${path}`;
      const tag = `${path} @${width}`;
      const name = `${path.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home'}-${width}`;

      // 1 — normal
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'no-preference' });
      await ctx.addInitScript(PROBES);
      const page = await ctx.newPage();
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(url, { waitUntil: 'load' });
      await page.waitForTimeout(1200);
      const atLoad = await snapshot(page);
      await page.screenshot({ path: join(out, `${name}-load.png`) });
      await scrollThrough(page);
      const end = await snapshot(page);
      const wrongHidden = atLoad.foldHidden.filter((h) => h.top < h.fold);
      if (atLoad.level === null || atLoad.level === 'none') problems.push(`${tag} : data-motion-level absent ou « none » — rien à contrôler`);
      if (wrongHidden.length) problems.push(`${tag} : ${wrongHidden.length} élément(s) masqué(s) alors que visibles au chargement`);
      if (end.invisible.length) problems.push(`${tag} : invisibles après défilement — ${end.invisible.join(', ')}`);
      if (end.residue) problems.push(`${tag} : ${end.residue} style(s) d'animation résiduel(s)`);
      if (end.running) problems.push(`${tag} : ${end.running} animation(s) encore en cours`);
      if (end.csp.length) problems.push(`${tag} : violations CSP — ${end.csp.join(' ; ')}`);
      // Seuil 0,01 : la démo A présente un décalage de 0,002 sur l'accueil AVANT
      // toute animation (chargement de police, mesuré avec et sans cette couche).
      // L'animation ne doit rien y ajouter de significatif.
      if (end.cls > 0.01) problems.push(`${tag} : décalage de mise en page CLS ${end.cls.toFixed(4)}`);
      if (errors.length) problems.push(`${tag} : erreurs JavaScript — ${errors.join(' ; ')}`);
      // Navigation vers une autre page (transition entre pages) : aucune erreur ni violation.
      const link = page.locator('a[href^="/"]:not([href*="#"])').first();
      if (await link.count()) {
        await Promise.all([page.waitForLoadState('load'), link.click()]);
        await page.waitForTimeout(600);
        const after = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp ?? []);
        if (after.length) problems.push(`${tag} → navigation : violations CSP — ${after.join(' ; ')}`);
      }
      await ctx.close();

      // 2 — mouvement réduit
      const rctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await rctx.addInitScript(PROBES);
      const rpage = await rctx.newPage();
      await rpage.goto(url, { waitUntil: 'domcontentloaded' });
      await rpage.waitForTimeout(150);
      const reduced = await snapshot(rpage);
      if (reduced.foldHidden.length || reduced.invisible.length) problems.push(`${tag} mouvement réduit : contenu masqué — ${reduced.invisible.join(', ') || `${reduced.foldHidden.length} élément(s)`}`);
      if (reduced.running) problems.push(`${tag} mouvement réduit : ${reduced.running} animation(s) en cours`);
      await rctx.close();

      // 3 — sans JavaScript
      const nctx = await browser.newContext({ viewport: { width, height: 900 }, javaScriptEnabled: false, reducedMotion: 'no-preference' });
      const npage = await nctx.newPage();
      await npage.goto(url, { waitUntil: 'load' });
      await npage.waitForTimeout(1200);
      const nojs = await npage.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-motion], [data-motion="stagger"] > *')].filter((e) => Number(getComputedStyle(e).opacity) < 1).length);
      if (nojs) problems.push(`${tag} sans JavaScript : ${nojs} élément(s) invisible(s)`);
      await nctx.close();

      const ok = !problems.some((p) => p.startsWith(tag));
      results.push({ page: path, width, level: atLoad.level, animatable: atLoad.count, hiddenBelowFold: atLoad.foldHidden.length, cls: end.cls, csp: end.csp.length, ok });
      console.log(`  ${ok ? '✓' : '✗'} ${tag} : niveau ${atLoad.level}, ${atLoad.count} élément(s) animable(s), ${atLoad.foldHidden.length} masqué(s) sous la ligne de flottaison puis révélé(s), CLS ${end.cls.toFixed(4)}, mouvement réduit et sans JS : contenu visible`);
    }
  }
} finally {
  await browser.close();
  server.kill();
}
writeFileSync(join(out, 'motion.json'), `${JSON.stringify({ results, problems }, null, 2)}\n`);
if (problems.length) {
  console.error(problems.map((p) => `  ✗ ${p}`).join('\n'));
  process.exit(1);
}
console.log('✓ couche d’animation conforme');
