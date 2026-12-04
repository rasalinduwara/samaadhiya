# Implementation Plan: Samaadhiya (samaadhiya.com)

This phased roadmap is structured so Antigravity agents can build, verify, and scale **Samaadhiya — Mindful Mandala Arts** incrementally.

## Phase 1: Project Scaffolding & Calm Design System

* \[ \] Initialize Vite + React 19 + TypeScript (strict) + Tailwind CSS.

* \[ \] Install `zustand`, `lucide-react`, and `react-zoom-pan-pinch`.

* \[ \] Configure site metadata (`<title>Samaadhiya — Mindful Mandala Arts</title>`, OpenGraph tags for `samaadhiya.com`).

* \[ \] Define Warm Dark (`#1A1918`) and Warm Paper (`#F5F1E8`) CSS variables in `src/index.css`.

* \[ \] Create `src/store/useStudioStore.ts` and `src/constants/palettes.ts` (4 curated 8-swatch palettes).

* \[ \] Build the shared `TopUtilityBar.tsx` and `FloatingDock.tsx` shells with Zen Mode (`H`) transitions.

## Phase 2: Parametric SVG Pipeline & Artwork Catalog

* \[ \] Build `scripts/generateMandalas.ts` to procedurally generate at least 24 clean, closed-path SVGs spanning all 4 complexity tiers (*Gentle*, *Balanced*, *Intricate*, *Deep Focus*) with `data-region-id` and `data-sym-group` attributes.

* \[ \] Build `scripts/normalizeSvgs.ts` to validate region counts and generate `public/artworks/catalog.json`.

* \[ \] Build `GalleryView.tsx` featuring:

  * A **Daily Mandala** hero card.

  * Complexity Tier filter pills (*All*, *Gentle*, *Balanced*, *Intricate*, *Deep Focus*) and Category filters (including the featured *Heritage (Lanka)* pack).

  * A "Blank Canvas (Freehand)" card for direct entry into the radial drawing studio.

  * Live progress badges for artworks saved in `localStorage`.

## Phase 3: Interactive Zoomable SVG Coloring Studio

* \[ \] Build `SvgColoringStudio.tsx` that fetches an artwork SVG from `/public/artworks/` and renders it inside a pan/zoom container (up to 600% zoom).

* \[ \] Implement tap-to-fill with drag-threshold protection (so panning does not accidentally color a region).

* \[ \] Support **Single** vs **Symmetric** fill scope (using `data-sym-group`) and **Erase Fill** (toggle or right-click).

* \[ \] Implement 50-step Undo/Redo over the lightweight `FillState` JSON map.

* \[ \] Wire up `src/store/persistence.ts` to auto-save and restore progress per artwork (`samaadhiya_art_{id}`).

* \[ \] **Verification:** Use the Antigravity browser agent to open a *Deep Focus* mandala, zoom in, fill regions, reload the page, and confirm progress persists cleanly.

## Phase 4: Freehand Radial Symmetry Studio

* \[ \] Implement `src/engine/symmetry.ts` and `src/engine/smoothing.ts` with unit tests.

* \[ \] Build `FreehandStudio.tsx` with high-DPI 2D Canvas, Pointer Events, `6/8/12/16/24` folds, Kaleidoscope Mirror, brush size/opacity sliders, eraser, and toggleable guides.

* \[ \] Add 50-step Undo/Redo and Clear Canvas.

## Phase 5: Mindful Polish & Export Pipeline

* \[ \] Build `src/engine/audioEngine.ts` (Web Audio API procedural ambient rain, muted by default).

* \[ \] Build `BreathingRing.tsx` (4-4-4 Inhale / Hold / Exhale visual halo).

* \[ \] Implement high-resolution PNG export (2400×2400 for SVGs) and Print-Friendly white-paper export (colored or blank outline).

## Phase 6: Final QA & Deployment to samaadhiya.com

* \[ \] Verify mobile touch ergonomics (pinch-to-zoom, single-tap fill, responsive bottom dock).

* \[ \] Verify keyboard shortcuts (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`, `H` for Zen Mode, `Esc`).

* \[ \] Run `npm run build` and verify zero TypeScript or bundler errors.

* \[ \] Deploy static bundle to Cloudflare Pages and connect `samaadhiya.com`.