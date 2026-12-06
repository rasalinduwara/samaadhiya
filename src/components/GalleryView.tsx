import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Brush, Clock, Globe, Heart, Music, Sparkles } from 'lucide-react';
import type { ArtworkMeta, Tier, WorldCollection } from '../types';
import { TIER_INFO, TIER_ORDER } from '../types';
import { getArtworkDetail } from '../constants/artworkDetails';
import { ambientRain } from '../engine/audioEngine';
import { pickDailyMandala, useCatalog } from '../hooks/useCatalog';
import { loadAllSaved, type SavedArt } from '../store/persistence';
import { useStudioStore } from '../store/useStudioStore';
import { navigate } from '../hooks/useHashRoute';
import { TopUtilityBar } from './TopUtilityBar';
import { ArtworkThumb } from './ArtworkThumb';
import { LogoMark } from './Logo';

type TierFilter = 'all' | Tier;
type WorldFilter = 'all' | 'mine' | string;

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
  index,
}: {
  art: ArtworkMeta;
  collection?: WorldCollection;
  saved?: SavedArt;
  index: number;
}) {
  const progress = progressOf(art, saved);
  const detail = getArtworkDetail(art.id, art.category);
  return (
    <button
      type="button"
      onClick={() => navigate(`/color/${art.id}`)}
      className="group fade-up flex flex-col overflow-hidden rounded-3xl bg-surface text-left transition-all duration-300 hover:-translate-y-0.5 hover:bg-surface-2"
      style={{ animationDelay: `${Math.min(index, 12) * 35}ms` }}
    >
      <div className="relative aspect-square p-5">
        <ArtworkThumb artwork={art} fills={saved?.fills} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        {collection && (
          <span className="glass absolute left-3 top-3 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] text-ink">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: collection.accentColor }} />
            {collection.country}
          </span>
        )}
        <ProgressBadge value={progress} />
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
    </button>
  );
}

