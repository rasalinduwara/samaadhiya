# Technical Architecture: Samaadhiya (samaadhiya.com)

## 1. High-Level Overview
**Samaadhiya** (*Mindful Mandala Arts*) is a client-side Single Page Application (SPA) built with **React 19, TypeScript, Vite, and Tailwind CSS**, deployed statically to Cloudflare Pages or Vercel at `samaadhiya.com`. It uses a **Dual-Engine Architecture**—an interactive SVG engine for the Coloring Library and a 2D Canvas engine for Freehand Radial Drawing—backed by a static JSON catalog and local-first persistence.

## 2. Proposed Directory Structure
```text
├── AGENTS.md                     # Antigravity workspace rules
├── PRD.md                        # Product requirements
├── ARCHITECTURE.md               # System design & specs
├── IMPLEMENTATION_PLAN.md        # Phased development roadmap
├── scripts/
│   ├── generateMandalas.ts       # Parametric SVG generator (Gentle -> Deep Focus)
│   └── normalizeSvgs.ts          # SVGO + region-ID & symmetry-group tagger
├── public/
│   └── artworks/
│       ├── catalog.json          # Metadata index (id, title, tier, category, regionCount)
│       └── *.svg                 # Normalized, fillable vector mandalas
└── src/
    ├── main.tsx
    ├── App.tsx                   # Router / View switcher (Gallery, Coloring, Freehand)
    ├── index.css                 # Tailwind & warm dark/light theme tokens
    ├── engine/
    │   ├── svgColoring.ts        # SVG region parsing, fill application, SVG->PNG export
    │   ├── symmetry.ts           # Pure math for radial rotation & reflection
    │   ├── smoothing.ts          # Damped midpoint quadratic Bezier interpolation
    │   └── audioEngine.ts        # Web Audio API procedural ambient rain
    ├── store/
    │   ├── useStudioStore.ts     # Zustand store (theme, palette, tool, Zen, audio)
    │   └── persistence.ts        # localStorage / IndexedDB auto-save for JSON color maps
    ├── constants/
    │   └── palettes.ts           # Curated calming color palettes
    └── components/
        ├── GalleryView.tsx       # Daily Mandala, complexity filters, artwork cards
        ├── SvgColoringStudio.tsx # Zoomable/pannable SVG viewer + tap-to-fill
        ├── FreehandStudio.tsx    # High-DPI 2D Canvas radial symmetry studio
        ├── FloatingDock.tsx      # Minimal bottom toolbar (shared across studios)
        ├── TopUtilityBar.tsx     # Theme, sound, breathing ring, Zen, export
        └── BreathingRing.tsx     # 4-4-4 SVG/Canvas breathing halo
```

## 3. Dual-Engine Design

### 3.1. Interactive SVG Coloring Engine (`src/engine/svgColoring.ts`)
- **Normalized SVG Contract:** Every artwork in `public/artworks/*.svg` contains clean, closed `<path>` or `<circle>` elements tagged with `data-region-id="r_001"` and optional `data-sym-group="ring2_petal"` for symmetric fill mode.
- **State Representation:** A user's coloring progress is stored as a lightweight map:
  ```ts
  type FillState = Record<string, string>; // e.g. { "r_014": "#C87A5B" }
  ```
- **Zoom & Pan:** Wrapped in `react-zoom-pan-pinch` with tap-vs-drag threshold detection so panning never triggers accidental fills.
- **Theme Adaptation:** SVG stroke colors bind to CSS variables (`var(--line-color)`), allowing instant switching between Warm Dark (`#E6E1D6`) and Warm Paper (`#2C2926`) without touching user fills.

### 3.2. Freehand Radial Symmetry Engine (`src/engine/symmetry.ts`)
Given canvas center $(c_x, c_y)$, pointer $(x, y)$, and $N$ symmetry folds:
1. Translate to origin: $dx = x - c_x, \quad dy = y - c_y$.
2. For each segment $k \in \{0, 1, \dots, N-1\}$ with angle $\theta_k = \frac{2\pi k}{N}$:
   $$x_k = c_x + dx \cos(\theta_k) - dy \sin(\theta_k), \quad y_k = c_y + dx \sin(\theta_k) + dy \cos(\theta_k)$$
3. If **Kaleidoscope Mirror** is enabled, also mirror across the local axis by negating $dy$ prior to rotation.
4. High-frequency pointer coordinates live in mutable `useRef` buffers to avoid React re-renders during drawing.

### 3.3. Parametric SVG Asset Pipeline (`scripts/`)
- **Generator (`generateMandalas.ts`):** Composes modular mathematical rings (lotus petals, scallops, stars, diamonds, teardrops, sacred geometry) across configurable symmetry folds and ring depths to batch-produce 50–100+ guaranteed-closed SVGs across all 4 complexity tiers.
- **Normalizer (`normalizeSvgs.ts`):** Runs SVGO on custom/imported vector art, strips hardcoded colors, assigns deterministic `data-region-id` attributes, counts fillable regions, and updates `public/artworks/catalog.json`.

### 3.4. Local-First Persistence & Export
- **Auto-Save:** Debounced writes of `FillState` JSON maps to `localStorage` (keyed by `samaadhiya_art_{artworkId}`), plus a "My Works" filter in the Gallery.
- **Export Pipeline:**
  - **SVG Coloring Export:** Serializes the live SVG DOM with applied fills and theme/print background onto an offscreen high-DPI `<canvas>` (e.g., 2400×2400) to download as `samaadhiya-mandala.png` or Print-Friendly white-paper PNG/PDF.
  - **Freehand Export:** Composites background + artwork canvas directly to PNG.