# Product Requirements Document (PRD): Samaadhiya — Mindful Mandala Arts

**Domain:** `samaadhiya.com`  
**Tagline:** *Mindful Mandala Arts*

## 1. Vision & Objective
**Samaadhiya** is a serene, browser-based "digital breathing room" offering both a rich **Coloring-Book Library** (ranging from simple 5-minute mandalas to intricate 400+ piece designs) and a **Freehand Radial Symmetry Studio**. It is designed to quiet anxious rumination and help users enter a meditative flow state without screen fatigue or artistic pressure.

## 2. Target Audience
- Knowledge workers taking 5–10 minute mental resets between tasks.
- Individuals experiencing stress or restlessness who prefer active, visual mindfulness over seated meditation.
- Adult coloring book enthusiasts who want a clean, zoomable, ad-free digital and printable experience.

## 3. Core Platform Features

### 3.1. Mindful Gallery & Complexity Tiers
To prevent choice paralysis, artworks are organized by mental bandwidth and theme:
- **Daily Mandala:** A single curated piece featured at the top of the home view for instant one-click entry.
- **Complexity Tiers:**
  - **Gentle** (20–50 regions, 3–5 min): Bold shapes, wide petals, low cognitive load.
  - **Balanced** (60–150 regions, 10–15 min): Classic lotus, starbursts, layered rings.
  - **Intricate** (160–350 regions, 20–40 min): Fine filigree, overlapping geometry, stained glass.
  - **Deep Focus** (400+ regions, 45+ min): Dense architectural & traditional mandalas designed for zooming in.
- **Collections:** Filterable by *Botanical*, *Sacred Geometry*, *Celestial*, *Heritage (Lanka)*, and *Minimalist*.

### 3.2. Interactive SVG Coloring Studio
- **Crisp Zoom & Pan:** Smooth mouse-wheel/pinch-to-zoom (up to 600%) and pan so users can comfortably color tiny regions on both desktop and mobile.
- **Tap-to-Fill:** Instant, edge-perfect coloring of individual SVG regions.
- **Fill Scopes:** Toggle between **Single** (color one petal at a time) and **Symmetric** (color all radially matching regions simultaneously, when metadata supports symmetry groups).
- **Erase Fill:** Tap with eraser mode or right-click any region to clear it back to blank.
- **Curated Palettes:** 4+ low-stimulation, harmonious palettes (*Earth & Clay*, *Botanical Calm*, *Midnight Zen*, *Warm Paper & Ink*) plus a subtle custom color picker.
- **Auto-Save Progress:** Automatically saves each artwork's color state locally so users can close the tab and resume later with zero login.

### 3.3. Freehand Radial Symmetry Studio
- **Live Symmetry Mirroring:** Draw freely across `6`, `8`, `12`, `16`, or `24` radial axes with optional Kaleidoscope Mirroring.
- **Smooth Brush Physics:** Damped quadratic Bezier smoothing with adjustable brush size and opacity.
- **Subtle Guides:** Toggleable radial guidelines and concentric rings.

### 3.4. Sensory & Offline Tools
- **4-4-4 Breathing Ring:** Optional pulsing halo around the mandala with gentle *Inhale / Hold / Exhale* cues.
- **Ambient Rain Audio:** Muted by default; procedurally synthesized soft brown noise via Web Audio API.
- **Zen Mode (`H`):** Fades away all UI chrome, leaving only the artwork.
- **Undo / Redo:** 50-step history (`Ctrl/Cmd+Z`, `Ctrl/Cmd+Y`).
- **Export & Offline Bridge:** One-click high-resolution **PNG** download and **Print-Friendly** white-paper export (both colored and blank line-art versions).

## 4. Non-Goals (Out of Scope for V1)
- Mandatory user accounts, social feeds, likes, comments, or leaderboards.
- Intrusive display ads or paywalls blocking core coloring/drawing.
- Heavy Photoshop-style layer or filter systems.

## 5. Success Metrics
- **Time to First Fill/Stroke:** < 3 seconds from landing on `samaadhiya.com`.
- **Session Duration:** Average active coloring/drawing session of 8+ minutes.
- **Performance:** 60 FPS pan/zoom on 400+ region SVGs and smooth 60 FPS freehand drawing on mobile and desktop.