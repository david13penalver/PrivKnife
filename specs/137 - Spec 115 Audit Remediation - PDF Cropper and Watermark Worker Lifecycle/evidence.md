# Spec 137 · Verification

Starting revision `3a0d5a3`. The cropper’s worker-constructor failure test initially returned a successful output because it ran the export on the UI thread. The regression now requires a localized recoverable error, no result, and a successful retry. A controlled worker showed that reset resolves the pending operation and rejects callbacks from the old job. Watermark tests exercise document replacement and navigation with a job still active.

The standalone views handle input, canvas rendering and downloads. Their component-scoped view models own typed forms, PDF state, actions and worker progress. A shared export job copies and transfers PDF bytes and settles on completion, worker failure or cancellation. A separate PDF.js preview adapter owns rendering and teardown. The transformation engines run in dedicated workers for export.

## Reproduction

Run from `PrivKnife/` with Chromium and Poppler installed.

```sh
npm exec -- ng test --watch=false --runner-config=audit-vitest.config.mjs \
  --include='src/app/tools/documents/pdf-cropper-booklet/*.spec.ts' \
  --include='src/app/tools/documents/pdf-watermark-numbering/*.spec.ts'
npm run qa:test
npm run build -- --stats-json
npm run qa:bundle-budget
npm run qa:secure-preview -- --port 4533
```

In another terminal run `node qa/pdf-worker-lifecycle-browser.mjs` and `PRIVKNIFE_PREVIEW_URL=http://127.0.0.1:4533 npm run qa:resource-lifecycle`.

## Browser cases

| Original audit spec and route | Workflow and input | Independent output and lifecycle checks |
|---|---|---|
| 107 · `/tools/pdf-cropper-booklet` | EN, 390 CSS px. Load the first PDF, inject worker startup and processing failure, hold a job and reset by touch. Load a two-page replacement, enter a 20 pt left margin, then export using keyboard and touch. | Chromium captured real worker progress at 10, 20, 50, 90 and 100%. Reset terminated the held worker. The only download was the replacement. Poppler verified page order, sizes of 280 × 400 pt and 300 × 380 pt, and 90° rotation on page two. |
| 104 · `/tools/pdf-watermark-numbering` | EN, 1,280 CSS px. Use the Bates preset on a two-page file, change the first number to 27, and export with the watermark text disabled to isolate the number placement. | Poppler extracted CASE-2026-000027 and CASE-2026-000028. On page two the latter begins at (286.51, 268.82) pt from the top-left of the rotated view, matching the bottom-right anchor. The regression caught the two quarter-turn mappings being interchanged. The completed worker was terminated. |

The browser run observed no page exceptions or off-origin HTTP requests. Watermark touch verification at 390 CSS px encountered the audited horizontal overflow. Spec 139 owns the responsive repair and phone retest. The lifecycle baseline passed for all 90 active routes.

The focused suite passed 46 tests, and the QA harness passed 16 checks. The production bundle gate remained below 300,000 raw JavaScript bytes. The priority export and startup browser suite also passed.
