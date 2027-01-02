import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  Heart,
  Palette,
  Printer,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PRINTABLE_BOOKS,
  getBookArtworks,
  getUnlockedBooks,
  isBookUnlocked,
  type BookFormatId,
  type BookFormatOption,
  type PrintableBook,
} from '../data/booksCatalog';
import { useCatalog } from '../hooks/useCatalog';
import { useEntitlements } from '../hooks/useEntitlements';
import { loadAllSaved } from '../store/persistence';
import { assetUrl } from '../engine/svgColoring';
import { TopUtilityBar } from './TopUtilityBar';
import { Footer } from './Footer';
import { SeoHead } from './SeoHead';
import { LicenseActivateCard } from './LicenseActivateCard';
import { GUMROAD_PRODUCTS } from '../data/entitlements';

const svgCache = new Map<string, Promise<string>>();

function loadSvgText(artworkId: string): Promise<string> {
  let cached = svgCache.get(artworkId);
  if (!cached) {
    cached = fetch(assetUrl(`artworks/${artworkId}.svg`)).then((r) => {
      if (!r.ok) throw new Error('SVG failed to load');
      return r.text();
    });
    svgCache.set(artworkId, cached);
  }
  return cached;
}

/** Renders an artwork SVG sanitized for crisp print preview or book cover emblem */
function VectorPlate({
  artworkId,
  variant = 'paper',
  className = '',
}: {
  artworkId: string;
  variant?: 'paper' | 'cover';
  className?: string;
}) {
  const [svg, setSvg] = useState<string>('');

  useEffect(() => {
    let alive = true;
    loadSvgText(artworkId)
      .then((raw: string) => {
        if (!alive) return;
        const stroke = variant === 'cover' ? '#D4A373' : '#1A1918';
        const fill = variant === 'cover' ? 'none' : '#FFFFFF';
        const cleaned = raw
          .replace(/<svg\b([^>]*)>/i, '<svg$1 width="100%" height="100%">')
          .replace(/fill="[^"]*"/gi, `fill="${fill}"`)
          .replace(/stroke="[^"]*"/gi, `stroke="${stroke}"`);
        setSvg(cleaned);
      })
      .catch(() => {
        if (alive) setSvg('');
      });
    return () => {
      alive = false;
    };
  }, [artworkId, variant]);

  return (
    <div
      className={`pointer-events-none select-none ${className}`}
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}

/** Tactile physical book mockup with subtle spine & gold-embossed mandala emblem */
function BookCoverMockup({
  book,
  large = false,
}: {
  book: PrintableBook;
  large?: boolean;
}) {
  const coverId = book.previewArtworkIds[0] ?? 'anuradhapura-moonstone';
  return (
    <div
      className={`relative mx-auto flex flex-col items-center justify-between overflow-hidden rounded-r-2xl rounded-l-md border border-[#38332E] bg-[#1A1918] text-[#E6E1D6] shadow-[0_24px_50px_-20px_rgba(0,0,0,0.65)] ${
        large ? 'aspect-square w-full max-w-[320px] p-7' : 'aspect-[4/4.6] w-full max-w-[210px] p-5'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-black/55 via-white/10 to-transparent"
      />
      <span className="relative z-10 text-[9px] uppercase tracking-[0.28em] text-[#D4A373]/80">
        Samaadhiya Edition
      </span>
      <div className={`relative z-10 flex items-center justify-center ${large ? 'h-44 w-44' : 'h-28 w-28'}`}>
        <VectorPlate artworkId={coverId} variant="cover" className="h-full w-full opacity-90" />
      </div>
      <div className="relative z-10 text-center">
        <p className={`font-serif leading-tight text-[#E6E1D6] ${large ? 'text-xl' : 'text-base'}`}>
          {book.title}
        </p>
        <p className="mt-1 text-[9px] uppercase tracking-[0.22em] text-[#A39B8F]">{book.subtitle}</p>
      </div>
    </div>
  );
}

/** Print a single crisp free sample page using the browser print dialog */
async function printFreeSample(artworkId: string, title: string, culturalNote?: string) {
  const raw = await loadSvgText(artworkId);
  const printSvg = raw
    .replace(/<svg\b([^>]*)>/i, '<svg$1 style="width:82%;height:auto;max-height:76vh;display:block;margin:0 auto;">')
    .replace(/fill="[^"]*"/gi, 'fill="#FFFFFF"')
    .replace(/stroke="[^"]*"/gi, 'stroke="#1A1918"');

  const win = window.open('', '_blank', 'width=860,height=920');
  if (!win) return;
  win.document.write(`<!doctype html>
<html>
<head>
  <title>${title} — Samaadhiya Free Print Sample</title>
  <style>
    @page { margin: 0.75in; }
    body { margin: 0; background: #fff; color: #1A1918; font-family: Georgia, serif; display: flex; flex-direction: column; min-height: 92vh; align-items: center; justify-content: space-between; text-align: center; }
    .meta { font-family: system-ui, sans-serif; font-size: 11px; color: #6E685F; letter-spacing: 0.08em; }
    h1 { font-size: 20px; font-weight: 400; margin: 12px 0 4px; }
    p { font-family: system-ui, sans-serif; font-size: 12px; color: #6E685F; margin: 0; max-width: 520px; }
  </style>
</head>
<body>
  <div class="meta">SAMAADHIYA · FREE PRINT SAMPLE · SAMAADHIYA.COM</div>
  ${printSvg}
  <div>
    <h1>${title}</h1>
    ${culturalNote ? `<p>${culturalNote}</p>` : ''}
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

export function BooksShopPage() {
  const { artworks, collections } = useCatalog();
  const { entitlements, isSanctuary, hasBookPdfAccess } = useEntitlements();
  const [saved] = useState(() => loadAllSaved());
  const [selectedFormats, setSelectedFormats] = useState<Record<string, BookFormatId>>({
    'complex-mandalas-world': 'square',
  });
  const [previewBook, setPreviewBook] = useState<PrintableBook | null>(null);
  const [previewIndex, setPreviewIndex] = useState(0);

  const artworkMap = useMemo(() => new Map((artworks ?? []).map((a) => [a.id, a])), [artworks]);
  const collectionMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);
  const unlockedBooks = useMemo(() => getUnlockedBooks(entitlements), [entitlements]);

  const flagship = PRINTABLE_BOOKS[0];
  const regionalBooks = PRINTABLE_BOOKS.slice(1);

  const getFormat = (book: PrintableBook): BookFormatOption => {
    const id = selectedFormats[book.id] ?? book.formats[0].id;
    return book.formats.find((f) => f.id === id) ?? book.formats[0];
  };

  useEffect(() => {
    if (!previewBook) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPreviewBook(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [previewBook]);

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <SeoHead
        title="Printable Mandala Coloring Books (True-Vector PDF) — Samaadhiya"
        description="Bring Samaadhiya's mindful mandalas to paper. True-vector printable PDF coloring books in Square 8.5×8.5 in and marker-safe A4 Single-Sided editions."
        pathname="/books"
      />

      <TopUtilityBar />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-20 sm:px-6 sm:pt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeft size={14} />
            <span>Back to Gallery</span>
          </Link>
          {!isSanctuary && (
            <Link
              to="/sanctuary"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs text-muted transition-colors hover:border-accent/40 hover:text-ink"
            >
              <Sparkles size={13} className="text-accent" />
              <span>Or unlock every book with Sanctuary ($6/mo)</span>
            </Link>
          )}
        </div>

        {/* Calm Editorial Hero */}
        <header className="mt-8 max-w-2xl">
          <p className="text-xs uppercase tracking-[0.26em] text-accent">Printable Editions</p>
          <h1 className="mt-2 font-serif text-4xl font-normal leading-tight text-ink sm:text-5xl">
            Bring Samaadhiya to Paper
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-muted sm:text-base">
            Core mandalas, the Blank Canvas, and the Mandala Generator remain free and ad-free online. For evenings away
            from screens — or to unlock all 53 Intricate &amp; Deep Focus collector plates — our true-vector editions
            directly sustain this quiet, independent space.
          </p>
        </header>

        {/* Unlocked E-Books Shelf (shown whenever user has Sanctuary or a verified Book License) */}
        {unlockedBooks.length > 0 && (
          <section
            aria-label="Your unlocked e-books"
            className="mt-10 rounded-[2rem] border border-accent/35 bg-accent-soft/45 p-6 sm:p-8"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.22em] text-accent">
                  <Check size={13} />
                  <span>{isSanctuary ? 'Sanctuary Library · All Books Unlocked' : 'Your Unlocked E-Books'}</span>
                </p>
                <h2 className="mt-1 font-serif text-2xl font-normal text-ink sm:text-3xl">
                  Ready to Color Online
                </h2>
              </div>
              {isSanctuary || unlockedBooks.some((b) => hasBookPdfAccess(b.id)) ? (
                <a
                  href="https://app.gumroad.com/library"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs text-muted transition-colors hover:border-accent/40 hover:text-ink"
                >
                  <Download size={13} className="text-accent" />
                  <span>Download PDFs in Gumroad Library</span>
                  <ExternalLink size={11} />
                </a>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs text-muted">
                  <Printer size={13} className="text-accent" />
                  <span>Online Edition · Printable PDFs available below</span>
                </span>
              )}
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {unlockedBooks.map((book) => {
                const plates = artworks ? getBookArtworks(book, artworks) : [];
                const total = plates.length || book.artworkCount;
                const colored = plates.filter((a) => saved[a.id] && Object.keys(saved[a.id].fills).length > 0).length;
                return (
                  <div
                    key={book.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-4"
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] uppercase tracking-[0.18em] text-accent">{book.subtitle}</p>
                      <h3 className="mt-0.5 truncate font-serif text-xl font-normal text-ink">{book.title}</h3>
                      <p className="mt-1 text-xs text-muted">
                        {colored} of {total} plates started
                      </p>
                    </div>
                    <Link
                      to={`/books/${book.id}/read`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-accent px-4 py-2.5 text-xs font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
                    >
                      <Palette size={14} />
                      <span>Open</span>
                    </Link>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Flagship Complete Edition */}
        {(() => {
          const fmt = getFormat(flagship);
          const flagshipUnlocked = isBookUnlocked(flagship.id, entitlements);
          const flagshipHasPdf = hasBookPdfAccess(flagship.id);
          return (
            <section
              aria-label="Flagship printable coloring book"
              className="mt-10 grid items-center gap-8 rounded-[2.25rem] border border-line bg-surface p-6 sm:p-10 lg:grid-cols-[340px_1fr]"
            >
              <BookCoverMockup book={flagship} large />

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-accent-soft px-3 py-1 text-[11px] font-medium uppercase tracking-[0.18em] text-accent">
                    {flagshipUnlocked ? 'Unlocked · Flagship Volume' : 'Flagship Volume'}
                  </span>
                  <span className="text-xs text-muted">
                    {flagship.artworkCount} true-vector plates · {flagship.tiers}
                  </span>
                </div>

                <h2 className="mt-3 font-serif text-3xl font-normal text-ink sm:text-4xl">{flagship.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">{flagship.description}</p>

                {/* Edition selector */}
                <div className="mt-6">
                  <span className="text-xs uppercase tracking-[0.2em] text-faint">Choose your edition</span>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    {flagship.formats.map((opt) => {
                      const active = fmt.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedFormats((prev) => ({ ...prev, [flagship.id]: opt.id }))}
                          className={`flex flex-col items-start rounded-2xl border p-3.5 text-left transition-colors ${
                            active
                              ? 'border-accent bg-accent-soft/70 text-ink'
                              : 'border-line bg-bg/60 text-muted hover:border-muted/40 hover:text-ink'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
                              {opt.access === 'online' ? (
                                <Palette size={13} className="text-accent" />
                              ) : (
                                <Download size={13} className="text-accent" />
                              )}
                              {opt.label}
                            </span>
                            <span className="font-serif text-base text-accent">${opt.priceUsd}</span>
                          </div>
                          <span className="mt-1 text-[11px] leading-snug text-muted">{opt.spec}</span>
                          {opt.badge && (
                            <span className="mt-2 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] text-accent">
                              {opt.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  {flagshipUnlocked ? (
                    <>
                      <Link
                        to={`/books/${flagship.id}/read`}
                        className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
                      >
                        <Palette size={16} />
                        <span>Open E-Book · {flagship.artworkCount} Plates</span>
                      </Link>
                      {flagship.gumroadUrl && fmt.access === 'pdf' && (
                        <a
                          href={flagship.gumroadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full border border-accent/50 bg-accent-soft/70 px-5 py-3 text-sm font-medium text-ink transition-colors hover:border-accent"
                        >
                          <Download size={15} className="text-accent" />
                          <span>Buy {fmt.shortLabel} · ${fmt.priceUsd}</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                      {flagshipHasPdf && (
                        <a
                          href="https://app.gumroad.com/library"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-5 py-3 text-sm text-ink transition-colors hover:bg-bg"
                        >
                          <Download size={15} />
                          <span>PDF Downloads</span>
                          <ExternalLink size={12} />
                        </a>
                      )}
                    </>
                  ) : (
                    <>
                      {flagship.gumroadUrl && (
                        <a
                          href={flagship.gumroadUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
                        >
                          <BookOpen size={16} />
                          <span>Get {fmt.shortLabel} · ${fmt.priceUsd}</span>
                          <ExternalLink size={14} />
                        </a>
                      )}
                      <Link
                        to={`/books/${flagship.id}/read`}
                        className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-5 py-3 text-sm text-ink transition-colors hover:bg-bg"
                      >
                        <Palette size={16} />
                        <span>Browse Plates</span>
                      </Link>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setPreviewBook(flagship);
                      setPreviewIndex(0);
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-surface-2 px-5 py-3 text-sm text-ink transition-colors hover:bg-bg"
                  >
                    <Eye size={16} />
                    <span>Look Inside</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const art = artworkMap.get('anuradhapura-moonstone');
                      const col = art ? collectionMap.get(art.collectionId) : undefined;
                      void printFreeSample(
                        'anuradhapura-moonstone',
                        art?.title ?? 'Anuradhapura Moonstone',
                        col?.culturalNote,
                      );
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-line px-4 py-3 text-xs text-muted transition-colors hover:border-muted/50 hover:text-ink"
                  >
                    <Printer size={14} />
                    <span>Free 1-Page Sample</span>
                  </button>
                </div>

                <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-faint">
                  {fmt.access === 'online' ? (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <Check size={13} className="text-accent" /> Instant license key by email
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Check size={13} className="text-accent" /> Unlocks all 53 plates online
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Check size={13} className="text-accent" /> Online only (upgrade to PDF anytime)
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5">
                        <Check size={13} className="text-accent" /> Instant true-vector PDF + online key
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Check size={13} className="text-accent" /> Unlimited personal reprints
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Check size={13} className="text-accent" /> Zero DRM or watermarks
                      </span>
                    </>
                  )}
                </div>
              </div>
            </section>
          );
        })()}

        {/* Post-Purchase Gumroad License Key Activation */}
        <div className="mt-10">
          <LicenseActivateCard
            preferredProductId={GUMROAD_PRODUCTS.flagshipBook.productId}
            heading="Already purchased an E-Book or Sanctuary on Gumroad?"
            subheading="Paste your Gumroad License Key below to unlock all 53 Intricate & Deep Focus plates for online coloring on this device."
          />
        </div>

        {/* Regional Folios */}
        <section className="mt-16" aria-label="Regional mandala folios">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-muted">Regional Folios</p>
              <h2 className="mt-1 font-serif text-3xl font-normal text-ink">Cultural Mini-Editions</h2>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-muted">
              Focused single-region volumes calibrated for colored pencils and fine-tip pens. Preview sample plates
              inside or print a free page while we prepare each regional edition.
            </p>
          </div>

          <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {regionalBooks.map((book) => {
              const fmt = getFormat(book);
              return (
                <article
                  key={book.id}
                  className="flex flex-col justify-between rounded-3xl border border-line bg-surface p-5 transition-colors hover:border-muted/40"
                >
                  <div>
                    <BookCoverMockup book={book} />
                    <div className="mt-5">
                      <p className="text-[11px] uppercase tracking-[0.18em] text-accent">{book.subtitle}</p>
                      <h3 className="mt-1 font-serif text-2xl font-normal text-ink">{book.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-muted">{book.tagline}</p>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-1">
                      {book.formats.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedFormats((prev) => ({ ...prev, [book.id]: opt.id }))}
                          className={`rounded-xl px-1.5 py-1.5 text-[10px] transition-colors ${
                            fmt.id === opt.id
                              ? 'bg-accent-soft font-medium text-accent'
                              : 'bg-bg/70 text-muted hover:text-ink'
                          }`}
                        >
                          {opt.shortLabel}
                          <span className="block font-serif text-xs">${opt.priceUsd}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2 border-t border-line pt-4">
                    {isBookUnlocked(book.id, entitlements) ? (
                      <Link
                        to={`/books/${book.id}/read`}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-accent px-3 py-2 text-xs font-medium text-[#1A1918] transition-transform hover:scale-[1.01]"
                      >
                        <Palette size={13} />
                        <span>Open E-Book</span>
                      </Link>
                    ) : book.gumroadUrl ? (
                      <a
                        href={book.gumroadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full bg-ink px-3 py-2 text-xs font-medium text-bg transition-opacity hover:opacity-90"
                      >
                        <span>Get · ${fmt.priceUsd}</span>
                        <ExternalLink size={12} />
                      </a>
                    ) : (
                      <span className="inline-flex flex-1 items-center justify-center rounded-full bg-surface-2 px-3 py-2 text-[11px] text-muted">
                        Coming soon
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewBook(book);
                        setPreviewIndex(0);
                      }}
                      aria-label={`Look inside ${book.title}`}
                      className="inline-flex items-center justify-center gap-1 rounded-full bg-surface-2 px-3 py-2 text-xs text-ink transition-colors hover:bg-bg"
                    >
                      <Eye size={14} />
                      <span>Preview</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Quiet Print Guide & Ad-Free Promise */}
        <section className="mt-16 grid gap-5 rounded-3xl border border-line bg-surface/60 p-6 sm:grid-cols-3 sm:p-8">
          <div>
            <Printer size={18} className="text-accent" />
            <h3 className="mt-3 font-serif text-xl text-ink">Paper &amp; Printing Tips</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              For colored pencils or gel pens, 120–160 gsm matte paper gives a warm tooth. For alcohol markers or
              watercolor wash, choose the A4 Single-Sided edition on 180 gsm+ cardstock.
            </p>
          </div>
          <div>
            <ShieldCheck size={18} className="text-accent" />
            <h3 className="mt-3 font-serif text-xl text-ink">True-Vector Crispness</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Unlike scanned raster coloring books, every Samaadhiya PDF stores pure vector paths. Print at A5, Square,
              A4, or poster size with zero pixelation.
            </p>
          </div>
          <div>
            <Heart size={18} className="text-accent" />
            <h3 className="mt-3 font-serif text-xl text-ink">Sustaining an Ad-Free Space</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              We never show banner ads, pop-ups, or countdown timers. Optional printable editions fund hosting and new
              cultural collections for everyone online.
            </p>
          </div>
        </section>
      </main>

      <Footer />

      {/* Interactive "Look Inside" White-Paper Spread Preview Modal */}
      {previewBook && (() => {
        const ids = previewBook.previewArtworkIds;
        const activeId = ids[previewIndex % ids.length];
        const art = artworkMap.get(activeId);
        const col = art ? collectionMap.get(art.collectionId) : undefined;
        const fmt = getFormat(previewBook);
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) setPreviewBook(null);
            }}
            role="dialog"
            aria-modal="true"
            aria-label={`Look inside ${previewBook.title}`}
          >
            <div className="glass fade-up flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Look Inside · Print Preview</p>
                  <h2 className="font-serif text-2xl text-ink">{previewBook.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewBook(null)}
                  aria-label="Close preview"
                  className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="mt-4 flex flex-col items-center justify-between rounded-2xl bg-[#FFFFFF] p-6 text-[#1A1918] shadow-inner sm:p-8">
                <div className="aspect-square w-full max-w-[330px]">
                  <VectorPlate artworkId={activeId} variant="paper" className="h-full w-full" />
                </div>
                <div className="mt-4 text-center">
                  <p className="font-serif text-lg text-[#1A1918]">{art?.title ?? activeId}</p>
                  <p className="mt-0.5 text-[11px] text-[#6E685F]">
                    {col ? `${col.country} · ` : ''}
                    {art ? `${art.symmetryAxes}-fold · ${art.regionCount} regions` : 'True-vector plate'}
                  </p>
                  {col?.culturalNote && (
                    <p className="mx-auto mt-1 max-w-md text-[11px] leading-relaxed text-[#6E685F]">
                      {col.culturalNote}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((i) => (i - 1 + ids.length) % ids.length)}
                    aria-label="Previous sample page"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-ink transition-colors hover:bg-bg"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <span className="text-xs text-muted">
                    Plate {(previewIndex % ids.length) + 1} of {ids.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewIndex((i) => (i + 1) % ids.length)}
                    aria-label="Next sample page"
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-2 text-ink transition-colors hover:bg-bg"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void printFreeSample(activeId, art?.title ?? activeId, col?.culturalNote)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-2 text-xs text-ink transition-colors hover:bg-bg"
                  >
                    <Printer size={13} />
                    <span>Print Sample</span>
                  </button>
                  {previewBook.gumroadUrl && (
                    <a
                      href={previewBook.gumroadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-[#1A1918]"
                    >
                      <span>Get {fmt.shortLabel} · ${fmt.priceUsd}</span>
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
