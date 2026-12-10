#!/usr/bin/env node
/**
 * Samaadhiya — Print-Ready True-Vector Coloring E-Book PDF Generator
 *
 * Compiles Samaadhiya's "Intricate" and "Deep Focus" mandalas from
 * public/artworks/catalog.json into a minimalist, print-ready PDF using
 * Playwright (headless Chromium) with inline true-vector SVGs.
 *
 * Usage:
 *   npm run build:ebook -- --size=square
 *   npm run build:ebook -- --size=a4 --single-sided
 *   npm run build:ebook -- --size=letter --collection=japan
 */

import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const publicDir = resolve(rootDir, 'public');
const catalogPath = resolve(publicDir, 'artworks/catalog.json');
const exportsDir = resolve(rootDir, 'exports');

const PAGE_SIZES = {
  square: { width: '8.5in', height: '8.5in', label: '8.5 × 8.5 in (Square)', tocRowsPerPage: 16 },
  a4: { width: '210mm', height: '297mm', label: '210 × 297 mm (A4)', tocRowsPerPage: 24 },
  letter: { width: '8.5in', height: '11in', label: '8.5 × 11 in (US Letter)', tocRowsPerPage: 22 },
};

// ---------------------------------------------------------------------------
// CLI argument parsing
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  let size = 'square';
  let singleSided = false;
  let collectionId = null;

  for (const arg of argv) {
    if (arg.startsWith('--size=')) {
      size = arg.slice('--size='.length).trim().toLowerCase();
    } else if (arg === '--single-sided') {
      singleSided = true;
    } else if (arg.startsWith('--collection=')) {
      collectionId = arg.slice('--collection='.length).trim().toLowerCase();
    }
  }

  if (!Object.prototype.hasOwnProperty.call(PAGE_SIZES, size)) {
    console.error(`Unsupported --size="${size}". Valid values: ${Object.keys(PAGE_SIZES).join(', ')}`);
    process.exit(1);
  }

  return { size, singleSided, collectionId };
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------------------------------------------------------------------
// SVG print sanitization (true vector, pure white fills, crisp dark strokes)
// ---------------------------------------------------------------------------
function sanitizeSvgForPrint(rawSvg, artworkId, isDeepFocus) {
  const strokeWidth = isDeepFocus ? '1.25' : '1.4';
  let svg = rawSvg.trim();

  // Remove embedded <style> tags (which carry warm-paper fill colors)
  svg = svg.replace(/<style[\s\S]*?<\/style>/gi, '');

  // Ensure root <svg> has viewBox="0 0 1000 1000", preserveAspectRatio, and no fixed width/height
  svg = svg.replace(/<svg\b([^>]*)>/i, (_match, attrs) => {
    let cleaned = attrs
      .replace(/\s+(?:width|height|class|style|preserveAspectRatio)="[^"]*"/gi, '')
      .replace(/\s+viewBox="[^"]*"/gi, '');
    return `<svg${cleaned} viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" class="mandala-vector">`;
  });

  // Namespace region IDs per artwork & force crisp print fill/stroke on every fillable region path
  svg = svg.replace(/<path\b([^>]*?)\s*\/?>/gi, (full, attrs) => {
    const isRegion = /id="region-/i.test(attrs) || /data-region-id="/i.test(attrs);
    if (!isRegion) return full;

    let updated = attrs
      .replace(/\s+(?:fill|stroke|stroke-width|stroke-linejoin|stroke-linecap|style)="[^"]*"/gi, '')
      .replace(/\bid="([^"]+)"/i, `id="${artworkId}-$1"`);

    return `<path${updated} fill="#FFFFFF" stroke="#1A1918" stroke-width="${strokeWidth}" stroke-linejoin="round" stroke-linecap="round"/>`;
  });

  return svg;
}

