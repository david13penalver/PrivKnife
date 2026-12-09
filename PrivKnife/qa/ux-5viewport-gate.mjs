import fs from 'node:fs';
import path from 'node:path';
import puppeteer from 'puppeteer-core';

const args = process.argv.slice(2);
const baseUrlIdx = args.indexOf('--base-url');
const baseUrl = baseUrlIdx >= 0 && args[baseUrlIdx + 1] ? args[baseUrlIdx + 1] : 'http://127.0.0.1:4201';
const baseOrigin = new URL(baseUrl).origin;

const manifestPath = path.resolve('qa/tool-manifest.json');
const rawManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const tools = Array.isArray(rawManifest) ? rawManifest : rawManifest.tools;
const routes = ['/', '/showcase', '/privacy', '/terms', '/tools/pagespeed-checker', ...tools.map((t) => t.route)];

const viewports = [
  { name: 'mobile', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: 'tablet-v', width: 768, height: 1024, isMobile: false, hasTouch: true },
  { name: 'tablet-h', width: 1024, height: 768, isMobile: false, hasTouch: false },
  { name: 'desktop', width: 1440, height: 900, isMobile: false, hasTouch: false },
  { name: 'ultrawide', width: 2560, height: 1080, isMobile: false, hasTouch: false },
];

