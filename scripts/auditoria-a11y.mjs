// Auditoría de accesibilidad (WCAG 2.2 A y AA) con axe-core, en modo claro y oscuro.
// Uso: npm run build && npm run preview & node scripts/auditoria-a11y.mjs
// BASE cambia el servidor (por defecto http://localhost:4321).
import { chromium } from 'playwright';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axe = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
const BASE = process.env.BASE || 'http://localhost:4321';
const PAGINAS = ['/acerca/', '/privacidad/', '/terminos/', '/accesibilidad/', '/', '/#comuna-6', '/comunas/17/', '/comunas/17/?barrio=1710', '/comunas/1/', '/barrios/1710/', '/barrios/0101/', '/barrios/0711/'];
const TEMAS = ['light', 'dark'];

const browser = await chromium.launch();
let total = 0;
for (const tema of TEMAS) {
  const ctx = await browser.newContext({ colorScheme: tema, viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  for (const ruta of PAGINAS) {
    const r = await page.goto(BASE + ruta, { waitUntil: 'load' });
    if (r && r.status() >= 400) { console.log(`✗ ${ruta}: HTTP ${r?.status()}`); total++; continue; }
    await page.waitForTimeout(400);
    await page.addScriptTag({ content: axe });
    const res = await page.evaluate(() => window.axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      exclude: [['.maplibregl-canvas-container']]
    }));
    const v = res.violations;
    total += v.length;
    console.log(`${v.length ? '✗' : '✓'} [${tema}] ${ruta}${v.length ? '' : ' sin problemas'}`);
    for (const x of v) {
      console.log(`   - ${x.id} (${x.impact}): ${x.help} · ${x.nodes.length} elementos`);
      for (const n of x.nodes.slice(0, 3)) console.log(`       ${n.target.join(' ')}  ${n.failureSummary?.split('\n')[1]?.trim() ?? ''}`);
    }
  }
  await ctx.close();
}
await browser.close();
console.log(total ? `\n${total} problemas de accesibilidad.` : '\nSin problemas de accesibilidad.');
process.exit(total ? 1 : 0);