// ---------------------------------------------------------------------------
// Samaadhiya Lotus Emblem (pure vector SVG for Cover & Back pages)
// ---------------------------------------------------------------------------
function buildLotusEmblem({ size = 210, outerStroke = '#D4A373', innerStroke = '#C86D51' } = {}) {
  const petals = Array.from({ length: 8 }, (_, i) => i * 45);
  const outerPetals = Array.from({ length: 16 }, (_, i) => i * 22.5 + 11.25);
  return `
<svg width="${size}" height="${size}" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <circle cx="100" cy="100" r="94" fill="none" stroke="${outerStroke}" stroke-width="1.3" opacity="0.85" />
  <circle cx="100" cy="100" r="84" fill="none" stroke="${innerStroke}" stroke-width="1.1" stroke-dasharray="2.5 5" opacity="0.85" />
  <circle cx="100" cy="100" r="72" fill="none" stroke="${outerStroke}" stroke-width="0.9" opacity="0.55" />
  <g fill="none" stroke="${outerStroke}" stroke-width="1.2" stroke-linejoin="round" opacity="0.7">
    ${outerPetals
      .map(
        (deg) =>
          `<path d="M100 100 Q92 64 100 28 Q108 64 100 100 Z" transform="rotate(${deg} 100 100)" />`,
      )
      .join('')}
  </g>
  <g fill="none" stroke="${innerStroke}" stroke-width="1.8" stroke-linejoin="round">
    ${petals
      .map(
        (deg) =>
          `<path d="M100 100 Q84 68 100 34 Q116 68 100 100 Z" transform="rotate(${deg} 100 100)" />`,
      )
      .join('')}
  </g>
  <circle cx="100" cy="100" r="10" fill="none" stroke="${outerStroke}" stroke-width="1.4" />
  <circle cx="100" cy="100" r="4" fill="${outerStroke}" />
</svg>`;
}

// ---------------------------------------------------------------------------
// Paginated Table of Contents builder
// ---------------------------------------------------------------------------
function buildTocPages(groups, rowsPerPage) {
  const flatItems = [];
  for (const group of groups) {
    flatItems.push({ kind: 'group', collection: group.collection, count: group.artworks.length });
    for (const item of group.artworks) {
      flatItems.push({ kind: 'artwork', ...item });
    }
  }

  const pages = [];
  let current = [];
  let weight = 0;

  for (let i = 0; i < flatItems.length; i++) {
    const item = flatItems[i];
    const itemWeight = item.kind === 'group' ? 1.8 : 1;

    // Avoid orphan collection header at the bottom of a TOC page
    const nextIsArtwork = item.kind === 'group' && i + 1 < flatItems.length;
    const needed = nextIsArtwork ? itemWeight + 1 : itemWeight;

    if (current.length > 0 && weight + needed > rowsPerPage) {
      pages.push(current);
      current = [];
      weight = 0;
    }

    current.push(item);
    weight += itemWeight;
  }

  if (current.length > 0) {
    pages.push(current);
  }

  return pages
    .map(
      (items, pageIdx) => `
    <section class="page toc-page">
      <div class="toc-header">
        <p class="eyebrow">Contents${pages.length > 1 ? ` · ${pageIdx + 1} of ${pages.length}` : ''}</p>
        <h2 class="section-title">${pageIdx === 0 ? 'Complex Mandalas of the World' : 'Complex Mandalas (Continued)'}</h2>
      </div>
      <div class="toc-list">
        ${items
          .map((item) => {
            if (item.kind === 'group') {
              return `
          <div class="toc-group-header">
            <span class="toc-dot" style="background-color: ${escapeHtml(item.collection.accentColor)}"></span>
            <span class="toc-country">${escapeHtml(item.collection.country)}</span>
            <span class="toc-collection-title">— ${escapeHtml(item.collection.title)}</span>
            <span class="toc-group-count">${item.count} ${item.count === 1 ? 'mandala' : 'mandalas'}</span>
          </div>`;
            }
            return `
          <div class="toc-row">
            <span class="toc-art-title">${escapeHtml(item.artwork.title)}</span>
            <span class="toc-leader"></span>
            <span class="toc-meta">${item.artwork.symmetryAxes}-fold · ${item.artwork.regionCount} regions · p. ${item.pageNumber}</span>
          </div>`;
          })
          .join('')}
      </div>
      <div class="page-footer-note">Samaadhiya · samaadhiya.com</div>
    </section>`,
    )
    .join('\n');
}

