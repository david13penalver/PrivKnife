import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';

export function assertManifest(manifest, expectedCount = 100) {
  if (manifest.length !== expectedCount) throw new Error(`Tool manifest has ${manifest.length} entries; expected ${expectedCount}`);
  const ids = new Set();
  const routes = new Set();
  for (const entry of manifest) {
    if (!entry.id || !entry.route.startsWith('/tools/')) throw new Error(`Invalid tool entry: ${JSON.stringify(entry)}`);
    if (ids.has(entry.id) || routes.has(entry.route)) throw new Error(`Duplicate tool id or route: ${entry.id} ${entry.route}`);
    ids.add(entry.id); routes.add(entry.route);
  }
}

export function assertBrowserHealthy(result) {
  const failures = [];
  if (result.httpStatus >= 400) failures.push(`HTTP ${result.httpStatus}`);
  if (result.pageErrors?.length) failures.push(...result.pageErrors.map((x) => `page error: ${x}`));
  if (result.failedRequests?.length) failures.push(...result.failedRequests.map((x) => `request failed: ${x.url} (${x.error})`));
  if (result.horizontalOverflow) failures.push('document has horizontal overflow');
  if (result.adSlots > 0) failures.push(`found ${result.adSlots} advertising slot element(s)`);
  if (result.advertisingCopy) failures.push('found advertising placeholder copy');
  if (result.missingHeading) failures.push('tool page has no H1');
  if (result.missingCanvas) failures.push('expected a rendered Canvas/WebGL surface');
  if (result.untranslatedKey) failures.push(`raw translation key rendered: ${result.untranslatedKey}`);
  if (failures.length) throw new Error(failures.join('\n'));
}

export function validateArtifact(file, extension) {
  const bytes = fs.readFileSync(file);
  const ext = extension.toLowerCase().replace(/^\./, '');
  if (!bytes.length) throw new Error('Export is empty');
  if (ext === 'pdf' && bytes.subarray(0, 5).toString() !== '%PDF-') throw new Error('Invalid PDF signature');
  if (ext === 'png' && !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error('Invalid PNG signature');
  if (['zip', '3mf'].includes(ext) && !(bytes[0] === 0x50 && bytes[1] === 0x4b)) throw new Error('Invalid ZIP/3MF signature');
  if (ext === 'stl') {
    if (bytes.length < 134) throw new Error('Binary STL is shorter than its header and one triangle');
    const triangles = bytes.readUInt32LE(80);
    if (triangles < 1 || bytes.length !== 84 + triangles * 50) throw new Error('Binary STL triangle count does not match file length');
    for (let offset = 84; offset < bytes.length; offset += 50) {
      for (let i = 0; i < 12; i++) if (!Number.isFinite(bytes.readFloatLE(offset + i * 4))) throw new Error(`Non-finite STL vertex at byte ${offset + i * 4}`);
    }
  }
  return { extension: ext, bytes: bytes.length };
}

async function clickButton(page, name, timeout, byText, touch) {
  const deadline = Date.now() + timeout;
  const selector = byText ? 'button' : `aria/${name}[role="button"]`;
  while (true) {
    const buttons = await page.$$(selector);
    try {
      for (const button of buttons) {
        const available = await button.evaluate((element, text) =>
          element.isConnected &&
          element.getClientRects().length > 0 &&
          element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) &&
          !element.matches(':disabled') &&
          !element.closest('[aria-disabled="true"], [inert]') &&
          (text === null || element.innerText.includes(text)), byText ? name : null);
        if (available) {
          if (touch) await button.tap();
          else await button.click();
          return;
        }
      }
    } finally {
      await Promise.all(buttons.map((button) => button.dispose()));
    }
    if (Date.now() >= deadline) {
      throw new Error(`Visible enabled button not found: ${name}`);
    }
    await delay(50);
  }
}

async function runSteps(page, steps, timeout, touch) {
  for (const [index, step] of steps.entries()) {
    const label = step.waitFor ?? step.click ?? step.clickText;
    try {
      if (step.waitFor !== undefined) {
        const handle = await page.waitForSelector(step.waitFor, { visible: true, timeout });
        await handle.dispose();
      } else {
        await clickButton(page, label, timeout, step.clickText !== undefined, touch);
      }
    } catch (error) {
      throw new Error(`Journey step ${index + 1} (${label}): ${error.message}`, { cause: error });
    }
  }
}

