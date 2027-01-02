import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  Palette,
  Sparkles,
} from 'lucide-react';
import {
  PRINTABLE_BOOKS,
  getBookArtworks,
  isBookUnlocked,
} from '../data/booksCatalog';
import { GUMROAD_PRODUCTS } from '../data/entitlements';
import { useCatalog } from '../hooks/useCatalog';
import { useEntitlements } from '../hooks/useEntitlements';
import { loadAllSaved } from '../store/persistence';
import { ArtworkThumb } from './ArtworkThumb';
import { TopUtilityBar } from './TopUtilityBar';
import { Footer } from './Footer';
import { LogoMark } from './Logo';
import { SeoHead } from './SeoHead';
import { LicenseActivateCard } from './LicenseActivateCard';

export function DigitalBookReader() {
  const { bookId } = useParams<{ bookId: string }>();
  const { artworks, collections } = useCatalog();
  const { entitlements, isSanctuary, isArtworkUnlocked, hasBookPdfAccess } = useEntitlements();
  const [saved] = useState(() => loadAllSaved());
  const [countryFilter, setCountryFilter] = useState<string>('all');

  const book = PRINTABLE_BOOKS.find((b) => b.id === bookId);

  const collectionMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);
  const bookPlates = useMemo(
    () => (book && artworks ? getBookArtworks(book, artworks) : []),
    [book, artworks],
  );

  const visiblePlates = useMemo(() => {
    if (countryFilter === 'all') return bookPlates;
    return bookPlates.filter((a) => a.collectionId === countryFilter);
  }, [bookPlates, countryFilter]);

  const coloredPlates = useMemo(
    () => bookPlates.filter((a) => saved[a.id] && Object.keys(saved[a.id].fills).length > 0).length,
    [bookPlates, saved],
  );

  const nextPlate = useMemo(() => {
    if (!bookPlates.length) return undefined;
    // Prefer an in-progress plate first, then the first uncolored plate, else plate 1
    const inProgress = bookPlates.find((a) => {
      const f = saved[a.id]?.fills;
      if (!f) return false;
      const count = Object.keys(f).length;
      return count > 0 && count < a.regionCount;
    });
    if (inProgress) return inProgress;
    const unstarted = bookPlates.find((a) => !saved[a.id] || Object.keys(saved[a.id].fills).length === 0);
    return unstarted ?? bookPlates[0];
  }, [bookPlates, saved]);

  if (!book) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-bg px-6 text-center text-ink">
        <SeoHead
          title="Book Not Found — Samaadhiya"
          description="This mandala coloring book could not be found. Return to Samaadhiya Print Books to browse our collection."
          pathname={`/books/${bookId ?? ''}/read`}
        />
        <LogoMark size={56} className="opacity-60" />
        <h1 className="font-serif text-3xl font-normal text-ink">Book not found</h1>
        <p className="max-w-sm text-xs text-muted">
          The coloring book you’re looking for doesn’t exist in our archive.
        </p>
        <Link
          to="/books"
          className="rounded-full bg-surface px-5 py-2.5 text-sm text-ink transition-colors hover:bg-surface-2"
        >
          Return to Print Books
        </Link>
      </div>
    );
  }

  const unlocked = isBookUnlocked(book.id, entitlements);
  const hasPdf = hasBookPdfAccess(book.id);
  const freeSampleCount = useMemo(
    () => bookPlates.filter((a) => isArtworkUnlocked(a)).length,
    [bookPlates, isArtworkUnlocked],
  );
  const plateTotal = bookPlates.length || book.artworkCount;
  const progressPct = plateTotal > 0 ? Math.round((coloredPlates / plateTotal) * 100) : 0;
  const onlineFormat = book.formats[0];

  const scrollToActivate = () => {
    document.getElementById('activate')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <SeoHead
        title={`${book.title} — Digital Coloring Book | Samaadhiya`}
        description={`Color ${book.title} online plate-by-plate inside Samaadhiya.`}
        pathname={`/books/${book.id}/read`}
      />

      <TopUtilityBar />

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-20 sm:px-6 sm:pt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/books"
            className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeft size={14} />
            <span>Back to Print Books</span>
          </Link>

          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs ${
              unlocked
                ? 'border border-accent/40 bg-accent-soft text-accent'
                : 'border border-line bg-surface text-muted'
            }`}
          >
            {unlocked ? (
              <>
                {isSanctuary ? <Sparkles size={13} /> : <Check size={13} />}
                <span>
                  {isSanctuary
                    ? 'Unlocked via Sanctuary'
                    : hasPdf
                      ? 'Unlocked · Printable PDF Edition'
                      : 'Unlocked · Online E-Book'}
                </span>
              </>
            ) : (
              <>
                <BookOpen size={13} className="text-accent" />
                <span>
                  Preview · {freeSampleCount} Free {freeSampleCount === 1 ? 'Plate' : 'Plates'} Included
                </span>
              </>
            )}
          </span>
        </div>

        {/* Book Header Card */}
        <section className="mt-8 rounded-[2.25rem] border border-line bg-surface p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs uppercase tracking-[0.24em] text-accent">{book.subtitle}</p>
              <h1 className="mt-1.5 font-serif text-3xl font-normal text-ink sm:text-4xl">{book.title}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted">{book.description}</p>

              {/* Calm Progress Bar */}
              <div className="mt-5 max-w-md">
                <div className="flex items-center justify-between text-xs text-muted">
                  <span>
                    {coloredPlates} of {plateTotal} plates started
                  </span>
                  <span className="tabular-nums text-faint">{progressPct}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-bg">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Primary Actions */}
            <div className="flex flex-wrap items-center gap-3 lg:flex-col lg:items-stretch">
              {unlocked && nextPlate ? (
                <>
                  <Link
                    to={`/art/${nextPlate.id}`}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
                  >
                    <Palette size={16} />
                    <span>{coloredPlates > 0 ? 'Continue Coloring' : 'Start Plate 01'}</span>
                  </Link>
                  {hasPdf ? (
                    <a
                      href="https://app.gumroad.com/library"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-bg/60 px-5 py-2.5 text-xs text-muted transition-colors hover:border-accent/40 hover:text-ink"
                    >
                      <Download size={13} className="text-accent" />
                      <span>Download PDF from Gumroad Library</span>
                      <ExternalLink size={12} />
                    </a>
                  ) : (
                    <Link
                      to="/books"
                      className="inline-flex items-center justify-center gap-2 rounded-full border border-accent/40 bg-accent-soft/60 px-5 py-2.5 text-xs text-ink transition-colors hover:border-accent"
                    >
                      <Download size={13} className="text-accent" />
                      <span>Buy Printable PDF Edition ($16+)</span>
                    </Link>
                  )}
                </>
              ) : (
                <>
                  {book.gumroadUrl && (
                    <a
                      href={book.gumroadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
                    >
                      <BookOpen size={16} />
                      <span>Unlock All {plateTotal} Plates · ${onlineFormat.priceUsd}+</span>
                      <ExternalLink size={13} />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={scrollToActivate}
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-surface-2 px-5 py-2.5 text-xs text-ink transition-colors hover:bg-bg"
                  >
                    <KeyRound size={14} className="text-accent" />
                    <span>Already purchased? Enter License Key</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Country Filter Pills (for multi-country editions) */}
        {book.collectionIds.length > 1 && (
          <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter plates by country">
            <button
              type="button"
              onClick={() => setCountryFilter('all')}
              aria-pressed={countryFilter === 'all'}
              className={`rounded-full px-4 py-1.5 text-xs transition-colors ${
                countryFilter === 'all'
                  ? 'bg-ink text-bg'
                  : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
              }`}
            >
              All ({bookPlates.length})
            </button>
            {book.collectionIds.map((cid) => {
              const col = collectionMap.get(cid);
              const count = bookPlates.filter((a) => a.collectionId === cid).length;
              if (!count) return null;
              return (
                <button
                  key={cid}
                  type="button"
                  onClick={() => setCountryFilter(cid)}
                  aria-pressed={countryFilter === cid}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs transition-colors ${
                    countryFilter === cid
                      ? 'bg-ink text-bg'
                      : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  {col && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: col.accentColor }}
                      aria-hidden="true"
                    />
                  )}
                  <span>
                    {col?.country ?? cid} ({count})
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Plates Grid */}
        <section className="mt-6" aria-label="Book plates">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {visiblePlates.map((art) => {
              const globalIndex = bookPlates.findIndex((p) => p.id === art.id);
              const col = collectionMap.get(art.collectionId);
              const artSaved = saved[art.id];
              const pct = artSaved
                ? Math.min(100, Math.round((Object.keys(artSaved.fills).length / Math.max(1, art.regionCount)) * 100))
                : 0;
              const isLockedInReader = !unlocked && !isArtworkUnlocked(art);

              const cardInner = (
                <>
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-faint">
                    <span>Plate {String(globalIndex + 1).padStart(2, '0')}</span>
                    {isLockedInReader ? (
                      <span className="inline-flex items-center gap-1 text-accent">
                        <Lock size={10} /> Locked
                      </span>
                    ) : pct > 0 ? (
                      <span className="text-accent">{pct >= 100 ? 'Complete' : `${pct}%`}</span>
                    ) : !unlocked ? (
                      <span className="text-accent">Free</span>
                    ) : null}
                  </div>
                  <div className={`mt-2 aspect-square w-full ${isLockedInReader ? 'opacity-65' : ''}`}>
                    <ArtworkThumb artwork={art} collection={col} fills={artSaved?.fills} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 text-left">
                      <p className="truncate font-serif text-base text-ink">{art.title}</p>
                      <p className="truncate text-[11px] text-muted">
                        {col?.country ?? art.collectionId} · {art.symmetryAxes}-fold
                      </p>
                    </div>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-bg/70 text-muted transition-colors group-hover:bg-accent group-hover:text-[#1A1918]">
                      {isLockedInReader ? <Lock size={13} /> : <Palette size={14} />}
                    </span>
                  </div>
                </>
              );

              if (isLockedInReader) {
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={scrollToActivate}
                    className="group flex flex-col rounded-3xl border border-line bg-surface p-3.5 text-left transition-colors hover:border-accent/40 hover:bg-surface-2"
                  >
                    {cardInner}
                  </button>
                );
              }

              return (
                <Link
                  key={art.id}
                  to={`/art/${art.id}`}
                  className="group flex flex-col rounded-3xl border border-line bg-surface p-3.5 transition-colors hover:border-accent/40 hover:bg-surface-2"
                >
                  {cardInner}
                </Link>
              );
            })}
          </div>
        </section>

        {/* Inline Gumroad License Key Activation when not yet unlocked */}
        {!unlocked && (
          <div className="mt-12">
            <LicenseActivateCard
              preferredProductId={GUMROAD_PRODUCTS.flagshipBook.productId}
              heading="Unlock this E-Book with your Gumroad License Key"
              subheading="Paste your license key from your Gumroad receipt email to immediately unlock all plates on this device."
            />
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
