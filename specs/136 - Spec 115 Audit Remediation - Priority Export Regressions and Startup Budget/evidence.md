# Spec 136 · Verification

Starting revision `e201398`. The [previous verification](../../SPEC_115_RECOMMENDED_SKILLS.md#verification-of-the-priority-fixes) covers the initial fixes and records the manual accessibility follow-ups. This run uses synthetic PDF and OCR fixtures and the Liberation Sans font bundled with PDF.js.

## Reproduction

Run from `PrivKnife/` with Chromium, Poppler (`pdfinfo`, `pdftotext`, `pdftoppm`), qpdf, ImageMagick, the reference `woff2_decompress` tool and Fontconfig (`fc-query`) installed.

```sh
npm run build -- --stats-json
npm run qa:bundle-budget
npm run qa:secure-preview -- --port 4533
```

In a second terminal run `node qa/audit-115-browser.mjs`. The script prints the temporary directory containing its fixtures and downloads. Run `npm run qa:test` for the QA harness suite.

## Browser evidence

| Original audit spec and route | Scenario | Evidence |
|---|---|---|
| 05 · `/tools/pdf-redaction` | EN, 390 CSS px. Touch redaction near the edge of a rotated 200 × 240 pt page, then force a renderer error in the same session. | Poppler reopened a 240 × 200 pt raster export and recovered no source text. ImageMagick checked ink in the preserved word and black pixels in the covered area. qpdf and the reopened object structure verified no source text, annotations, fonts, forms or attachments. Chromium reported one download event across both attempts and showed the actionable failure message. |
| 47 · `/tools/local-ocr-text-extractor` | EN keyboard at 320 CSS px and ES touch at 390 CSS px. Blank, generated unique-text and damaged images, oversized-file validation, reset, explicit sample and a scanned PDF. | The worker produced intermediate progress in the accessible progress bar. Unique preview and downloaded TXT matched the fixture, and blank and damaged images produced localized alerts without a downloadable result. The sample case loads an image through the sample control. |
| 56 · `/tools/font-subsetter-converter` | EN, 390 CSS px. Reject an unreadable font, enable layout and kerning, then export Liberation Sans with basic Latin output. | Reference WOFF2 decoder reopened the browser export. Fontconfig reported Liberation Sans, TrueType and exactly U+0020–007E. SFNT table checks confirmed `kern`, `GSUB`, `GPOS` and `GDEF`. |
| Startup and locale | Trace static imports from the production application entrypoint and open OCR directly. Switch EN → ES → EN using the site language control. | All six startup JavaScript files passed the dependency graph check. Direct navigation loaded the English OCR detail chunk. Spanish loaded on demand and a response fixture with one missing label exercised the scoped English fallback. |

The production run checked for off-origin requests and same-origin non-GET or body-bearing page requests. Tool code and assets were loaded from the secure local preview. Physical-device software keyboard and screen-reader workflows are tracked in Spec 139.

Initial JavaScript measured **285,160 raw bytes** against the strict 300,000-byte limit. Angular reported **320.11 kB** including styles against the 340 kB warning threshold. The static startup graph contained no tool implementation, split English detail dictionaries, or audited heavyweight dependencies. The 16 QA checks and 115 focused unit tests passed.
