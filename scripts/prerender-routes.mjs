import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const distDir = resolve(rootDir, 'dist');
const catalogPath = resolve(rootDir, 'public/artworks/catalog.json');
const templatePath = resolve(distDir, 'index.html');

const SITE_URL = 'https://samaadhiya.com';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-samaadhiya.png`;

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderHtml(template, { title, description, pathname, jsonLd }) {
  const normalizedPath = pathname === '/' ? '/' : `/${pathname.replace(/^\/+|\/+$/g, '')}`;
  const canonicalUrl = `${SITE_URL}${normalizedPath}`;
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeUrl = escapeHtml(canonicalUrl);

  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
    `<meta name="description" content="${safeDesc}" />`,
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${safeUrl}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${safeTitle}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${safeDesc}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${safeUrl}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${safeTitle}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${safeDesc}" />`,
  );

  if (jsonLd) {
    const ldScript = `    <script type="application/ld+json" data-seo-jsonld="true">${JSON.stringify(jsonLd)}</script>\n  </head>`;
    html = html.replace('  </head>', ldScript);
  }
  return html;
}

function writeRoute(routePath, html) {
  const clean = routePath.replace(/^\/+|\/+$/g, '');
  const outDir = resolve(distDir, clean);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'index.html'), html, 'utf8');
}

const template = readFileSync(templatePath, 'utf8');
const catalog = JSON.parse(readFileSync(catalogPath, 'utf8'));
const collections = Array.isArray(catalog.collections) ? catalog.collections : [];
const artworks = Array.isArray(catalog.artworks) ? catalog.artworks : [];
const collectionMap = new Map(collections.map((c) => [c.id, c]));

let count = 0;

// 1. /studio, /create & /books
writeRoute(
  '/books',
  renderHtml(template, {
    title: 'Printable Mandala Coloring Books (True-Vector PDF) — Samaadhiya',
    description:
      'Bring Samaadhiya\'s mindful mandalas to paper. True-vector printable PDF coloring books in Square 8.5×8.5 in and marker-safe A4 Single-Sided editions.',
    pathname: '/books',
  }),
);
count += 1;

writeRoute(
  '/sanctuary',
  renderHtml(template, {
    title: 'Samaadhiya Sanctuary — Optional Supporter Membership',
    description:
      'Core coloring stays 100% free and ad-free. Join Samaadhiya Sanctuary ($6/mo or $39/yr) to unlock printable PDF books, watermark-free 4K wallpapers, and cloud sync.',
    pathname: '/sanctuary',
  }),
);
count += 1;

writeRoute(
  '/studio',
  renderHtml(template, {
    title: 'Free Online Radial Symmetry Studio — Samaadhiya',
    description:
      'Draw your own symmetrical mandalas freely in a calm, ad-free browser canvas with 6 to 24 radial axes, kaleidoscope mirroring, smooth brushwork, and high-res PNG export.',
    pathname: '/studio',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Samaadhiya Freehand Radial Symmetry Studio',
      url: `${SITE_URL}/studio`,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      image: DEFAULT_OG_IMAGE,
    },
  }),
);
writeRoute(
  '/create',
  renderHtml(template, {
    title: 'Custom Mandala Generator — Create & Color Online | Samaadhiya',
    description:
      'Generate your own one-of-a-kind fillable mandala with 6 to 24 radial axes, custom detail levels, and botanical or geometric motifs — free and ad-free.',
    pathname: '/create',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: 'Samaadhiya Custom Mandala Generator',
      url: `${SITE_URL}/create`,
      applicationCategory: 'DesignApplication',
      operatingSystem: 'Any',
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      image: DEFAULT_OG_IMAGE,
    },
  }),
);
count += 2;

// 2. /terms and /privacy
writeRoute(
  '/terms',
  renderHtml(template, {
    title: 'Terms of Use — Samaadhiya',
    description:
      "Simple, transparent terms for using Samaadhiya's free, ad-free mindful mandala coloring library and radial symmetry drawing studio.",
    pathname: '/terms',
  }),
);
writeRoute(
  '/privacy',
  renderHtml(template, {
    title: 'Privacy Policy — Samaadhiya',
    description:
      'How Samaadhiya protects your privacy: zero ad trackers, local-first storage on your device, and optional cloud sync only when you sign in.',
    pathname: '/privacy',
  }),
);
count += 2;

// 3. /collections/:countryId
for (const col of collections) {
  const colArts = artworks.filter((a) => a.collectionId === col.id);
  writeRoute(
    `/collections/${col.id}`,
    renderHtml(template, {
      title: `${col.country} Mandala Collection — Samaadhiya`,
      description: col.culturalNote,
      pathname: `/collections/${col.id}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${col.country} Mandala Collection — ${col.title}`,
        description: col.culturalNote,
        url: `${SITE_URL}/collections/${col.id}`,
        isPartOf: { '@type': 'WebSite', name: 'Samaadhiya', url: SITE_URL },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: colArts.length,
        },
      },
    }),
  );
  count++;
}

// 4. /art/:artworkId
for (const art of artworks) {
  const col = collectionMap.get(art.collectionId);
  const origin = col ? ` from the ${col.title} (${col.country}) collection` : '';
  const description = `Color ${art.title}${origin} — a ${art.complexityTier.toLowerCase()} ${art.symmetryAxes}-fold mandala with ${art.regionCount} fillable regions on Samaadhiya.`;
  writeRoute(
    `/art/${art.id}`,
    renderHtml(template, {
      title: `${art.title} — ${col ? `${col.country} ` : ''}Mandala Coloring | Samaadhiya`,
      description,
      pathname: `/art/${art.id}`,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'VisualArtwork',
        name: art.title,
        artform: 'Mandala',
        artMedium: 'Interactive Digital SVG',
        genre: col ? `${col.title} (${col.country})` : art.category,
        about: col ? `${col.title} (${col.country})` : art.category,
        description,
        url: `${SITE_URL}/art/${art.id}`,
        image: DEFAULT_OG_IMAGE,
        isAccessibleForFree: true,
      },
    }),
  );
  count++;
}

console.log(`Pre-rendered ${count} static HTML route shells in dist/ for instant SEO & social previews.`);