function relativeLuminance(rgb) {
  const m = rgb.match(/\d+/g);
  if (!m || m.length < 3) return 0;
  const [r, g, b] = m.slice(0, 3).map((v) => {
    const s = Number(v) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const failures = [];

try {
  // 1. 95-route sweep across all 5 viewports in EN (with full semantics on mobile & ultrawide checks)
  for (const vp of viewports) {
    const page = await browser.newPage();
    await page.setViewport({
      width: vp.width,
      height: vp.height,
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
    });
    await page.evaluateOnNewDocument(() => {
      try {
        localStorage.setItem('privknife_lang', 'en');
        localStorage.setItem('privknife_theme', 'light');
      } catch {}
    });

    const pageErrors = [];
    const externalRequests = [];
    let httpFailures = [];

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if ((url.startsWith('http://') || url.startsWith('https://')) && new URL(url).origin !== baseOrigin) {
        externalRequests.push(url);
      }
    });
    page.on('response', (res) => {
      if (res.status() >= 400) {
        httpFailures.push(`${res.status()} ${res.url()}`);
      }
    });

    for (const route of routes) {
      pageErrors.length = 0;
      externalRequests.length = 0;
      httpFailures.length = 0;

      const resp = await page.goto(baseUrl + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForSelector('h1, h2', { timeout: 10000 });
      await new Promise((r) => setTimeout(r, 80));

      const metrics = await page.evaluate(() => {
        const overflow = Math.round(document.documentElement.scrollWidth - document.documentElement.clientWidth);
        const text = document.body.innerText || '';
        const rawKeys = text.match(/\b(common|tools|home|nav|footer)\.[a-zA-Z0-9_.]+\b/g) || [];
        const h1Count = document.querySelectorAll('h1').length;
        const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).map((h) => Number(h.tagName[1]));
        const skips = [];
        for (let i = 1; i < headings.length; i++) {
          if (headings[i] - headings[i - 1] > 1) skips.push(`${headings[i - 1]}->${headings[i]}`);
        }
        const unlabeledCount = Array.from(document.querySelectorAll('input, select, textarea')).filter((el) => {
          if (el.type === 'hidden') return false;
          const id = el.getAttribute('id')?.trim();
          const hasFor = id ? document.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
          return !el.getAttribute('aria-label')?.trim()
            && !el.getAttribute('aria-labelledby')?.trim()
            && !el.getAttribute('title')?.trim()
            && !hasFor
            && !el.closest('label');
        }).length;
        return { overflow, rawKeys, h1Count, skips, unlabeledCount };
      });

      if (!resp || resp.status() >= 400) failures.push(`[${vp.name}] ${route}: HTTP ${resp?.status()}`);
      if (httpFailures.length) failures.push(`[${vp.name}] ${route}: http failures ${httpFailures.join(', ')}`);
      if (pageErrors.length) failures.push(`[${vp.name}] ${route}: page errors ${pageErrors.join(', ')}`);
      if (externalRequests.length) failures.push(`[${vp.name}] ${route}: external requests ${externalRequests.join(', ')}`);
      if (metrics.overflow > 0) failures.push(`[${vp.name}] ${route}: overflow ${metrics.overflow}px`);
      if (metrics.rawKeys.length) failures.push(`[${vp.name}] ${route}: raw i18n keys ${metrics.rawKeys.join(', ')}`);
      if (metrics.h1Count !== 1) failures.push(`[${vp.name}] ${route}: h1Count=${metrics.h1Count}`);
      if (metrics.skips.length) failures.push(`[${vp.name}] ${route}: skipped headings ${metrics.skips.join(', ')}`);
      if (metrics.unlabeledCount > 0) failures.push(`[${vp.name}] ${route}: unlabeledCount=${metrics.unlabeledCount}`);
    }
    await page.close();
  }

  // 2. Spanish sweep across all 95 routes at 390x844 and 768x1024
  for (const vp of viewports.slice(0, 2)) {
    const page = await browser.newPage();
    await page.setViewport({ width: vp.width, height: vp.height, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
    await page.evaluateOnNewDocument(() => {
      try {
        localStorage.setItem('privknife_lang', 'es');
      } catch {}
    });
    for (const route of routes) {
      await page.goto(baseUrl + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await page.waitForSelector('h1, h2', { timeout: 10000 });
      await new Promise((r) => setTimeout(r, 70));
      const metrics = await page.evaluate(() => ({
        overflow: Math.round(document.documentElement.scrollWidth - document.documentElement.clientWidth),
        rawKeys: (document.body.innerText || '').match(/\b(common|tools|home|nav|footer)\.[a-zA-Z0-9_.]+\b/g) || [],
      }));
      if (metrics.overflow > 0) failures.push(`[es-${vp.name}] ${route}: overflow ${metrics.overflow}px`);
      if (metrics.rawKeys.length) failures.push(`[es-${vp.name}] ${route}: raw keys ${metrics.rawKeys.join(', ')}`);
    }
    await page.close();
  }

  // 3. Ultrawide layout geometry (2560x1080 & 3440x1440) + prose cap + 3D preview scaling
  const uwPage = await browser.newPage();
  for (const w of [2560, 3440]) {
    await uwPage.setViewport({ width: w, height: w === 2560 ? 1080 : 1440 });
    await uwPage.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: 15000 });
    await uwPage.waitForSelector('.l-columns--home-cards', { timeout: 10000 });
    const uw = await uwPage.evaluate(() => {
      const body = document.querySelector('.l-page__body');
      const grid = document.querySelector('.l-columns--home-cards');
      const cols = grid ? getComputedStyle(grid).gridTemplateColumns.split(/\s+/).filter(Boolean).length : 0;
      return { bodyW: body ? Math.round(body.getBoundingClientRect().width) : 0, cols };
    });
    if (uw.bodyW < 1600) failures.push(`[ultrawide-${w}] .l-page__body width ${uw.bodyW}px < 1600px`);
    if (uw.cols !== 4) failures.push(`[ultrawide-${w}] home grid columns ${uw.cols} !== 4`);
  }

  for (const proseRoute of ['/privacy', '/terms']) {
    await uwPage.setViewport({ width: 2560, height: 1080 });
    await uwPage.goto(baseUrl + proseRoute, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await uwPage.waitForSelector('h1', { timeout: 10000 });
    const proseW = await uwPage.evaluate(() => {
      const el = document.querySelector('.l-page__body > .l-columns');
      return el ? Math.round(el.getBoundingClientRect().width) : 0;
    });
    if (proseW > 840) failures.push(`[ultrawide-prose] ${proseRoute} width ${proseW}px exceeds readable cap`);
  }

  for (const studioRoute of ['/tools/gridfinity-bin-generator', '/tools/3d-qr-stand']) {
    await uwPage.setViewport({ width: 2560, height: 1080 });
    await uwPage.goto(baseUrl + studioRoute, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await uwPage.waitForSelector('canvas', { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 150));
    const canvasW = await uwPage.evaluate(() => {
      const c = document.querySelector('canvas');
      return c ? Math.round(c.getBoundingClientRect().width) : 0;
    });
    if (canvasW < 700) failures.push(`[ultrawide-studio] ${studioRoute} canvas width ${canvasW}px < 700px`);
  }

  // 4. Desktop -> Mobile dynamic resize checks on parametric 3D tools
  const resizeRoutes = [
    '/tools/drawer-divider-grid-maker',
    '/tools/knob-dial-handwheel-maker',
    '/tools/cable-comb-clip-maker',
    '/tools/battery-sdcard-case-maker',
  ];
  for (const route of resizeRoutes) {
    await uwPage.setViewport({ width: 1440, height: 900 });
    await uwPage.goto(baseUrl + route, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await uwPage.waitForSelector('canvas', { timeout: 10000 });
    await new Promise((r) => setTimeout(r, 120));
    await uwPage.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
    await new Promise((r) => setTimeout(r, 180));
    const overflow = await uwPage.evaluate(() => Math.round(document.documentElement.scrollWidth - document.documentElement.clientWidth));
    if (overflow > 0) failures.push(`[resize-1440->390] ${route}: overflow ${overflow}px`);
  }
  await uwPage.close();

  // 5. Dark Mode reload persistence + input contrast check
  const themePage = await browser.newPage();
  await themePage.setViewport({ width: 1440, height: 900 });
  await themePage.goto(baseUrl + '/', { waitUntil: 'domcontentloaded', timeout: 15000 });
  const themeSel = '.c-header__actions app-button button';
  await themePage.waitForSelector(themeSel, { timeout: 10000 });
  const isAlreadyDark = await themePage.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark');
  if (!isAlreadyDark) {
    await themePage.click(themeSel);
    await new Promise((r) => setTimeout(r, 80));
  }
  await themePage.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
  await themePage.waitForSelector('input.c-input', { timeout: 10000 });
  const darkCheck = await themePage.evaluate(() => {
    const themeAttr = document.documentElement.getAttribute('data-theme');
    const stored = localStorage.getItem('privknife_theme');
    const input = document.querySelector('input.c-input');
    const cs = input ? getComputedStyle(input) : null;
    const badge = document.querySelector('.c-badge--privacy');
    const bcs = badge ? getComputedStyle(badge) : null;
    return {
      themeAttr,
      stored,
      inputColor: cs?.color || '',
      inputBg: cs?.backgroundColor || '',
      badgeColor: bcs?.color || '',
      badgeBg: bcs?.backgroundColor || '',
    };
  });
  if (darkCheck.stored !== 'dark' || darkCheck.themeAttr !== 'dark') {
    failures.push(`[dark-persistence] expected stored=dark & data-theme=dark, got ${JSON.stringify(darkCheck)}`);
  }
  if (contrastRatio(darkCheck.inputColor, darkCheck.inputBg) < 4.5) {
    failures.push(`[dark-contrast] input contrast < 4.5:1 (${darkCheck.inputColor} on ${darkCheck.inputBg})`);
  }
  await themePage.goto(baseUrl + '/tools/email-signature-generator', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await themePage.waitForSelector('input.c-input--text', { timeout: 10000 });
  const sigDarkInput = await themePage.evaluate(() => {
    const input = document.querySelector('input.c-input--text');
    const cs = input ? getComputedStyle(input) : null;
    return { color: cs?.color || '', bg: cs?.backgroundColor || '' };
  });
  if (contrastRatio(sigDarkInput.color, sigDarkInput.bg) < 4.5) {
    failures.push(`[dark-contrast] email-signature .c-input--text contrast < 4.5:1 (${sigDarkInput.color} on ${sigDarkInput.bg})`);
  }
  await themePage.close();

  const summary = {
    routesPerViewport: routes.length,
    viewportsChecked: viewports.map((v) => `${v.width}x${v.height}`),
    spanishViewportsChecked: ['390x844', '768x1024'],
    ultrawideChecked: ['2560x1080', '3440x1440'],
    failureCount: failures.length,
    failures,
  };
  console.log(JSON.stringify(summary, null, 2));
  if (failures.length > 0) process.exit(1);
} finally {
  await browser.close();
}
