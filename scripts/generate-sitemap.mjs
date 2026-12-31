import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const catalogPath = resolve(rootDir, 'public/artworks/catalog.json');
const sitemapPath = resolve(rootDir, 'public/sitemap.xml');

const SITE_URL = 'https://samaadhiya.com';
const today = new Date().toISOString().slice(0, 10);

function escapeXml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildUrlEntry({ loc, changefreq, priority }) {
  return [
    '  <url>',
    `    <loc>${escapeXml(loc)}</loc>`,
    `    <lastmod>${today}</lastmod>`,
    `    <changefreq>${changefreq}</changefreq>`,
    `    <priority>${priority}</priority>`,
    '  </url>',
  ].join('\n');
}

const raw = readFileSync(catalogPath, 'utf8');
const catalog = JSON.parse(raw);

const collections = Array.isArray(catalog.collections) ? catalog.collections : [];
const artworks = Array.isArray(catalog.artworks) ? catalog.artworks : [];

const entries = [
  { loc: `${SITE_URL}/`, changefreq: 'weekly', priority: '1.0' },
  { loc: `${SITE_URL}/studio`, changefreq: 'monthly', priority: '0.9' },
  { loc: `${SITE_URL}/create`, changefreq: 'monthly', priority: '0.9' },
  { loc: `${SITE_URL}/books`, changefreq: 'weekly', priority: '0.8' },
  { loc: `${SITE_URL}/sanctuary`, changefreq: 'monthly', priority: '0.7' },
  ...collections.map((col) => ({
    loc: `${SITE_URL}/collections/${encodeURIComponent(col.id)}`,
    changefreq: 'weekly',
    priority: '0.8',
  })),
  ...artworks.map((art) => ({
    loc: `${SITE_URL}/art/${encodeURIComponent(art.id)}`,
    changefreq: 'monthly',
    priority: '0.7',
  })),
  { loc: `${SITE_URL}/terms`, changefreq: 'yearly', priority: '0.3' },
  { loc: `${SITE_URL}/privacy`, changefreq: 'yearly', priority: '0.3' },
];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(buildUrlEntry),
  '</urlset>',
  '',
].join('\n');

writeFileSync(sitemapPath, xml, 'utf8');
console.log(
  `Generated public/sitemap.xml (${entries.length} URLs: 4 static, ${collections.length} collections, ${artworks.length} artworks).`,
);
