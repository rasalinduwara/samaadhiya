import type { FillState } from '../types';

const SVG_NS = 'http://www.w3.org/2000/svg';
const svgCache = new Map<string, Promise<string>>();

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`;
}

/** Fetches (and caches) the raw SVG markup for an artwork file. */
export function fetchArtworkSvg(file: string): Promise<string> {
  let p = svgCache.get(file);
  if (!p) {
    p = fetch(assetUrl(file)).then((r) => {
      if (!r.ok) throw new Error(`Failed to load ${file}`);
      return r.text();
    });
    p.catch(() => svgCache.delete(file));
    svgCache.set(file, p);
  }
  return p;
}

export interface ParsedArtwork {
  svg: SVGSVGElement;
  regions: Map<string, SVGElement>;
  groups: Map<string, string[]>;
}

/** Parses SVG markup into a live, inline-able element with region & symmetry indexes. */
export function parseArtworkSvg(markup: string): ParsedArtwork {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const svg = document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
  svg.querySelectorAll('style').forEach((s) => s.remove());
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.setAttribute('class', 'mandala-svg');
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  const regions = new Map<string, SVGElement>();
  const groups = new Map<string, string[]>();
  svg.querySelectorAll<SVGElement>('[data-region-id]').forEach((el) => {
    const id = el.getAttribute('data-region-id')!;
    regions.set(id, el);
    const g = el.getAttribute('data-sym-group');
    if (g) {
      const list = groups.get(g);
      if (list) list.push(id);
      else groups.set(g, [id]);
    }
  });
  return { svg, regions, groups };
}

export interface RenderColors {
  background: string;
  line: string;
  unfilled: string;
}

/** Builds a standalone SVG string with explicit fills, ready for <img> or rasterizing. */
export function buildStaticSvg(
  markup: string,
  fills: FillState,
  colors: RenderColors,
  opts: { blank?: boolean; size?: number; padding?: number } = {},
): string {
  const doc = new DOMParser().parseFromString(markup, 'image/svg+xml');
  const svg = doc.documentElement;
  svg.querySelectorAll('style').forEach((s) => s.remove());
  const pad = opts.padding ?? 0;
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${1000 + pad * 2} ${1000 + pad * 2}`);
  if (opts.size) {
    svg.setAttribute('width', String(opts.size));
    svg.setAttribute('height', String(opts.size));
  }
  if (colors.background !== 'transparent') {
    const rect = doc.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('x', String(-pad));
    rect.setAttribute('y', String(-pad));
    rect.setAttribute('width', String(1000 + pad * 2));
    rect.setAttribute('height', String(1000 + pad * 2));
    rect.setAttribute('fill', colors.background);
    svg.insertBefore(rect, svg.firstChild);
  }
  svg.querySelectorAll('[data-region-id]').forEach((el) => {
    const id = el.getAttribute('data-region-id')!;
    el.setAttribute('fill', opts.blank ? colors.unfilled : (fills[id] ?? colors.unfilled));
    el.setAttribute('stroke', colors.line);
    el.setAttribute('stroke-width', '1.4');
    el.setAttribute('stroke-linejoin', 'round');
  });
  return new XMLSerializer().serializeToString(svg);
}

export function svgToObjectUrl(svgString: string): string {
  return URL.createObjectURL(new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' }));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image failed to load'));
    img.src = src;
  });
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encoding failed'))), 'image/png');
  });
}

/** Draws an understated samaadhiya.com signature in the bottom-right corner of an exported canvas. */
export function drawCornerSignature(ctx: CanvasRenderingContext2D, size: number, lightBg: boolean): void {
  ctx.save();
  ctx.font = `500 ${Math.round(size * 0.014)}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = lightBg ? 'rgba(44, 41, 38, 0.36)' : 'rgba(230, 225, 214, 0.36)';
  ctx.fillText('samaadhiya.com', size - Math.round(size * 0.028), size - Math.round(size * 0.022));
  ctx.restore();
}

/** Rasterizes an SVG string onto an offscreen canvas and returns a PNG blob. */
export async function svgToPng(
  svgString: string,
  size: number,
  opts: { watermark?: boolean; lightBg?: boolean } = {},
): Promise<Blob> {
  const url = svgToObjectUrl(svgString);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unsupported');
    ctx.drawImage(img, 0, 0, size, size);
    if (opts.watermark) {
      drawCornerSignature(ctx, size, Boolean(opts.lightBg));
    }
    return await canvasToBlob(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Shares via Web Share API (mobile), copies to clipboard (desktop), or downloads as fallback. */
export async function shareOrCopyImage(
  blob: Blob,
  filename: string,
  title: string,
): Promise<'shared' | 'copied' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' });
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const canShareFiles =
        typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
      if (canShareFiles) {
        await navigator.share({ title, text: `${title} — colored on samaadhiya.com`, files: [file] });
        return 'shared';
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return 'shared';
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof ClipboardItem !== 'undefined') {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      return 'copied';
    } catch {
      /* fall through to download */
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Opens the browser print dialog with a single centered image on a blank page. */
export async function printImage(blob: Blob, title: string): Promise<void> {
  const dataUrl = await blobToDataUrl(blob);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  if (!doc) return;
  doc.open();
  doc.write(
    `<!doctype html><html><head><title>${title}</title><style>@page{margin:12mm}html,body{margin:0;height:100%;background:#fff}` +
      `body{display:flex;align-items:center;justify-content:center}img{max-width:100%;max-height:100vh;object-fit:contain}</style></head>` +
      `<body><img src="${dataUrl}" alt=""></body></html>`,
  );
  doc.close();
  const img = doc.querySelector('img');
  const go = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1500);
  };
  if (img && !img.complete) img.onload = go;
  else go();
}

/** Reads the current theme tokens from CSS variables. */
export function readThemeColors(): RenderColors {
  const cs = getComputedStyle(document.documentElement);
  return {
    background: cs.getPropertyValue('--bg').trim() || '#1A1918',
    line: cs.getPropertyValue('--line-color').trim() || '#E6E1D6',
    unfilled: cs.getPropertyValue('--canvas-bg').trim() || '#22201E',
  };
}

export const PRINT_COLORS: RenderColors = { background: '#FFFFFF', line: '#2C2926', unfilled: '#FFFFFF' };