// ---------------------------------------------------------------------------
// Complete HTML document assembly
// ---------------------------------------------------------------------------
function buildBookHtml({ pageSpec, singleSided, groups, totalArtworks, activeCollection }) {
  // Compute page numbers for TOC: Cover (1), Title/Mindful Note (2), TOC pages (3..2+tocCount)
  // First compute TOC page count by running dry-run grouping with placeholder page numbers
  const tempGroups = groups.map((g) => ({
    collection: g.collection,
    artworks: g.artworks.map((a) => ({ artwork: a, pageNumber: 0 })),
  }));
  const dryTocHtml = buildTocPages(tempGroups, pageSpec.tocRowsPerPage);
  const tocPageCount = (dryTocHtml.match(/class="page toc-page"/g) || []).length;

  let currentPage = 2 + tocPageCount + 1;
  const numberedGroups = groups.map((g) => ({
    collection: g.collection,
    artworks: g.artworks.map((artwork) => {
      const pageNumber = currentPage;
      currentPage += singleSided ? 2 : 1;
      return { artwork, pageNumber };
    }),
  }));

  const tocHtml = buildTocPages(numberedGroups, pageSpec.tocRowsPerPage);

  const artworkPagesHtml = numberedGroups
    .flatMap((g) =>
      g.artworks.map(({ artwork, pageNumber }) => {
        const svgPath = resolve(publicDir, artwork.file);
        const rawSvg = readFileSync(svgPath, 'utf8');
        const cleanSvg = sanitizeSvgForPrint(rawSvg, artwork.id, artwork.complexityTier === 'Deep Focus');

        const artPage = `
    <section class="page artwork-page">
      <div class="artwork-frame">
        ${cleanSvg}
      </div>
      <footer class="artwork-caption">
        <div class="caption-top">
          <span class="caption-title">${escapeHtml(artwork.title)}</span>
          <span class="caption-sep">·</span>
          <span class="caption-country">${escapeHtml(g.collection.country)}</span>
          <span class="caption-sep">·</span>
          <span class="caption-meta">${artwork.symmetryAxes}-fold · ${artwork.regionCount} regions</span>
        </div>
        <p class="caption-note">${escapeHtml(g.collection.culturalNote)}</p>
      </footer>
      <div class="artwork-page-num">${pageNumber}</div>
    </section>`;

        if (singleSided) {
          return `${artPage}\n    <section class="page blank-page" aria-hidden="true"></section>`;
        }
        return artPage;
      }),
    )
    .join('\n');

  const subtitleText = activeCollection
    ? `${activeCollection.country.toUpperCase()} EDITION — ${activeCollection.title.toUpperCase()}`
    : 'COMPLEX MANDALAS OF THE WORLD — DEEP FOCUS COLORING EDITION';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Samaadhiya — Complex Mandalas of the World</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400&family=Inter:wght@400;500&display=swap"
    rel="stylesheet"
  />
  <style>
    @page {
      size: ${pageSpec.width} ${pageSpec.height};
      margin: 0;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    html, body {
      width: ${pageSpec.width};
      background: #FFFFFF;
      color: #1A1918;
      font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }

    .page {
      width: ${pageSpec.width};
      height: ${pageSpec.height};
      position: relative;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }

    .page:last-child {
      page-break-after: auto;
      break-after: auto;
    }

    /* ---------------- Cover Page ---------------- */
    .cover-page {
      background: #1A1918;
      color: #E6E1D6;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: 0.95in 0.85in 0.85in;
      text-align: center;
    }

    .cover-top-rule {
      width: 48px;
      height: 1px;
      background: #D4A373;
      opacity: 0.65;
    }

    .cover-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 26px;
    }

    .cover-title {
      font-family: 'Cormorant Garamond', Georgia, 'Times New Roman', serif;
      font-weight: 500;
      font-size: 46pt;
      letter-spacing: 0.06em;
      line-height: 1.05;
      color: #E6E1D6;
    }

    .cover-subtitle {
      max-width: 5.4in;
      font-family: 'Inter', sans-serif;
      font-size: 8.5pt;
      font-weight: 500;
      letter-spacing: 0.24em;
      line-height: 1.7;
      color: #D4A373;
      text-transform: uppercase;
    }

    .cover-edition-meta {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 12pt;
      color: #A69E92;
      letter-spacing: 0.04em;
    }

    .cover-footer {
      font-size: 9pt;
      letter-spacing: 0.22em;
      color: #A69E92;
      text-transform: lowercase;
    }

    /* ---------------- Title & Mindful Note Page ---------------- */
    .note-page {
      background: #FFFFFF;
      color: #1A1918;
      padding: 0.95in 0.95in 0.85in;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      text-align: center;
    }

    .note-header {
      margin-top: 0.2in;
    }

    .eyebrow {
      font-size: 7.5pt;
      font-weight: 500;
      letter-spacing: 0.24em;
      text-transform: uppercase;
      color: #6E685F;
    }

    .note-book-title {
      margin-top: 12px;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 28pt;
      font-weight: 500;
      letter-spacing: 0.03em;
      color: #1A1918;
    }

    .note-book-sub {
      margin-top: 6px;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 13pt;
      color: #6E685F;
    }

    .note-body {
      max-width: 5.1in;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
    }

    .note-rule {
      width: 40px;
      height: 1px;
      background: #D4A373;
    }

    .note-heading {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 16pt;
      font-weight: 500;
      color: #1A1918;
    }

    .note-paragraph {
      font-size: 9.8pt;
      line-height: 1.75;
      color: #3B3732;
    }

    .note-studio-box {
      margin-top: 6px;
      padding: 14px 20px;
      border: 1px solid #E2DDD4;
      border-radius: 10px;
      font-size: 8.8pt;
      line-height: 1.6;
      color: #575149;
    }

    .note-studio-box strong {
      color: #1A1918;
      font-weight: 500;
    }

    .note-copyright {
      font-size: 8pt;
      line-height: 1.7;
      color: #6E685F;
    }

    /* ---------------- Table of Contents ---------------- */
    .toc-page {
      background: #FFFFFF;
      color: #1A1918;
      padding: 0.75in 0.85in 0.7in;
      display: flex;
      flex-direction: column;
    }

    .toc-header {
      margin-bottom: 18px;
      border-bottom: 1px solid #E5E0D8;
      padding-bottom: 10px;
    }

    .section-title {
      margin-top: 4px;
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 21pt;
      font-weight: 500;
      color: #1A1918;
    }

    .toc-list {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .toc-group-header {
      margin-top: 10px;
      margin-bottom: 3px;
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 8.5pt;
    }

    .toc-group-header:first-child {
      margin-top: 0;
    }

    .toc-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      flex-shrink: 0;
    }

    .toc-country {
      font-weight: 500;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #1A1918;
    }

    .toc-collection-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-style: italic;
      font-size: 11pt;
      color: #6E685F;
    }

    .toc-group-count {
      margin-left: auto;
      font-size: 7.5pt;
      color: #8A8378;
    }

    .toc-row {
      display: flex;
      align-items: baseline;
      gap: 8px;
      font-size: 8.5pt;
      line-height: 1.5;
      padding-left: 13px;
    }

    .toc-art-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 11.2pt;
      color: #1A1918;
      white-space: nowrap;
    }

    .toc-leader {
      flex: 1;
      border-bottom: 1px dotted #D5CFC5;
      margin-bottom: 3px;
    }

    .toc-meta {
      font-size: 7.6pt;
      color: #6E685F;
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    .page-footer-note {
      margin-top: 12px;
      text-align: center;
      font-size: 7.5pt;
      letter-spacing: 0.16em;
      color: #8A8378;
    }

    /* ---------------- Artwork Pages ---------------- */
    .artwork-page {
      background: #FFFFFF;
      padding: 0.75in;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
    }

    .artwork-frame {
      flex: 1;
      width: 100%;
      min-height: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      padding-bottom: 0.18in;
    }

    .mandala-vector {
      width: 80%;
      max-width: 100%;
      max-height: 100%;
      aspect-ratio: 1 / 1;
      display: block;
    }

    .artwork-caption {
      width: 100%;
      text-align: center;
      padding-top: 6px;
      border-top: 1px solid #EFECE6;
    }

    .caption-top {
      display: flex;
      align-items: baseline;
      justify-content: center;
      flex-wrap: wrap;
      gap: 6px;
    }

    .caption-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 13pt;
      font-weight: 500;
      color: #1A1918;
    }

    .caption-sep {
      color: #B5AEA3;
      font-size: 9pt;
    }

    .caption-country {
      font-size: 8pt;
      font-weight: 500;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      color: #6E685F;
    }

    .caption-meta {
      font-size: 7.5pt;
      color: #8A8378;
    }

    .caption-note {
      margin-top: 3px;
      font-size: 7.6pt;
      line-height: 1.45;
      color: #6E685F;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .artwork-page-num {
      position: absolute;
      bottom: 0.34in;
      right: 0.75in;
      font-size: 7.5pt;
      color: #9A9389;
      font-variant-numeric: tabular-nums;
    }

    /* ---------------- Blank Bleed-Through Protection Page ---------------- */
    .blank-page {
      background: #FFFFFF;
    }

    /* ---------------- Back Page ---------------- */
    .back-page {
      background: #1A1918;
      color: #E6E1D6;
      padding: 1in 0.9in;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      text-align: center;
      gap: 22px;
    }

    .back-title {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 24pt;
      font-weight: 500;
      letter-spacing: 0.05em;
      color: #E6E1D6;
    }

    .back-copy {
      max-width: 4.4in;
      font-size: 9.5pt;
      line-height: 1.75;
      color: #B7AFA3;
    }

    .back-url {
      font-size: 10pt;
      letter-spacing: 0.2em;
      color: #D4A373;
    }
  </style>
