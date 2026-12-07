#!/usr/bin/env node
// Auditoría de accesibilidad con axe-core sobre el sitio construido.
//
// Uso:
//   npm run preview          # en otra terminal, sirve dist/ en :4321
//   npm run a11y             # por defecto http://localhost:4321
//   node scripts/a11y.mjs --url http://localhost:4321
//
// Requiere un navegador Chromium. Por defecto usa Helium; se puede cambiar con
// CHROME_PATH.
//
// Las navegaciones se completan todas antes de inyectar axe. Navegar después
// de una corrida de axe aborta la siguiente carga en Helium/puppeteer-core.

import { createRequire } from 'node:module';
import puppeteer from 'puppeteer-core';

const require = createRequire(import.meta.url);
const axePath = require.resolve('axe-core/axe.min.js');

const args = process.argv.slice(2);
const urlFlag = args.indexOf('--url');
const baseUrl =
  urlFlag !== -1 && args[urlFlag + 1] ? args[urlFlag + 1] : 'http://localhost:4321';

const executablePath = process.env.CHROME_PATH || '/opt/helium/helium';

// La cuarta ruta no existe: comprueba que la página 404 también sea accesible.
const routes = ['/', '/proyectos/', '/sobre/', '/ruta-inexistente-404/'];

const axeTags = [
  'wcag2a',
  'wcag2aa',
  'wcag21a',
  'wcag21aa',
  'wcag22aa',
  'best-practice',
];

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

let totalViolations = 0;
let pagesAudited = 0;
const loaded = [];

try {
  // Fase 1: cargar todas las páginas.
  for (const route of routes) {
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });
    try {
      const response = await page.goto(new URL(route, baseUrl).href, {
        waitUntil: 'load',
        timeout: 30_000,
      });
      loaded.push({ route, page, status: response ? response.status() : 'sin respuesta' });
    } catch (error) {
      totalViolations += 1;
      console.log(`FALLA   ${route}  no se pudo cargar: ${error.message}`);
      await page.close();
    }
  }

  // Fase 2: auditar cada página ya cargada.
  for (const { route, page, status } of loaded) {
    if (route.includes('404') && status !== 404) {
      totalViolations += 1;
      console.log(`FALLA   ${route}  se esperaba HTTP 404 y respondió ${status}`);
      continue;
    }

    await page.addScriptTag({ path: axePath });
    const result = await page.evaluate(async (tags) => {
      // @ts-expect-error axe se inyecta en tiempo de ejecución
      return await window.axe.run(document, {
        runOnly: { type: 'tag', values: tags },
        resultTypes: ['violations', 'passes'],
      });
    }, axeTags);

    pagesAudited += 1;

    if (result.violations.length === 0) {
      console.log(`OK      ${route}  (${result.passes.length} reglas, HTTP ${status})`);
      continue;
    }

    totalViolations += result.violations.length;
    console.log(`FALLA   ${route}  ${result.violations.length} violación(es)`);
    for (const v of result.violations) {
      console.log(`        · [${v.impact}] ${v.id}: ${v.help}`);
      console.log(`          ${v.nodes.length} nodo(s) — ${v.helpUrl}`);
    }
  }

  // Fase 3: ancho móvil, para desbordes y objetivos táctiles.
  const mobile = await browser.newPage();
  await mobile.setViewport({ width: 390, height: 844, isMobile: true });
  await mobile.goto(new URL('/', baseUrl).href, { waitUntil: 'load' });
  await mobile.addScriptTag({ path: axePath });
  const mobileResult = await mobile.evaluate(async (tags) => {
    // @ts-expect-error axe se inyecta en tiempo de ejecución
    return await window.axe.run(document, {
      runOnly: { type: 'tag', values: tags },
      resultTypes: ['violations', 'passes'],
    });
  }, axeTags);

  if (mobileResult.violations.length === 0) {
    pagesAudited += 1;
    console.log(`OK      / (390px)  (${mobileResult.passes.length} reglas)`);
  } else {
    totalViolations += mobileResult.violations.length;
    console.log(`FALLA   / (390px)  ${mobileResult.violations.length} violación(es)`);
    for (const v of mobileResult.violations) {
      console.log(`        · [${v.impact}] ${v.id}: ${v.help}`);
    }
  }
} finally {
  await browser.close();
}

console.log(
  `\nResumen: ${pagesAudited} página(s) auditada(s), ${totalViolations} violación(es).`
);
process.exit(totalViolations > 0 ? 1 : 0);
