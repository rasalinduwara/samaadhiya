import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Brush, Clock, Compass, Feather, Globe, Heart, Lock, Moon, Music, Sparkles, Wand2 } from 'lucide-react';
import type { ArtworkMeta, Tier, WorldCollection } from '../types';
import { TIER_INFO, TIER_ORDER } from '../types';
import { getArtworkDetail } from '../constants/artworkDetails';
import { buildCollectionJsonLd, getArtworkAccessibleLabel } from '../constants/seo';
import { ambientRain } from '../engine/audioEngine';
import { pickDailyMandala, useCatalog } from '../hooks/useCatalog';
import { useEntitlements } from '../hooks/useEntitlements';
import { useAdminConfig } from '../lib/adminConfig';
import { loadAllSaved, type SavedArt } from '../store/persistence';
import { useStudioStore } from '../store/useStudioStore';
import { TopUtilityBar } from './TopUtilityBar';
import { ArtworkThumb } from './ArtworkThumb';
import { LogoMark } from './Logo';
import { Footer } from './Footer';
import { SeoHead } from './SeoHead';

type TierFilter = 'all' | Tier;

function progressOf(art: ArtworkMeta, saved?: SavedArt): number {
  if (!saved) return 0;
  return Math.min(100, Math.round((Object.keys(saved.fills).length / Math.max(1, art.regionCount)) * 100));
}