</head>
<body>
  <!-- 1. Cover Page -->
  <section class="page cover-page">
    <div class="cover-top-rule"></div>
    <div class="cover-center">
      ${buildLotusEmblem({ size: 220 })}
      <h1 class="cover-title">Samaadhiya</h1>
      <p class="cover-subtitle">${escapeHtml(subtitleText)}</p>
      <p class="cover-edition-meta">${totalArtworks} Intricate &amp; Deep Focus Mandalas</p>
    </div>
    <p class="cover-footer">samaadhiya.com</p>
  </section>

  <!-- 2. Title & Mindful Note Page -->
  <section class="page note-page">
    <div class="note-header">
      <p class="eyebrow">Mindful Mandala Arts</p>
      <h2 class="note-book-title">Samaadhiya</h2>
      <p class="note-book-sub">Complex Mandalas of the World — Deep Focus Coloring Edition</p>
    </div>

    <div class="note-body">
      <div class="note-rule"></div>
      <h3 class="note-heading">A Quiet Space on Paper</h3>
      <p class="note-paragraph">
        Intricate radial geometry invites the mind to settle into a single, steady rhythm — one petal, one arch,
        one deliberate stroke at a time. Rather than rushing toward a finished page, let your attention rest gently
        on the interplay of symmetry, color, and breath. Whether you spend five quiet minutes or an unhurried hour,
        each mandala in this collection is an open invitation to pause and breathe.
      </p>
      <div class="note-studio-box">
        Continue your practice anytime in our free, ad-free interactive studio at
        <strong>samaadhiya.com</strong> — color digitally with smooth zoom, explore curated world palettes,
        or draw your own radial mandalas with zero login required.
      </div>
    </div>

    <div class="note-copyright">
      <p>© Samaadhiya — Personal, non-commercial use only.</p>
      <p>Prepared as true-vector line art (${escapeHtml(pageSpec.label)}${singleSided ? ' · Single-Sided Edition' : ''}) · samaadhiya.com</p>
    </div>
  </section>

  <!-- 3. Table of Contents -->
  ${tocHtml}

  <!-- 4. Artwork Pages -->
  ${artworkPagesHtml}

  <!-- 5. Back Page -->
  <section class="page back-page">
    ${buildLotusEmblem({ size: 112 })}
    <h2 class="back-title">Samaadhiya</h2>
    <p class="back-copy">
      When you feel inspired to create your own symmetry from scratch, visit our free Blank Canvas online —
      every brushstroke mirrors effortlessly around the circle.
    </p>
    <p class="back-url">samaadhiya.com</p>
  </section>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Headless Chromium launcher (bundled Playwright Chromium → Chrome/Edge fallback)
