# Spec 152 · Tasks

[Acceptance criteria](spec.md) · [Implementation plan](plan.md)

## AC1 · Single, properly-sized `<h1>` across all 95 routes
- [ ] Add `<h1>` to `/ui-kit` (`src/app/pages/showcase/showcase.ts`).
- [ ] Fix duplicate `<h1>` in `/tools/markdown-cheatsheet` live preview.
- [ ] Fix visual `<h1> < <h2>` inversion on `cappuccino-stencil-maker`, `keycap-switch-tester-maker`, `json-sql-formatter`, and any other tool headers reusing `.c-header__title`.

## AC2 · Sequential heading hierarchy (63 routes)
- [ ] Eliminate `<h1> → <h3>` skipped heading levels across `/`, `/privacy`, `/terms`, `/ui-kit`, and all 60 affected tools (via shared `<app-card>` heading level and tool template updates).

## AC3 · Programmatic form labels (156 controls across 31 routes)
- [ ] Add accessible label to Home (`/`) search input.
- [ ] Label all unlabeled controls on `css-mesh-gradient-maker` (`18`), `parametric-lamp-designer` (`18`), `invoice-maker` (`13`), and `desk-wedge-nameplate` (`9`).
- [ ] Label all remaining unlabeled form controls across the other 26 affected tools so `0 / 95` routes fail.

## AC4 · Home, `index.html`, and 404 UX
- [ ] Add `Audio & Video` category filter pill in `src/app/pages/home/home.ts` and verify filtering shows all 5 `audio-video` tools.
- [ ] Replace stale `59+` and `29+` copy in `home.ts`, `index.html`, 404 page, and locale files with dynamic `TOOL_REGISTRY.length` / synced `90+` counts.
- [ ] Add `gap` & `justify-content: space-between` to card footer `.l-extremo` in `home.ts`.
- [ ] Tighten mobile (`390×844`) hero badge/search placeholder, vertical tablet (`768×1024`) pill wrapping, and horizontal tablet (`1024×768`) above-the-fold card visibility.

## Close the spec
- [ ] Run `npm run build`, `npm run qa:bundle-budget`, `npm test -- --watch=false`, and 95-route browser verification.
- [ ] Mark Spec 152 complete in `specs/UX_AUDIT_REMEDIATION_ROADMAP.md` and `specs/README.md`, then commit with Conventional Commits (`fix(a11y): ...`).