function Pill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`shrink-0 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
        active ? 'bg-ink text-bg' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function ProgressBadge({ value }: { value: number }) {
  if (value <= 0) return null;
  return (
    <span className="glass absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs tabular-nums text-ink">
      {value >= 100 ? 'Complete' : `${value}%`}
    </span>
  );
}

function ArtworkCard({
  art,
  collection,
  saved,
  locked,
  index,
}: {
  art: ArtworkMeta;
  collection?: WorldCollection;
  saved?: SavedArt;
  locked?: boolean;
  index: number;
}) {
  const progress = progressOf(art, saved);
  const detail = getArtworkDetail(art.id, art.category, art.collectionId);
  const label = getArtworkAccessibleLabel(art, collection);
  return (
    <Link
      to={`/art/${art.id}`}
      aria-label={`Color ${label}`}
      className="group fade-up flex flex-col overflow-hidden rounded-3xl bg-surface text-left transition-all duration-300 hover:-translate-y-0.5 hover:bg-surface-2"
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <div className="relative aspect-square p-5">
        <ArtworkThumb
          artwork={art}
          collection={collection}
          fills={saved?.fills}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {collection && (
          <span className="glass absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] text-ink">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: collection.accentColor }} aria-hidden="true" />
            {collection.country}
          </span>
        )}
        <ProgressBadge value={progress} />
        {locked && (
          <span
            title="Sanctuary Preview — unlock with Sanctuary or an E-Book to color"
            className="glass absolute right-3 top-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium text-accent"
          >
            <Lock size={10} />
            <span>Preview</span>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col justify-between gap-2 px-5 pb-5">
        <div className="min-w-0">
          <h3 className="truncate font-serif text-xl leading-tight text-ink">{art.title}</h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">{detail.description}</p>
        </div>
        <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-faint">
          <span>
            {art.complexityTier} · {art.regionCount}
          </span>
          <span className="flex shrink-0 items-center gap-1">
            <Clock size={11} />
            {TIER_INFO[art.tier].time}
          </span>
        </div>
      </div>
    </Link>
  );
}

export function GalleryView({ countryId }: { countryId?: string } = {}) {
  const { artworks, collections, error } = useCatalog();
  const { isArtworkUnlocked } = useEntitlements();
  const [tier, setTier] = useState<TierFilter>('all');
  const [onlyMine, setOnlyMine] = useState(false);
  const syncVersion = useStudioStore((s) => s.syncVersion);
  const saved = useMemo(() => {
    void syncVersion;
    return loadAllSaved();
  }, [syncVersion]);

  // Reset "My Works" sub-filter when switching into a country route
  useEffect(() => {
    if (countryId) setOnlyMine(false);
  }, [countryId]);

  const collectionMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);
  const activeCollection = countryId ? collectionMap.get(countryId) : undefined;
  const isCollectionPage = Boolean(countryId);
  const missingCollection = isCollectionPage && artworks !== null && !activeCollection;

  const { dailyOverride } = useAdminConfig();
  const daily = useMemo(
    () => (artworks ? pickDailyMandala(artworks, new Date(), dailyOverride) : undefined),
    [artworks, dailyOverride],
  );
  const dailyCollection = daily ? collectionMap.get(daily.collectionId) : undefined;
  const dailyDetail = useMemo(
    () => (daily ? getArtworkDetail(daily.id, daily.category, daily.collectionId) : undefined),
    [daily],
  );
  const hasSaved = Object.keys(saved).length > 0;

  useEffect(() => {
    ambientRain.setScene('gentle-rain', 'gallery');
  }, []);

  const collectionArtworks = useMemo(() => {
    if (!artworks) return [];
    if (!countryId) return artworks;
    return artworks.filter((a) => a.collectionId === countryId);
  }, [artworks, countryId]);

  const filtered = useMemo(() => {
    let list = collectionArtworks.filter((a) => tier === 'all' || a.tier === tier);
    if (!countryId && onlyMine) {
      list = list
        .filter((a) => saved[a.id])
        .sort((a, b) => (saved[b.id]?.updatedAt ?? 0) - (saved[a.id]?.updatedAt ?? 0));
    }
    return list;
  }, [collectionArtworks, tier, countryId, onlyMine, saved]);

  const resume = useMemo(() => {
    if (!artworks) return undefined;
    const ids = Object.entries(saved)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .map(([id]) => id);
    return ids.map((id) => artworks.find((a) => a.id === id)).find((a) => a && progressOf(a, saved[a.id]) < 100);
  }, [artworks, saved]);

  // 1-Tap Mood Entry picks — deterministic per calendar day so each mood feels fresh yet steady
  const moodPicks = useMemo(() => {
    if (!artworks || artworks.length === 0) return null;
    const daySeed = Math.floor(Date.now() / 86_400_000);
    const pickFrom = (pool: ArtworkMeta[], offset: number) =>
      pool.length ? pool[(daySeed + offset) % pool.length] : artworks[0];
    const gentle = artworks.filter((a) => a.tier === 'gentle');
    const freeDeep = artworks.filter((a) => a.tier === 'deep-focus' && isArtworkUnlocked(a));
    const deep = freeDeep.length ? freeDeep : artworks.filter((a) => a.tier === 'deep-focus');
    const freeEvening = artworks.filter(
      (a) => (a.category === 'celestial' || a.tier === 'balanced') && isArtworkUnlocked(a),
    );
    const evening = freeEvening.length
      ? freeEvening
      : artworks.filter((a) => a.category === 'celestial' || a.tier === 'balanced');
    return {
      unwind: pickFrom(gentle, 1)!,
      deepFocus: pickFrom(deep, 3)!,
      evening: pickFrom(evening, 5)!,
    };
  }, [artworks, isArtworkUnlocked]);

  const collectionJsonLd = useMemo(
    () => (activeCollection ? buildCollectionJsonLd(activeCollection, collectionArtworks) : undefined),
    [activeCollection, collectionArtworks],
  );

  if (missingCollection) {
    return (
      <div className="min-h-dvh pb-20">
        <SeoHead
          title="Collection Not Found — Samaadhiya"
          description="Explore Samaadhiya's free World Collections of mindful mandalas from Sri Lanka, Japan, Morocco, India, Mexico, and Greece."
          pathname={`/collections/${countryId}`}
        />
        <TopUtilityBar />
        <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center gap-4 px-6 text-center">
          <LogoMark size={56} className="opacity-60" />
          <h1 className="font-serif text-3xl text-ink">Collection not found</h1>
          <p className="text-sm text-muted">This world collection isn&apos;t in the library yet.</p>
          <Link
            to="/"
            className="mt-2 rounded-full bg-surface px-5 py-2.5 text-sm text-ink transition-colors hover:bg-surface-2"
          >
            Return to gallery
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-20">
      {isCollectionPage && activeCollection ? (
        <SeoHead
          title={`${activeCollection.country} Mandala Collection — Samaadhiya`}
          description={activeCollection.culturalNote}
          pathname={`/collections/${activeCollection.id}`}
          jsonLd={collectionJsonLd}
        />
      ) : (
        <SeoHead
          title="Samaadhiya — Mindful Mandala Arts | Ad-Free Online Coloring"
          description="Samaadhiya is a calm, ad-free digital breathing room. Color mindful mandalas from world heritage collections or draw your own with radial symmetry — no login, no pressure."
          pathname="/"
        />
      )}

      <TopUtilityBar />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {isCollectionPage && activeCollection ? (
          /* Dedicated Country Collection Hero + Always-Accessible Blank Canvas Card */
          <section className="grid gap-4 pt-6 sm:pt-10 lg:grid-cols-[1.35fr_1fr] lg:gap-5">
            <div className="fade-up flex flex-col justify-between gap-6 rounded-[2rem] border border-line bg-surface p-6 sm:p-8">
              <div>
                <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.26em] text-faint">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: activeCollection.accentColor }}
                    aria-hidden="true"
                  />
                  {activeCollection.country} Collection
                </p>
                <h1 className="mt-3 font-serif text-4xl leading-[1.08] text-ink sm:text-5xl">
                  {activeCollection.title}
                </h1>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">{activeCollection.culturalNote}</p>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-4">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-faint">Curated Palette</span>
                  <div className="flex items-center gap-2" aria-label={`${activeCollection.title} color palette preview`}>
                    {activeCollection.defaultPalette.map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="h-6 w-6 rounded-full"
                        style={{
                          backgroundColor: hex,
                          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.14)',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <span className="text-xs text-faint">
                  {collectionArtworks.length} {collectionArtworks.length === 1 ? 'mandala' : 'mandalas'}
                </span>
              </div>
            </div>

            <Link
              to="/studio"
              className="group relative flex items-center gap-5 overflow-hidden rounded-[2rem] bg-surface p-6 text-left transition-colors hover:bg-surface-2"
            >
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-dashed border-line">
                <LogoMark size={52} className="transition-transform duration-700 group-hover:rotate-45" />
              </span>
              <span>
                <span className="flex items-center gap-2 font-serif text-2xl text-ink">
                  Blank Canvas <Brush size={16} className="text-accent" />
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-muted">
                  Draw freely — every stroke is mirrored around the circle.
                </span>
              </span>
            </Link>
          </section>
        ) : (
          /* Home Hero — Today's Mandala + Freehand Blank Canvas */
          <section className="grid gap-4 pt-6 sm:pt-10 lg:grid-cols-[1.35fr_1fr] lg:gap-5">
            <div className="relative overflow-hidden rounded-[2rem] bg-surface p-6 sm:p-8">
              <div className="relative z-10 flex h-full flex-col gap-6 sm:flex-row sm:items-center">
                <div className="flex-1">
                  <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.28em] text-accent">
                    <Sparkles size={14} /> Today&apos;s mandala
                  </p>
                  <h1 className="mt-4 font-serif text-4xl leading-[1.05] text-ink sm:text-5xl">
                    Breathe in.
                    <br />
                    Color slowly.
                  </h1>
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
                    {dailyDetail
                      ? dailyDetail.description
                      : 'A quiet space to set your thoughts down for a while. No accounts, no timers — your progress saves itself.'}
                  </p>
                  {dailyDetail && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-faint">
                      <Music size={12} className="text-accent" />
                      <span>{dailyDetail.soundscapeName}</span>
                    </p>
                  )}
                  {daily && (
                    <Link
                      to={`/art/${daily.id}`}
                      className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform duration-200 hover:scale-[1.02]"
                    >
                      Begin “{daily.title}” <ArrowRight size={16} />
                    </Link>
                  )}
                </div>
                {daily ? (
                  <Link
                    to={`/art/${daily.id}`}
                    className="mx-auto block aspect-square w-56 shrink-0 sm:w-64"
                    aria-label={`Open ${getArtworkAccessibleLabel(daily, dailyCollection)}`}
                  >
                    <ArtworkThumb
                      artwork={daily}
                      collection={dailyCollection}
                      fills={saved[daily.id]?.fills}
                      className="slow-spin"
                    />
                  </Link>
                ) : (
                  <div className="mx-auto aspect-square w-56 shrink-0 animate-pulse rounded-full bg-surface-2 sm:w-64" />
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <Link
                to="/studio"
                className="group relative flex items-center gap-5 overflow-hidden rounded-[2rem] bg-surface p-6 text-left transition-colors hover:bg-surface-2"
              >
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border border-dashed border-line">
                  <LogoMark size={52} className="transition-transform duration-700 group-hover:rotate-45" />
                </span>
                <span>
                  <span className="flex items-center gap-2 font-serif text-2xl text-ink">
                    Blank Canvas <Brush size={16} className="text-accent" />
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-muted">
                    Draw freely — every stroke is mirrored around the circle.
                  </span>
                </span>
              </Link>

              {resume ? (
                <Link
                  to={`/art/${resume.id}`}
                  className="flex items-center gap-5 rounded-[2rem] bg-surface p-6 text-left transition-colors hover:bg-surface-2"
                >
                  <span className="h-20 w-20 shrink-0">
                    <ArtworkThumb
                      artwork={resume}
                      collection={collectionMap.get(resume.collectionId)}
                      fills={saved[resume.id]?.fills}
                    />
                  </span>
                  <span>
                    <span className="text-xs uppercase tracking-[0.24em] text-muted">Continue</span>
                    <span className="mt-1 block font-serif text-2xl text-ink">{resume.title}</span>
                    <span className="text-sm text-muted">{progressOf(resume, saved[resume.id])}% colored</span>
                  </span>
                </Link>
              ) : (
                <div className="flex flex-col justify-center rounded-[2rem] bg-surface p-6">
                  <span className="text-xs uppercase tracking-[0.24em] text-muted">How it works</span>
                  <ul className="mt-3 space-y-1.5 text-sm text-muted">
                    <li>· Tap a shape to fill it with color</li>
                    <li>· Pinch or scroll to zoom into fine detail</li>
                    <li>
                      · Press <kbd className="rounded bg-surface-2 px-1.5 text-ink">H</kbd> for Zen Mode
                    </li>
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* 1-Tap Mood Entry (home only — zero-decision entry for stressed visitors) */}
        {!isCollectionPage && moodPicks && (
          <section className="mt-8" aria-label="Quick start by mood">
            <div className="no-scrollbar -mx-4 flex items-center gap-2.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <span className="shrink-0 text-[11px] font-medium uppercase tracking-[0.22em] text-faint">
                Begin by mood
              </span>
              <Link
                to={`/art/${moodPicks.unwind.id}`}
                className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                <Feather size={13} className="text-accent" />
                <span>5-Min Unwind</span>
              </Link>
              <Link
                to={`/art/${moodPicks.deepFocus.id}`}
                className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                <Compass size={13} className="text-accent" />
                <span>Deep Focus</span>
              </Link>
              <Link
                to={`/art/${moodPicks.evening.id}`}
                className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                <Moon size={13} className="text-accent" />
                <span>Evening Wind-Down</span>
              </Link>
              <Link
                to="/studio"
                className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                <Brush size={13} className="text-accent" />
                <span>Creative Flow</span>
              </Link>
              <Link
                to="/create"
                className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-xs text-ink transition-colors hover:bg-surface-2"
              >
                <Wand2 size={13} className="text-accent" />
                <span>Generate Your Own</span>
              </Link>
            </div>
          </section>
        )}

        {/* World Collections & Complexity Tier Filters */}
        <section className="mt-12" aria-label="Mandala library">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-serif text-3xl text-ink">
              {isCollectionPage && activeCollection ? `${activeCollection.country} Mandalas` : 'World Collections'}
            </h2>
            {artworks && <p className="text-sm text-muted">{filtered.length} mandalas</p>}
          </div>

          {/* World Collections horizontal pill links */}
          <nav
            className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0"
            aria-label="World Collections"
          >
            <Link
              to="/"
              onClick={() => setOnlyMine(false)}
              aria-current={!countryId && !onlyMine ? 'page' : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                !countryId && !onlyMine ? 'bg-ink text-bg' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <Globe size={14} /> All
            </Link>
            {collections.map((col) => {
              const active = countryId === col.id;
              return (
                <Link
                  key={col.id}
                  to={`/collections/${col.id}`}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                    active ? 'bg-ink text-bg' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: col.accentColor }}
                    aria-hidden="true"
                  />
                  {col.country}
                </Link>
              );
            })}
            {!countryId && hasSaved && (
              <button
                type="button"
                aria-pressed={onlyMine}
                onClick={() => setOnlyMine((v) => !v)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                  onlyMine ? 'bg-ink text-bg' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <Heart size={13} /> My Works
              </button>
            )}
          </nav>

          {/* Complexity Tier pills */}
          <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Complexity">
            <Pill active={tier === 'all'} onClick={() => setTier('all')}>
              All Tiers
            </Pill>
            {TIER_ORDER.map((t) => (
              <Pill key={t} active={tier === t} onClick={() => setTier(t)}>
                {TIER_INFO[t].label}
                <span className="ml-1.5 text-xs opacity-60">{TIER_INFO[t].time}</span>
              </Pill>
            ))}
          </div>

          {error && <p className="mt-10 text-center text-muted">The mandalas could not be loaded. Please refresh the page.</p>}

          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
            {!artworks &&
              !error &&
              Array.from({ length: 8 }, (_, i) => <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-surface" />)}
            {filtered.map((art, i) => (
              <ArtworkCard
                key={art.id}
                art={art}
                collection={collectionMap.get(art.collectionId)}
                saved={saved[art.id]}
                locked={!isArtworkUnlocked(art)}
                index={i}
              />
            ))}
          </div>

          {artworks && filtered.length === 0 && (
            <p className="mt-10 text-center text-sm text-muted">Nothing here yet — try another filter.</p>
          )}
        </section>

        {/* Quiet, non-intrusive Printable Books invitation below the gallery */}
        {!isCollectionPage && (
          <section
            aria-label="Printable coloring books"
            className="mt-16 flex flex-col items-start justify-between gap-5 rounded-[2rem] border border-line bg-surface/70 p-6 sm:flex-row sm:items-center sm:p-8"
          >
            <div className="max-w-xl">
              <p className="text-[11px] uppercase tracking-[0.24em] text-accent">Prefer Paper &amp; Pencils?</p>
              <h2 className="mt-1 font-serif text-2xl font-normal text-ink sm:text-3xl">
                Printable True-Vector Mandala Books
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                Coloring online is always free and ad-free. Support Samaadhiya with our print-ready Square &amp;
                marker-safe A4 PDF editions — or download a free sample page to try on your printer.
              </p>
            </div>
            <Link
              to="/books"
              className="shrink-0 rounded-full bg-accent px-5 py-2.5 text-xs font-medium text-[#1A1918] transition-transform hover:scale-[1.02] sm:text-sm"
            >
              Explore Print Books
            </Link>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
