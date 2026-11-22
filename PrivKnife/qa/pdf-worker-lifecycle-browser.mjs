import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { degrees, PDFDocument, StandardFonts } from 'pdf-lib';
import puppeteer from 'puppeteer-core';
import { runJourney } from './smoke.mjs';

const origin = new URL(process.env.PRIVKNIFE_QA_URL ?? 'http://127.0.0.1:4533').origin;
const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'privknife-pdf-workers-'));
console.log('Artifacts', directory);

async function fixture(name, labels) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const [index, label] of labels.entries()) {
    const page = pdf.addPage([300, 400]);
    page.setRotation(degrees(index === 0 ? 0 : 90));
    page.drawText(label, { font, x: 120, y: 175, size: 17 });
  }
  const file = path.join(directory, name);
  await fs.writeFile(file, await pdf.save());
  return file;
}

const old = await fixture('cancelled.pdf', ['CANCELLED']);
const current = await fixture('current.pdf', ['FIRST PAGE', 'SECOND PAGE']);
const browser = await puppeteer.launch({
  executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const errors = [];

async function open(route, width = 390) {
  const context = await browser.createBrowserContext();
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.setViewport({ width, height: 850, isMobile: width <= 430, hasTouch: width <= 430 });
  await page.evaluateOnNewDocument(() => {
    try { localStorage.setItem('privknife_lang', 'en'); } catch {}
    const NativeWorker = Worker;
    const audit = { mode: 'allow', running: 0, requests: 0, progress: [] };
    window.auditPdfWorker = audit;
    window.Worker = class extends NativeWorker {
      constructor(url, options) {
        const tracked = /^\/worker-.*\.js$/.test(new URL(url, location.href).pathname);
        if (tracked && audit.mode === 'startup') throw new Error('Seeded worker startup error');
        super(url, options);
        this.tracked = tracked;
        if (tracked) {
          audit.running++;
          this.addEventListener('message', ({ data }) => {
            if (data.type === 'progress') audit.progress.push(data.percent);
          });
        }
      }
      postMessage(message, transfer) {
        if (this.tracked) {
          audit.requests++;
          if (audit.mode === 'hold') return;
          if (audit.mode === 'error') {
            queueMicrotask(() => this.dispatchEvent(new ErrorEvent('error', { message: 'Seeded worker error' })));
            return;
          }
        }
        return super.postMessage(message, transfer);
      }
      terminate() {
        if (this.tracked) {
          audit.running--;
          this.tracked = false;
        }
        super.terminate();
      }
    };
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith('http') && (url.origin !== origin || request.method() !== 'GET')) {
      errors.push(request.method() + ' ' + url.origin);
    }
  });
  await page.goto(new URL('/tools/' + route, origin).href);
  await page.waitForSelector('h1', { visible: true });
  return { page, context };
}

async function picker(page, file) {
  const input = await page.waitForSelector('app-dropzone input[type=file]');
  await input.uploadFile(file);
  await input.dispose();
}

async function click(page, name, touch = true) {
  await runJourney(page, [{ click: name }], { timeout: 8000, touch });
}

async function activate(page, name, role = 'button') {
  const button = await page.waitForSelector(`aria/${name}[role="${role}"]`, { visible: true });
  await button.focus();
  await page.keyboard.press('Enter');
}

async function enter(page, selector, value) {
  const field = await page.waitForSelector(selector, { visible: true });
  await field.focus();
  await page.keyboard.down('Control');
  await page.keyboard.press('a');
  await page.keyboard.up('Control');
  await page.keyboard.type(value);
  await page.keyboard.press('Tab');
}

function readPdf(command, args) {
  return execFileSync(command, args, { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
}

try {
  const crop = await open('pdf-cropper-booklet');
  await picker(crop.page, old);
  await crop.page.waitForSelector('.c-pdf-cropper__marquee');
  for (const mode of ['startup', 'error']) {
    await crop.page.evaluate((value) => { window.auditPdfWorker.mode = value; }, mode);
    await click(crop.page, 'Process PDF Locally');
    const error = await crop.page.waitForSelector('[role=alert]', { visible: true });
    assert.match(await error.evaluate((node) => node.textContent), /Try processing again/);
    assert.equal(await crop.page.$('aria/Download Processed PDF[role="button"]'), null);
    assert.equal(await crop.page.evaluate(() => window.auditPdfWorker.running), 0);
  }
  await crop.page.evaluate(() => { window.auditPdfWorker.mode = 'hold'; });
  await click(crop.page, 'Process PDF Locally');
  await crop.page.waitForSelector('[role=progressbar]');
  await click(crop.page, 'Reset');
  assert.equal(await crop.page.evaluate(() => window.auditPdfWorker.running), 0);

  await picker(crop.page, current);
  await crop.page.waitForSelector('.c-pdf-cropper__marquee');
  await enter(crop.page, '#crop-left', '20');
  await crop.page.evaluate(() => { window.auditPdfWorker.mode = 'allow'; });
  await activate(crop.page, 'Process PDF Locally');
  const cropped = await runJourney(crop.page, [{ click: 'Download Processed PDF' }], {
    timeout: 10000, touch: true, downloadDir: path.join(directory, 'crop'), artifactExtension: 'pdf',
  }).catch(async (error) => {
    console.error('Cropper status', await crop.page.$eval('main', (node) => node.innerText.slice(-2000)),
      await crop.page.evaluate(() => window.auditPdfWorker));
    throw error;
  });
  assert.equal(path.basename(cropped.file), 'current-cropped.pdf');
  const boxes = readPdf('pdfinfo', ['-box', '-f', '1', '-l', '2', cropped.file]);
  assert.match(boxes, /Pages:\s+2/);
  assert.match(boxes, /Page\s+1 size:\s+280 x 400 pts/);
  assert.match(boxes, /Page\s+2 size:\s+300 x 380 pts/);
  assert.match(boxes, /Page\s+2 rot:\s+90/);
  const text = readPdf('pdftotext', ['-raw', cropped.file, '-']);
  assert.match(text, /FIRST PAGE[\s\S]*SECOND PAGE/);
  const cropRuntime = await crop.page.evaluate(() => window.auditPdfWorker);
  assert.equal(cropRuntime.running, 0);
  assert.ok(cropRuntime.progress.some((value) => value > 5 && value < 100));
  console.log('PASS cropper recovery, reset, progress, download, page order and dimensions', cropRuntime.progress);
  await crop.context.close();

  const watermark = await open('pdf-watermark-numbering', 1280);
  await picker(watermark.page, current);
  await watermark.page.click('aria/Enable Watermark[role="checkbox"]');
  await activate(watermark.page, 'Page & Bates Numbers', 'tab');
  await click(watermark.page, 'Legal Bates Stamping', false);
  await enter(watermark.page, '#num-start', '27');
  const stamped = await runJourney(watermark.page, [
    { click: 'Stamp & Generate PDF' },
    { click: 'Download Stamped PDF' },
  ], { timeout: 10000, downloadDir: path.join(directory, 'watermark'), artifactExtension: 'pdf' });
  const stampedPages = readPdf('pdftotext', ['-raw', stamped.file, '-']).split('\f');
  assert.match(stampedPages[0], /CASE-2026-000027/);
  assert.match(stampedPages[1], /CASE-2026-000028/);
  assert.match(readPdf('pdfinfo', ['-f', '2', '-l', '2', stamped.file]), /Page\s+2 rot:\s+90/);
  const rotated = readPdf('pdftotext', ['-f', '2', '-l', '2', '-bbox-layout', stamped.file, '-']);
  const word = rotated.match(/<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">CASE-2026-000028<\/word>/);
  assert.ok(word, 'The rotated page contains the complete Bates label');
  const [, xMin, yMin] = word.map(Number);
  assert.ok(xMin > 220 && yMin > 230, 'Rotated Bates label is in the visual bottom-right region');
  const watermarkRuntime = await watermark.page.evaluate(() => window.auditPdfWorker);
  assert.equal(watermarkRuntime.running, 0);
  assert.ok(watermarkRuntime.progress.some((value) => value > 5 && value < 100));
  console.log('PASS rotated Bates export after changing the starting number', { xMin, yMin });
  await watermark.context.close();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
