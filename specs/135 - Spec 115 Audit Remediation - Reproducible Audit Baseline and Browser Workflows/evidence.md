# Spec 135 · Verification

## Baseline

The clean checkout started at `954431f` and used the tracked lockfile with `npm ci`. Node was 26.12.0, npm 12.2.1, Angular 22.2.2, TypeScript 6.0.3, Vitest 4.1.11, PDF.js 6.4.299 and Chromium 155.0.8059.84. Test and build commands ran in separate phases. The unit runs used three Vitest workers. The [audit cohort snapshot](audit-routes.json) reconciles the original 72 route rows to the current canonical URLs, including the retired Web Vitals page. The current active manifest contains 90 tools. [Historical audit](../../SPEC_115_TOOL_AUDIT.md)

Run these commands from `PrivKnife/`. From the starting revision, the test command used its original non-isolated Angular defaults. The Spec 135 revision uses the checked-in runner configuration.

```sh
npm ci
npm run qa:test
npm run build
npm run qa:bundle-budget
VITEST_MAX_WORKERS=3 npm run test:ci
```

| Starting run | Exit | Observed result |
|---|---:|---|
| Lockfile installation | 0 | npm 12 reported six dependency install scripts blocked by its allowlist policy. Build and test startup succeeded with that configuration. |
| QA | 0 | 12 tests passed. |
| Production build and raw JavaScript gate | 0 | Build passed. Initial JavaScript was 285,160 bytes against the 300,000-byte limit. |
| Original covered unit suite | 1 | 2,302 passed, 7 failed across 6 of 229 files. |
| First wider coverage attempt | 1 | 2,300 passed, 9 failed across 7 of 229 files. The source-only include in the runner configuration produced a zero-coverage remap. The reported percentages from this attempt are invalid. |
| First isolated rerun | 1 | 2,308 passed. The new PDF Merger engine check exposed its own use of the browser worker URL under jsdom. |
| Final isolated run with expanded coverage | 0 | 2,309 passed across all 229 test files. The expected timeout, merger export and PDF.js resolution regressions all passed. |
| Updated QA | 0 | 16 tests passed, including all four ordered journey cases. |
| Verified production build and JavaScript budget | 0 | Initial JavaScript was 285,160 bytes. |
| Existing coverage manifest on the expanded report | 0 | All 234 required components, engines, workers and the registry appeared. |

### First-run failures and diagnosis

| Suite | Original covered run | First wider attempt | Diagnosis or disposition |
|---|---|---|---|
| Cable Comb engine and component | Two 5-second timeouts | Same | The tests perform several complete geometry builds. Keep their assertions and provide test-specific 25-second limits. |
| Calibration engine | One 5-second timeout | Same | The test generates four independent fixtures. Its limit is 20 seconds. |
| Tool Bit Holder engine and component | Two 5-second timeouts | Same | The engine builds an oversized rack and the UI exports both formats. Their test limits are 40 and 25 seconds. |
| PDF Merger component | Merge and ZIP download assertions saw no object URL | Passed | The thumbnail task could transfer and detach the upload buffer before export read it. A document now gets one thumbnail loading task with a private copy. The loading task is destroyed when the thumbnail sequence ends. |
| PDF Table Extractor worker | Passed | Fake worker could not import `/pdf.worker.min.mjs` | The browser URL is written to shared PDF.js module state by production paths. The Angular runner reused module state across suites. Isolate each test file in the CI runner and keep the merger on the PDF.js Node default under jsdom. |
| PDF Visual Compare engine | Passed | Three real-PDF comparisons returned failure | These failed in the same wider run as the PDF.js fake worker resolution error. Retain the three cases in the isolated rerun. |
| Historical redaction, repair, Word, Grid Paper, texture and audio cases | Passed | Passed | Current redaction preview already gives PDF.js a private buffer copy. The current runs exercised the historical redaction and Word component assertions, PDF Repair worker and previously time-sensitive suites. |

## Provisional per-file coverage

The [coverage snapshot](coverage-baseline.json) records the covered and total counts for statements, branches, functions and lines. It covers 541 production TypeScript paths, 425 of which have measurable counters, after excluding the test-only clipboard helper from the raw report. Files with no measurable counters are retained with zero totals. Spec 145 owns production coverage enforcement.