export function GalleryView() {
  const { artworks, collections, error } = useCatalog();
  const [tier, setTier] = useState<TierFilter>('all');
  const [worldFilter, setWorldFilter] = useState<WorldFilter>('all');
  const syncVersion = useStudioStore((s) => s.syncVersion);
  const saved = useMemo(() => {
    void syncVersion;
    return loadAllSaved();
  }, [syncVersion]);

  const collectionMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);
  const activeCollection = worldFilter !== 'all' && worldFilter !== 'mine' ? collectionMap.get(worldFilter) : undefined;

  const daily = useMemo(() => (artworks ? pickDailyMandala(artworks) : undefined), [artworks]);
  const dailyDetail = useMemo(() => (daily ? getArtworkDetail(daily.id, daily.category) : undefined), [daily]);
  const hasSaved = Object.keys(saved).length > 0;

  useEffect(() => {
    ambientRain.setScene('gentle-rain', 'gallery');
  }, []);

  const filtered = useMemo(() => {
    if (!artworks) return [];
    let list = artworks.filter((a) => {
      const matchesTier = tier === 'all' || a.tier === tier;
      const matchesWorld = worldFilter === 'all' || worldFilter === 'mine' || a.collectionId === worldFilter;
      return matchesTier && matchesWorld;
    });
    if (worldFilter === 'mine') {
      list = list.filter((a) => saved[a.id]).sort((a, b) => (saved[b.id]?.updatedAt ?? 0) - (saved[a.id]?.updatedAt ?? 0));
    }
    return list;
  }, [artworks, tier, worldFilter, saved]);

  const resume = useMemo(() => {
    if (!artworks) return undefined;
    const ids = Object.entries(saved)
      .sort((a, b) => b[1].updatedAt - a[1].updatedAt)
      .map(([id]) => id);
    return ids.map((id) => artworks.find((a) => a.id === id)).find((a) => a && progressOf(a, saved[a.id]) < 100);
  }, [artworks, saved]);

  return (
    <div className="min-h-dvh pb-20">
      <TopUtilityBar />

      <main className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        {/* Hero — Today's Mandala + Freehand Blank Canvas (always accessible regardless of filters) */}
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
                  <button
                    type="button"
                    onClick={() => navigate(`/color/${daily.id}`)}
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform duration-200 hover:scale-[1.02]"
                  >
                    Begin “{daily.title}” <ArrowRight size={16} />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => daily && navigate(`/color/${daily.id}`)}
                className="mx-auto aspect-square w-56 shrink-0 sm:w-64"
                aria-label={daily ? `Open ${daily.title}` : 'Loading daily mandala'}
              >
                {daily ? (
                  <ArtworkThumb artwork={daily} fills={saved[daily.id]?.fills} className="slow-spin" />
                ) : (
                  <div className="h-full w-full animate-pulse rounded-full bg-surface-2" />
                )}
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            <button
              type="button"
              onClick={() => navigate('/draw')}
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
            </button>

            {resume ? (
              <button
                type="button"
                onClick={() => navigate(`/color/${resume.id}`)}
                className="flex items-center gap-5 rounded-[2rem] bg-surface p-6 text-left transition-colors hover:bg-surface-2"
              >
                <span className="h-20 w-20 shrink-0">
                  <ArtworkThumb artwork={resume} fills={saved[resume.id]?.fills} />
                </span>
                <span>
                  <span className="text-xs uppercase tracking-[0.24em] text-muted">Continue</span>
                  <span className="mt-1 block font-serif text-2xl text-ink">{resume.title}</span>
                  <span className="text-sm text-muted">{progressOf(resume, saved[resume.id])}% colored</span>
                </span>
              </button>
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

        {/* World Collections & Complexity Tier Filters */}
        <section className="mt-12" aria-label="Mandala library">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-serif text-3xl text-ink">World Collections</h2>
            {artworks && <p className="text-sm text-muted">{filtered.length} mandalas</p>}
          </div>

          {/* World Collections horizontal pill tabs */}
          <div
            className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0"
            role="tablist"
            aria-label="World Collections"
          >
            <button
              type="button"
              role="tab"
              aria-selected={worldFilter === 'all'}
              onClick={() => setWorldFilter('all')}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                worldFilter === 'all' ? 'bg-ink text-bg' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
              }`}
            >
              <Globe size={14} /> All
            </button>
            {collections.map((col) => {
              const active = worldFilter === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setWorldFilter(col.id)}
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
                </button>
              );
            })}
            {hasSaved && (
              <button
                type="button"
                role="tab"
                aria-selected={worldFilter === 'mine'}
                onClick={() => setWorldFilter('mine')}
                className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm transition-colors duration-200 ${
                  worldFilter === 'mine' ? 'bg-ink text-bg' : 'bg-surface text-muted hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <Heart size={13} /> My Works
              </button>
            )}
          </div>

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

          {/* Subtle calm collection header when a country collection is selected */}
          {activeCollection && (
            <div className="fade-up mt-6 flex flex-col justify-between gap-4 rounded-3xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:px-7">
              <div className="max-w-xl">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: activeCollection.accentColor }}
                    aria-hidden="true"
                  />
                  <h3 className="font-serif text-2xl leading-tight text-ink">{activeCollection.title}</h3>
                  <span className="text-xs uppercase tracking-[0.2em] text-faint">{activeCollection.country}</span>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{activeCollection.culturalNote}</p>
              </div>
              <div className="flex shrink-0 flex-col items-start gap-1.5 sm:items-end">
                <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-faint">Curated Palette</span>
                <div className="flex items-center gap-1.5" aria-label={`${activeCollection.title} color palette preview`}>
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
            </div>
          )}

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
                index={i}
              />
            ))}
          </div>

          {artworks && filtered.length === 0 && (
            <p className="mt-10 text-center text-sm text-muted">Nothing here yet — try another filter.</p>
          )}
        </section>
      </main>

      <footer className="mx-auto mt-20 flex max-w-6xl flex-col items-center gap-2 px-6 text-center text-xs text-faint">
        <LogoMark size={28} />
        <p>Samaadhiya · Mindful Mandala Arts · samaadhiya.com</p>
        <p>Everything you color stays on this device.</p>
      </footer>
    </div>
  );
}