export async function runJourney(page, steps, {
  timeout = 15000,
  touch = false,
  downloadDir,
  artifactExtension,
  downloadTimeout = 30000,
} = {}) {
  if (!downloadDir) {
    await runSteps(page, steps, timeout, touch);
    return;
  }
  fs.mkdirSync(downloadDir, { recursive: true });
  const previous = new Set(fs.readdirSync(downloadDir));
  const cdp = await page.createCDPSession();
  try {
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloadDir });
    await runSteps(page, steps, timeout, touch);
    const deadline = Date.now() + downloadTimeout;
    while (true) {
      const files = fs.readdirSync(downloadDir, { withFileTypes: true }).filter(
        (entry) => entry.isFile() && !entry.name.endsWith('.crdownload') && !previous.has(entry.name),
      );
      if (files.length) {
        const file = path.join(downloadDir, files[0].name);
        const extension = path.extname(file).slice(1).toLowerCase();
        const expected = artifactExtension?.replace(/^\./, '').toLowerCase();
        if (expected && extension !== expected) {
          throw new Error(`Expected a .${expected} download, received ${files[0].name}`);
        }
        return { file, ...validateArtifact(file, expected ?? extension) };
      }
      if (Date.now() >= deadline) {
        throw new Error(`Export did not produce a completed download within ${downloadTimeout} ms`);
      }
      await delay(100);
    }
  } finally {
    await cdp.detach();
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  const manifestPath = path.join(import.meta.dirname, 'tool-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assertManifest(manifest);
  const args = process.argv.slice(2);
  const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
  const baseUrl = option('--base-url', 'http://localhost:4200');
  const language = option('--language', 'en');
  const width = Number(option('--width', '390'));
  const route = option('--route');
  const routeList = option('--route-list');
  const routeListFile = option('--route-list-file');
  const clickText = option('--click-text');
  const steps = [];
  for (const [index, arg] of args.entries()) {
    if (arg !== '--click' && arg !== '--wait-visible') continue;
    const value = args[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`${arg} requires a value`);
    steps.push(arg === '--click' ? { click: value } : { waitFor: value });
  }
  if (clickText !== undefined) {
    if (steps.length) throw new Error('Use --click-text or an ordered journey');
    steps.push({ clickText });
  }
  const touch = args.includes('--touch');
  const artifactDir = option('--artifact-dir');
  const reportFile = option('--report');
  const fixture = option('--fixture');
  const allowKnownTranslationKeys = args.includes('--allow-known-translation-keys');
  const artifactExtension = option('--artifact-extension');
  const expectDownload = clickText !== undefined || artifactExtension !== undefined;
  if (expectDownload && !steps.length) throw new Error('An expected download requires a journey');
  const requireCanvas = args.includes('--require-canvas');
  const requireHeading = args.includes('--require-heading');
  const allowedRequestHosts = args.flatMap((arg, index) => arg === '--allow-request-host' && args[index + 1] ? [args[index + 1]] : []);
  const requested = routeListFile ? fs.readFileSync(path.resolve(routeListFile), 'utf8').split(/\r?\n/).map((x) => x.trim()).filter(Boolean) : routeList ? routeList.split(',').map((x) => x.trim()).filter(Boolean) : route ? [route] : null;
  const retired = { id: 'web-vitals', route: '/tools/web-vitals' };
  const catalog = args.includes('--include-retired') ? [...manifest, retired] : manifest;
  const targets = requested ? requested.map((id) => catalog.find((x) => x.route === id || x.id === id)) : catalog;
  if (targets.includes(undefined) || new Set(targets).size !== targets.length) {
    throw new Error(`A requested route is missing or duplicated in the smoke inventory: ${requested.join(', ')}`);
  }
  const evidence = [];
  const baseOrigin = new URL(baseUrl).origin;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'privknife-qa-'));
  try {
    const page = await browser.newPage();
    await page.setViewport({ width, height: 900, isMobile: width <= 430, hasTouch: touch || width <= 430 });
    await page.evaluateOnNewDocument((lang) => { try { localStorage.setItem('privknife_lang', lang); } catch {} }, language);
    const pageErrors = []; const failedRequests = [];
    const externalOrigins = new Set();
    page.on('request', (request) => {
      const { protocol, origin } = new URL(request.url());
      if ((protocol === 'http:' || protocol === 'https:') && origin !== baseOrigin) {
        externalOrigins.add(origin);
      }
    });
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('requestfailed', (request) => {
      const host = new URL(request.url()).hostname;
      if (allowedRequestHosts.includes(host)) console.warn(`EXPECTED EXTERNAL REQUEST FAILURE: ${host}`);
      else failedRequests.push({ url: request.url(), error: request.failure()?.errorText || 'unknown' });
    });
    page.on('response', (response) => { if (response.status() >= 400) {
      const host = new URL(response.url()).hostname;
      if (!allowedRequestHosts.includes(host)) failedRequests.push({ url: response.url(), error: `HTTP ${response.status()}` });
      else console.warn(`EXPECTED EXTERNAL RESPONSE ${host}: HTTP ${response.status()}`);
    } });
    let passed = 0;
    for (const target of targets) {
      pageErrors.length = 0; failedRequests.length = 0;
      externalOrigins.clear();
      const record = {
        route: target.route, locale: language, viewport: { width, height: 900 },
        input: steps.length ? (touch ? 'emulated touch' : 'pointer') : null,
        fixture: fixture ?? null, steps, status: 'pending',
      };
      evidence.push(record);
      try {
        const response = await page.goto(new URL(target.route, baseUrl).href, { waitUntil: 'domcontentloaded', timeout: 30000 });
        await page.waitForSelector('app-root', { timeout: 15000 });
        await page.waitForNetworkIdle({ idleTime: 500, timeout: 15000 }).catch(() => {});
        const dom = await page.evaluate(() => ({
          lang: document.documentElement.lang,
          horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1,
          adSlots: document.querySelectorAll('.ad-slot,ins.adsbygoogle,[data-ad-slot]').length,
          advertisingCopy: /responsive ad placement|sponsor advertisement|sponsor\s*\(|\bad slot\b/i.test(document.body.innerText),
          missingHeading: !document.querySelector('h1')?.textContent?.trim(),
          canvasCount: document.querySelectorAll('canvas').length,
          untranslatedKeys: [...document.querySelectorAll('button,[role="button"]')].map((x) => x.textContent.trim()).filter((x) => /^tools\.[\w.]+$/.test(x)),
        }));
        if (requireCanvas && dom.canvasCount === 0) dom.missingCanvas = true;
        if (!requireHeading) dom.missingHeading = false;
        if (dom.lang !== language) pageErrors.push(`document language is ${dom.lang}, expected ${language}`);
        if (dom.untranslatedKeys.length) {
          if (allowKnownTranslationKeys) console.warn(`KNOWN LOCALIZATION DEFECT ${target.id}: ${dom.untranslatedKeys.join(', ')}`);
          else pageErrors.push(`raw translation keys rendered: ${dom.untranslatedKeys.join(', ')}`);
        }
        const result = {
          httpStatus: response?.status() || 0, horizontalOverflow: dom.horizontalOverflow,
          adSlots: dom.adSlots, advertisingCopy: dom.advertisingCopy, missingHeading: dom.missingHeading,
          missingCanvas: dom.missingCanvas, pageErrors, failedRequests,
        };
        if (steps.length) {
          const artifact = await runJourney(page, steps, {
            touch, artifactExtension, downloadDir: expectDownload ? path.join(temp, target.id) : undefined,
          });
          if (artifact) {
            const { file, ...details } = artifact;
            result.artifact = details;
            if (artifactDir) {
              const outputDir = path.resolve(artifactDir, target.id);
              fs.mkdirSync(outputDir, { recursive: true });
              details.file = path.join(outputDir, path.basename(file));
              fs.copyFileSync(file, details.file);
            }
            record.artifact = details;
          }
        }
        assertBrowserHealthy(result); passed++;
        record.status = 'passed';
        console.log(`PASS ${target.id} ${language} ${width}px${result.artifact ? ` export=${result.artifact.extension} ${result.artifact.bytes}B` : ''}`);
      } catch (error) {
        record.status = 'failed';
        record.error = error.message;
        throw error;
      } finally {
        record.pageErrors = [...pageErrors];
        record.failedRequests = [...failedRequests];
        record.externalOrigins = [...externalOrigins].sort();
      }
    }
    console.log(`Passed ${passed}/${targets.length} tool route(s).`);
  } finally {
    await browser.close();
    fs.rmSync(temp, { recursive: true, force: true });
    if (reportFile) fs.writeFileSync(reportFile, JSON.stringify({ cases: evidence }, null, 2) + '\n');
  }
}