| Metric | Covered / total | Coverage |
|---|---:|---:|
| Statements | 44,814 / 57,536 | 77.89% |
| Branches | 15,101 / 23,704 | 63.71% |
| Functions | 4,063 / 6,774 | 59.98% |
| Lines | 40,379 / 50,378 | 80.15% |

Reproduce the measured run by passing the include to Angular so it can instrument the generated test chunks and remap them back to TypeScript. Read `coverage/PrivKnife/coverage-summary.json` and omit `src/app/core/testing/` before summing the production counts. The existing manifest gate can also check this report.

```sh
npm exec -- ng test --watch=false --coverage --runner-config=audit-vitest.config.mjs \
  --coverage-include='src/**/*.ts' --coverage-exclude='**/*.spec.ts' \
  --coverage-exclude='**/*.d.ts' --coverage-exclude='**/test-fixtures.ts' \
  --coverage-reporters=json-summary --coverage-reporters=text-summary
npm run qa:coverage
```

## Browser workflow

With Chromium installed or selected by `CHROMIUM_PATH`, build and serve the secure local production preview. In a second terminal run the journey. The `--click` and `--wait-visible` arguments are executed in the order provided. The former uses the exact accessible button name and the latter waits for a visible CSS selector. `--click-text` retains the substring form for existing one-step calls.

```sh
npm run build
npm run qa:secure-preview -- --port 48215
```

```sh
evidence_dir=$(mktemp -d)
node qa/smoke.mjs --base-url http://127.0.0.1:48215 --route grid-paper \
  --language en --width 320 --require-heading --touch \
  --click '👁️ Page Preview' --wait-visible '.paper-sheet-container' \
  --click '⬇️ Download PDF' --artifact-extension pdf \
  --fixture 'Default A4 graph paper' --artifact-dir "$evidence_dir" \
  --report "$evidence_dir/grid-paper.json"
LC_ALL=C pdfinfo "$evidence_dir"/grid-paper/*.pdf
```

## Case record format

Record the application revision, browser or command versions and exact reproduction. Keep one row per case, and use the audit cohort snapshot to resolve the original spec number. The optional `--report` JSON records browser observations and the download result, and independent inspection belongs in the case record. Use passed, failed, blocked or pending for the status. A pending or blocked row needs the specific missing evidence.

| Audit spec and canonical URL | Workflow and fixture | Locale and viewport | Input | Status | Independent artifact check | Browser or network observations |
|---|---|---|---|---|---|---|
| 07 · `/tools/grid-paper` | Default A4 dot grid. Page Preview → visible sheet → Download PDF | EN, 320 × 900 CSS px | Emulated touch | Passed | Poppler 26.10.0 read one A4 page at 595.276 × 841.89 pt. PDF 1.3, 108,151 bytes. | No page errors, failed requests or off-origin requests observed. |
| 04 · `/tools/pdf-merger-splitter` | Upload a local two-page blank PDF with 200 × 300 and 400 × 500 pt pages. Wait for both thumbnails, then use Merge & Download PDF and Split to Single Pages (.zip). | EN, 900 × 900 CSS px | File picker and pointer | Passed | Poppler reopened two correctly ordered and sized pages in the merged PDF. UnZip extracted two one-page PDFs with matching sizes. | No page errors or off-origin requests observed. |
| 29 · `/tools/web-vitals` | Initial smoke with retired route explicitly included | EN, 320 × 900 CSS px | Initial load | Passed | — | Heading and smoke checks passed. Full alias and privacy checks are in Spec 143. |
| 07 · `/tools/grid-paper` | Single-click download in the settings panel at the 900 px tablet breakpoint | EN, 900 × 900 CSS px | Pointer | Failed as expected | No download | The runner reported that Download PDF was hidden until Page Preview opened. |
| 07 · `/tools/grid-paper` | Single-click download from the visible desktop preview | EN, 1024 × 900 CSS px | Pointer | Passed | 108,151-byte PDF | The existing `--click-text 'Download PDF'` workflow passed above the 900 px breakpoint. |
| 07 · `/tools/grid-paper` | Physical-phone and assistive workflow | EN/ES, applicable phone sizes | Physical touch, software keyboard and assistive input | Pending | — | Spec 139 owns the device and assistive matrix. |

An initial browser check records route health and an explicit workflow verifies the state it exercises. The audit matrix and the remaining file-specific workflows are owned by Specs 139 and 141–144. [Remediation roadmap](../SPEC_115_REMEDIATION_ROADMAP.md)