// ---------------------------------------------------------------------------
async function launchBrowser() {
  try {
    return await chromium.launch({ headless: true });
  } catch (err) {
    for (const channel of ['chrome', 'msedge']) {
      try {
        return await chromium.launch({ headless: true, channel });
      } catch {
        // try next available Chromium channel
      }
    }
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const { size, singleSided, collectionId } = parseArgs(process.argv.slice(2));
  const pageSpec = PAGE_SIZES[size];

  const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
  const collections = Array.isArray(catalog.collections) ? catalog.collections : [];
  const allArtworks = Array.isArray(catalog.artworks) ? catalog.artworks : [];

  const activeCollection = collectionId ? collections.find((c) => c.id === collectionId) : null;
  if (collectionId && !activeCollection) {
    console.error(
      `Unknown --collection="${collectionId}". Available: ${collections.map((c) => c.id).join(', ')}`,
    );
    process.exit(1);
  }

  const complexArtworks = allArtworks.filter((a) => {
    const isComplex = a.complexityTier === 'Intricate' || a.complexityTier === 'Deep Focus';
    const matchesCol = !collectionId || a.collectionId === collectionId;
    return isComplex && matchesCol;
  });

  if (complexArtworks.length === 0) {
    console.error('No Intricate or Deep Focus artworks found for the given filter.');
    process.exit(1);
  }

  // Group by collection in catalog order, sorting Intricate before Deep Focus within each collection
  const tierRank = { Intricate: 0, 'Deep Focus': 1 };
  const targetCollections = activeCollection ? [activeCollection] : collections;
  const groups = targetCollections
    .map((collection) => ({
      collection,
      artworks: complexArtworks
        .filter((a) => a.collectionId === collection.id)
        .sort((a, b) => (tierRank[a.complexityTier] ?? 9) - (tierRank[b.complexityTier] ?? 9)),
    }))
    .filter((g) => g.artworks.length > 0);

  const html = buildBookHtml({
    pageSpec,
    singleSided,
    groups,
    totalArtworks: complexArtworks.length,
    activeCollection,
  });

  mkdirSync(exportsDir, { recursive: true });
  const filePrefix = activeCollection
    ? `samaadhiya-${activeCollection.id}-mandalas`
    : 'samaadhiya-complex-mandalas';
  const outPath = resolve(exportsDir, `${filePrefix}-${size}.pdf`);

  console.log(
    `Building e-book (${pageSpec.label}${singleSided ? ', single-sided' : ''}) with ${complexArtworks.length} complex mandalas across ${groups.length} ${groups.length === 1 ? 'collection' : 'collections'}...`,
  );

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle', timeout: 30_000 }).catch(async () => {
      // If offline / font CDN unreachable, fall back cleanly to local serif/sans fonts
      await page.setContent(html, { waitUntil: 'load' });
    });
    await page.emulateMedia({ media: 'print' });
    await page.evaluate(() => document.fonts.ready);

    await page.pdf({
      path: outPath,
      width: pageSpec.width,
      height: pageSpec.height,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: '0', right: '0', bottom: '0', left: '0' },
    });
  } finally {
    await browser.close();
  }

  console.log(`✓ Generated ${outPath}`);
}

main().catch((err) => {
  console.error('Failed to build e-book PDF:', err);
  process.exit(1);
});
