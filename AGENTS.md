# Project Rules: Samaadhiya (samaadhiya.com) — Mindful Mandala Arts

## 1. Core Product Philosophy
You are building **Samaadhiya** (`samaadhiya.com`), a calm, zero-friction online mandala coloring and drawing platform (*Mindful Mandala Arts*) designed for stress relief. Every technical and UI decision must prioritize **calmness, low cognitive load, and tactile responsiveness**:
- **Zero-friction entry:** Users must be able to open a Daily Mandala or start coloring/drawing within 2 seconds. Never add login walls, onboarding modals, cookie banners, or pop-ups that block the canvas.
- **Calm UI:** Default to warm dark mode (`#1A1918` background, `#252321` surfaces, `#E6E1D6` text) with a soft warm-paper light mode (`#F5F1E8`). Avoid harsh pure white (`#FFFFFF`), pure black (`#000000`), or neon UI accents.
- **No stressful gamification:** Never add timers, daily streaks, scores, leaderboards, or aggressive notifications.

## 2. Tech Stack & Dual-Engine Constraints
- **Framework:** React 19 + TypeScript (strict mode) + Vite.
- **Styling:** Tailwind CSS + `lucide-react` icons. Keep toolbars minimal, floating, and collapsible (Zen Mode).
- **Coloring Engine (Library Artworks):** Interactive **SVG** rendering wrapped in a smooth pan/zoom container (e.g., `react-zoom-pan-pinch`). Every fillable region is an addressable `<path data-region-id="...">` so fills are instant, crisp at 500% zoom, and stored as lightweight JSON color maps.
- **Freehand Engine (Blank Canvas):** Native HTML5 2D Canvas API with `requestAnimationFrame`, high-DPI (`window.devicePixelRatio`) scaling, and quadratic Bezier smoothing. Do **not** install heavy canvas libraries (like Fabric.js or Konva).
- **Audio Engine:** Native Web Audio API for procedural ambient rain/brown noise (muted by default, zero external MP3 dependencies).
- **State & Persistence:** Zustand for UI/tool state; `localStorage` / `IndexedDB` for automatic, zero-login saving of works-in-progress.

## 3. Coding Standards
- Always use TypeScript with strict typing; avoid `any`.
- Keep pure math/geometry utilities (radial symmetry, Bezier smoothing, parametric SVG generation) isolated in `src/engine/` and `scripts/` so they are unit-testable.
- Ensure full Pointer Events API and touch-gesture support (pinch-to-zoom, two-finger pan, single-tap fill, stylus/mouse drawing).

## 4. Verification & Testing (Antigravity Browser Agent)
- Whenever modifying the SVG coloring engine, freehand canvas, or gallery UI, use the built-in browser tool to verify:
  1. The Gallery loads `catalog.json` cleanly and filters by Complexity Tier (*Gentle*, *Balanced*, *Intricate*, *Deep Focus*).
  2. Tapping an SVG region fills it immediately without visual artifacts, and pinch/wheel zoom stays razor-sharp.
  3. Switching themes (Warm Dark / Warm Paper) adapts template outlines cleanly without losing user fills.
  4. Auto-save restores coloring progress after a page reload.
  5. Undo/Redo, Zen Mode (`H`), and PNG/Print exports work without console errors.