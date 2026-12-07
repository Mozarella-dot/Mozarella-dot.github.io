#!/usr/bin/env node
// Medición de Core Web Vitals en laboratorio.
//
// Lighthouse no arranca con Helium (falla incluso con `about:blank`), así que
// se miden las mismas métricas con la API de rendimiento del navegador que ya
// está instalado: FCP, LCP, CLS y TBT, con red lenta y CPU limitada para que
// los números no sean artificialmente buenos por servir en localhost.
//
// Uso:
//   npm run preview
//   npm run vitals
//   node scripts/vitals.mjs --url http://localhost:4321

import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const urlFlag = args.indexOf('--url');
const baseUrl =
  urlFlag !== -1 && args[urlFlag + 1] ? args[urlFlag + 1] : 'http://localhost:4321';

const executablePath = process.env.CHROME_PATH || '/opt/helium/helium';
const routes = ['/', '/sobre/'];

// Umbrales de referencia: Core Web Vitals en el percentil 75.
const LIMITS = { lcp: 2500, cls: 0.1, tbt: 200 };

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const results = [];

try {
  for (const route of routes) {
    const page = await browser.newPage();
    await page.setViewport({ width: 412, height: 915, deviceScaleFactor: 2 });

    // Slow 4G aproximado + CPU 4x: el escenario móvil de referencia.
    await page.emulateNetworkConditions({
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await page.emulateCPUThrottling(4);

    await page.evaluateOnNewDocument(() => {
      const store = {
        lcp: 0,
        cls: 0,
        tbt: 0,
        fcp: 0,
        longtasks: 0,
      };
      // @ts-expect-error almacén de métricas
      window.__vitals = store;

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          store.lcp = entry.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (!entry.hadRecentInput) store.cls += entry.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          store.tbt += Math.max(0, entry.duration - 50);
          store.longtasks += 1;
        }
      }).observe({ type: 'longtask', buffered: true });

      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          if (entry.name === 'first-contentful-paint') store.fcp = entry.startTime;
        }
      }).observe({ type: 'paint', buffered: true });
    });

    await page.goto(new URL(route, baseUrl).href, {
      waitUntil: 'load',
      timeout: 30_000,
    });

    // Margen para que se estabilicen LCP, CLS y las tareas largas.
    await new Promise((resolve) => setTimeout(resolve, 3000));

    const metrics = await page.evaluate(() => {
      // @ts-expect-error almacén de métricas
      return { ...window.__vitals };
    });
    results.push({ route, ...metrics });
    const tbt = metrics.longtasks > 0 ? `${Math.round(metrics.tbt)}ms` : 'n/a (sin tareas largas)';
    console.log(
      `${route}  FCP ${Math.round(metrics.fcp)}ms  LCP ${Math.round(metrics.lcp)}ms  ` +
        `CLS ${metrics.cls.toFixed(3)}  TBT ${tbt}`
    );
    await page.close();
  }
} finally {
  await browser.close();
}

let failed = 0;
for (const r of results) {
  // Un 0 significa que el observer no llegó a medir, no una métrica perfecta.
  if (r.lcp === 0 || r.fcp === 0) {
    failed += 1;
    console.log(
      `FALLA   ${r.route}  métricas no observadas (FCP ${Math.round(r.fcp)}ms, LCP ${Math.round(r.lcp)}ms)`
    );
    continue;
  }

  const problems = [];
  if (r.lcp > LIMITS.lcp) problems.push(`LCP ${Math.round(r.lcp)}ms > ${LIMITS.lcp}ms`);
  if (r.cls > LIMITS.cls) problems.push(`CLS ${r.cls.toFixed(3)} > ${LIMITS.cls}`);
  if (r.longtasks > 0 && r.tbt > LIMITS.tbt) {
    problems.push(`TBT ${Math.round(r.tbt)}ms > ${LIMITS.tbt}ms`);
  }

  if (problems.length > 0) {
    failed += 1;
    console.log(`FALLA   ${r.route}  ${problems.join(' · ')}`);
  } else {
    console.log(`OK      ${r.route}  dentro de umbrales`);
  }
}

process.exit(failed > 0 ? 1 : 0);
