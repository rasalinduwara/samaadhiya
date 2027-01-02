import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  Check,
  ExternalLink,
  Globe,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Palette,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { Tier } from '../types';
import { TIER_INFO, TIER_ORDER } from '../types';
import { pickDailyMandala, useCatalog } from '../hooks/useCatalog';
import { buildFreeArtworkIds, isPremiumArtwork, useEntitlements } from '../hooks/useEntitlements';
import { PRINTABLE_BOOKS, getBookArtworks } from '../data/booksCatalog';
import { GUMROAD_PRODUCTS, hasBookPdfAccess } from '../data/entitlements';
import { useStudioStore } from '../store/useStudioStore';
import { signInWithGoogle, signOutCloud } from '../store/cloudSync';
import { loadAllSaved } from '../store/persistence';
import { ArtworkThumb } from './ArtworkThumb';
import { LogoMark } from './Logo';

const DEFAULT_ADMIN_EMAILS = ['rasalinduwara@gmail.com'];
const env = import.meta.env as Record<string, string | undefined>;
const ADMIN_EMAILS = new Set(
  (env.VITE_ADMIN_EMAILS ? env.VITE_ADMIN_EMAILS.split(',') : DEFAULT_ADMIN_EMAILS)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);
const VERIFY_ENDPOINT = env.VITE_LICENSE_VERIFY_URL || '/api/verify-license';

type AdminTab = 'overview' | 'artworks' | 'licenses' | 'books' | 'marketing';

interface LicenseInspectResult {
  ok: boolean;
  productType?: 'sanctuary' | 'flagshipBook';
  productId?: string;
  email?: string;
  variant?: string;
  recurrence?: string;
  error?: string;
}

const QUICK_LINKS = [
  { label: 'Gumroad Products & Sales', url: 'https://app.gumroad.com/dashboard', tag: 'Revenue' },
  { label: 'Cloudflare Pages & Analytics', url: 'https://dash.cloudflare.com/', tag: 'Hosting' },
  { label: 'Google Search Console', url: 'https://search.google.com/search-console?resource_id=sc-domain%3Asamaadhiya.com', tag: 'SEO' },
  { label: 'Bing Webmaster Tools', url: 'https://www.bing.com/webmasters/sitemaps?siteUrl=https://samaadhiya.com/', tag: 'SEO' },
  { label: 'Pinterest Business Board', url: 'https://www.pinterest.com/rasaldasanayake/mindful-mandala-coloring-samaadhiya/', tag: 'Social' },
  { label: 'Product Hunt Launch Draft', url: 'https://www.producthunt.com/posts/samaadhiya/edit', tag: 'Launch' },
];

export function AdminPage() {
  const userEmail = useStudioStore((s) => s.userEmail);
  const { artworks, collections } = useCatalog();
  const { entitlements, isSanctuary } = useEntitlements();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Artworks filter state
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState<string>('all');
  const [tierFilter, setTierFilter] = useState<'all' | Tier>('all');
  const [accessFilter, setAccessFilter] = useState<'all' | 'free' | 'paid'>('all');

  // Read-only License Key Inspector state
  const [inspectKey, setInspectKey] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [inspectResult, setInspectResult] = useState<LicenseInspectResult | null>(null);

  // Enforce noindex, nofollow while on /admin
  useEffect(() => {
    document.title = 'Admin — Samaadhiya';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  const normalizedEmail = (userEmail ?? '').trim().toLowerCase();
  const isAuthorized = Boolean(normalizedEmail) && ADMIN_EMAILS.has(normalizedEmail);

  const freeIds = useMemo(() => (artworks ? buildFreeArtworkIds(artworks) : new Set<string>()), [artworks]);
  const collectionMap = useMemo(() => new Map(collections.map((c) => [c.id, c])), [collections]);
  const dailyMandala = useMemo(() => (artworks ? pickDailyMandala(artworks) : undefined), [artworks]);
  const localSavedCount = useMemo(() => Object.keys(loadAllSaved()).length, []);

  const stats = useMemo(() => {
    const list = artworks ?? [];
    let free = 0;
    let paid = 0;
    for (const a of list) {
      if (isPremiumArtwork(a, freeIds)) paid++;
      else free++;
    }
    return { total: list.length, free, paid };
  }, [artworks, freeIds]);

  const filteredArtworks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (artworks ?? []).filter((a) => {
      if (countryFilter !== 'all' && a.collectionId !== countryFilter) return false;
      if (tierFilter !== 'all' && a.tier !== tierFilter) return false;
      const paid = isPremiumArtwork(a, freeIds);
      if (accessFilter === 'free' && paid) return false;
      if (accessFilter === 'paid' && !paid) return false;
      if (q && !a.title.toLowerCase().includes(q) && !a.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [artworks, countryFilter, tierFilter, accessFilter, search, freeIds]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    const err = await signInWithGoogle();
    if (err) {
      setAuthError(err);
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthBusy(true);
    await signOutCloud();
    setAuthBusy(false);
  };

  const handleInspectLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inspectKey.trim();
    if (!clean) return;
    setInspecting(true);
    setInspectResult(null);
    try {
      const res = await fetch(VERIFY_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: '', licenseKey: clean }),
      });
      const data = (await res.json()) as LicenseInspectResult;
      setInspectResult(data);
    } catch {
      setInspectResult({ ok: false, error: 'Could not reach /api/verify-license.' });
    } finally {
      setInspecting(false);
    }
  };

  // ---- Auth Gate (Unauthenticated or Non-Admin) ------------------------------
  if (!isAuthorized) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-12 text-ink">
        <div className="w-full max-w-md rounded-[2rem] border border-line bg-surface p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-bg">
            <LogoMark size={38} />
          </div>
          <p className="mt-4 text-[11px] uppercase tracking-[0.26em] text-accent">Samaadhiya Operations</p>
          <h1 className="mt-1.5 font-serif text-3xl font-normal text-ink">Owner Admin Panel</h1>

          {userEmail ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-2xl border border-line bg-bg/70 p-4 text-xs leading-relaxed text-muted">
                <p className="inline-flex items-center gap-1.5 font-medium text-ink">
                  <Lock size={13} className="text-accent" />
                  <span>Access Restricted</span>
                </p>
                <p className="mt-1">
                  Signed in as <span className="text-ink">{userEmail}</span>, which is not on the owner allowlist.
                </p>
              </div>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-5 py-2.5 text-xs text-ink hover:bg-bg"
                >
                  <LogOut size={14} />
                  <span>Sign out</span>
                </button>
                <Link
                  to="/"
                  className="rounded-full border border-line px-5 py-2.5 text-xs text-muted hover:text-ink"
                >
                  Back to Gallery
                </Link>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <p className="text-xs leading-relaxed text-muted">
                Sign in with your authorized owner Google account to manage artworks, inspect Gumroad licenses, and
                monitor Samaadhiya’s live catalog.
              </p>
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.01] disabled:opacity-50"
              >
                <ShieldCheck size={16} />
                <span>{authBusy ? 'Redirecting to Google…' : 'Sign in with Google'}</span>
              </button>
              {authError && <p className="text-xs text-[#E8A592]">{authError}</p>}
              <Link
                to="/"
                className="inline-block text-xs text-muted transition-colors hover:text-ink"
              >
                Return to samaadhiya.com
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ---- Authorized Owner Dashboard --------------------------------------------
  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: string }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'artworks', label: 'Artworks', icon: Palette, badge: String(stats.total) },
    { id: 'licenses', label: 'License Inspector', icon: KeyRound },
    { id: 'books', label: 'Books & Gumroad', icon: BookOpen, badge: String(PRINTABLE_BOOKS.length) },
    { id: 'marketing', label: 'Marketing & SEO', icon: Globe },
  ];

  const isPdfVariant = (variant?: string) => {
    const v = (variant ?? '').toLowerCase();
    return v.includes('square') || v.includes('a4') || v.includes('bundle') || v.includes('pdf') || v.includes('print');
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <LogoMark size={30} />
            <div className="leading-tight">
              <p className="font-serif text-lg text-ink">Samaadhiya Admin</p>
              <p className="text-[10px] uppercase tracking-[0.22em] text-accent">Phase 1 · Owner Console</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 py-1.5 text-xs text-muted transition-colors hover:border-accent/40 hover:text-ink"
            >
              <span>View Site</span>
              <ExternalLink size={12} />
            </Link>
            <span className="hidden rounded-full bg-surface px-3 py-1.5 text-xs text-muted sm:inline">
              {userEmail}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_1fr]">
        {/* Sidebar Nav */}
        <nav aria-label="Admin sections" className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? 'bg-accent-soft font-medium text-accent'
                    : 'bg-surface/60 text-muted hover:bg-surface hover:text-ink'
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon size={15} />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="rounded-full bg-bg/70 px-2 py-0.5 text-[10px] tabular-nums text-muted">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Main Panel Content */}
        <main className="min-w-0 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <>
              <div>
                <h1 className="font-serif text-3xl font-normal text-ink">Sanctuary Pulse</h1>
                <p className="mt-1 text-xs text-muted">
                  Live snapshot of Samaadhiya’s catalog, monetization setup, and operations links.
                </p>
              </div>

              {/* KPI Cards */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-3xl border border-line bg-surface p-5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-faint">Mandala Archive</p>
                  <p className="mt-2 font-serif text-3xl text-ink">{stats.total}</p>
                  <p className="mt-1 text-xs text-muted">
                    {stats.free} Free · {stats.paid} Paid
                  </p>
                </div>
                <div className="rounded-3xl border border-line bg-surface p-5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-faint">World Collections</p>
                  <p className="mt-2 font-serif text-3xl text-ink">{collections.length}</p>
                  <p className="mt-1 text-xs text-muted">Sri Lanka, Japan, Morocco, India, Mexico, Greece</p>
                </div>
                <div className="rounded-3xl border border-line bg-surface p-5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-faint">Print Books</p>
                  <p className="mt-2 font-serif text-3xl text-ink">{PRINTABLE_BOOKS.length}</p>
                  <p className="mt-1 text-xs text-muted">1 Live on Gumroad · 4 Regional Folios</p>
                </div>
                <div className="rounded-3xl border border-line bg-surface p-5">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-faint">This Device</p>
                  <p className="mt-2 font-serif text-3xl text-ink">{localSavedCount}</p>
                  <p className="mt-1 text-xs text-muted">
                    {isSanctuary
                      ? 'Sanctuary active'
                      : entitlements.books['complex-mandalas-world']
                        ? hasBookPdfAccess('complex-mandalas-world', entitlements)
                          ? 'PDF Book unlocked'
                          : 'Online E-Book unlocked'
                        : 'Free tier active'}
                  </p>
                </div>
              </div>

              {/* Daily Mandala + Quick Operations Links */}
              <div className="grid gap-5 lg:grid-cols-2">
                {dailyMandala && (
                  <section className="rounded-3xl border border-line bg-surface p-6">
                    <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Today’s Daily Mandala</p>
                    <div className="mt-4 flex items-center gap-5">
                      <div className="h-28 w-28 shrink-0 rounded-2xl bg-bg p-2">
                        <ArtworkThumb
                          artwork={dailyMandala}
                          collection={collectionMap.get(dailyMandala.collectionId)}
                        />
                      </div>
                      <div className="min-w-0">
                        <h2 className="truncate font-serif text-2xl text-ink">{dailyMandala.title}</h2>
                        <p className="mt-1 text-xs text-muted">
                          {collectionMap.get(dailyMandala.collectionId)?.country ?? dailyMandala.collectionId} ·{' '}
                          {dailyMandala.complexityTier} · {dailyMandala.regionCount} regions
                        </p>
                        <Link
                          to={`/art/${dailyMandala.id}`}
                          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-1.5 text-xs font-medium text-[#1A1918]"
                        >
                          <span>Open in Studio</span>
                          <ExternalLink size={11} />
                        </Link>
                      </div>
                    </div>
                  </section>
                )}

                <section className="rounded-3xl border border-line bg-surface p-6">
                  <p className="text-[11px] uppercase tracking-[0.2em] text-accent">Quick Operations Links</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {QUICK_LINKS.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-bg/60 px-3.5 py-2.5 text-xs text-ink transition-colors hover:border-accent/40 hover:bg-surface-2"
                      >
                        <span className="truncate">{link.label}</span>
                        <ExternalLink size={12} className="shrink-0 text-accent" />
                      </a>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}

          {/* TAB 2: ARTWORKS MANAGER */}
          {tab === 'artworks' && (
            <>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h1 className="font-serif text-3xl font-normal text-ink">Artworks Archive</h1>
                  <p className="mt-1 text-xs text-muted">
                    Showing {filteredArtworks.length} of {stats.total} mandalas ({stats.free} Free · {stats.paid} Paid)
                  </p>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="grid gap-2.5 rounded-3xl border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="relative flex items-center">
                  <Search size={14} className="pointer-events-none absolute left-3 text-faint" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title or slug…"
                    className="w-full rounded-xl border border-line bg-bg py-2 pl-8 pr-3 text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                </label>

                <select
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value)}
                  aria-label="Filter by country"
                  className="rounded-xl border border-line bg-bg px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                >
                  <option value="all">All Countries ({collections.length})</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.country}
                    </option>
                  ))}
                </select>

                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value as 'all' | Tier)}
                  aria-label="Filter by tier"
                  className="rounded-xl border border-line bg-bg px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                >
                  <option value="all">All Tiers</option>
                  {TIER_ORDER.map((t) => (
                    <option key={t} value={t}>
                      {TIER_INFO[t].label}
                    </option>
                  ))}
                </select>

                <select
                  value={accessFilter}
                  onChange={(e) => setAccessFilter(e.target.value as 'all' | 'free' | 'paid')}
                  aria-label="Filter by access"
                  className="rounded-xl border border-line bg-bg px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                >
                  <option value="all">All Access (Free &amp; Paid)</option>
                  <option value="free">Free Only ({stats.free})</option>
                  <option value="paid">Paid / Preview ({stats.paid})</option>
                </select>
              </div>

              {/* Artworks Table */}
              <div className="overflow-hidden rounded-3xl border border-line bg-surface">
                <div className="divide-y divide-line">
                  {filteredArtworks.map((art) => {
                    const col = collectionMap.get(art.collectionId);
                    const paid = isPremiumArtwork(art, freeIds);
                    return (
                      <div
                        key={art.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-surface-2/60"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="h-11 w-11 shrink-0 rounded-xl bg-bg p-1">
                            <ArtworkThumb artwork={art} collection={col} />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-serif text-base text-ink">{art.title}</p>
                            <p className="truncate text-[11px] text-muted">
                              {col?.country ?? art.collectionId} · {art.complexityTier} · {art.symmetryAxes}-fold ·{' '}
                              {art.regionCount} regions
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                              paid
                                ? 'border border-accent/35 bg-accent-soft text-accent'
                                : 'bg-bg text-muted'
                            }`}
                          >
                            {paid ? 'Paid' : 'Free'}
                          </span>
                          <Link
                            to={`/art/${art.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-[11px] text-ink hover:bg-bg"
                          >
                            <span>Open</span>
                            <ExternalLink size={11} />
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                  {filteredArtworks.length === 0 && (
                    <p className="p-8 text-center text-xs text-muted">No artworks match your filters.</p>
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 3: LIVE GUMROAD LICENSE INSPECTOR */}
          {tab === 'licenses' && (
            <>
              <div>
                <h1 className="font-serif text-3xl font-normal text-ink">Gumroad License Inspector</h1>
                <p className="mt-1 text-xs text-muted">
                  Verify any customer’s Gumroad License Key live against <code className="text-ink">/api/verify-license</code>{' '}
                  in read-only mode (does not alter your own browser entitlements).
                </p>
              </div>

              <section className="rounded-3xl border border-line bg-surface p-6">
                <form onSubmit={handleInspectLicense} className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="text"
                    value={inspectKey}
                    onChange={(e) => setInspectKey(e.target.value)}
                    placeholder="Paste customer Gumroad License Key…"
                    className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 py-2.5 font-mono text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={inspecting || !inspectKey.trim()}
                    className="shrink-0 rounded-2xl bg-accent px-5 py-2.5 text-xs font-medium text-[#1A1918] disabled:opacity-45"
                  >
                    {inspecting ? 'Checking Gumroad…' : 'Inspect Key'}
                  </button>
                </form>

                {inspectResult && (
                  <div
                    className={`mt-4 rounded-2xl border p-4 text-xs ${
                      inspectResult.ok
                        ? 'border-accent/40 bg-accent-soft/50 text-ink'
                        : 'border-[#E8A592]/30 bg-bg text-[#E8A592]'
                    }`}
                  >
                    {inspectResult.ok ? (
                      <div className="space-y-1.5">
                        <p className="inline-flex items-center gap-1.5 font-medium text-accent">
                          <Check size={14} />
                          <span>Valid &amp; Active License</span>
                        </p>
                        <p>
                          <strong>Product:</strong>{' '}
                          {inspectResult.productType === 'sanctuary'
                            ? 'Samaadhiya Sanctuary'
                            : 'Complex Mandalas of the World'}
                        </p>
                        {inspectResult.email && (
                          <p>
                            <strong>Buyer Email:</strong> {inspectResult.email}
                          </p>
                        )}
                        {inspectResult.variant && (
                          <p>
                            <strong>Gumroad Variant:</strong> {inspectResult.variant}
                          </p>
                        )}
                        {inspectResult.recurrence && (
                          <p>
                            <strong>Recurrence:</strong> {inspectResult.recurrence}
                          </p>
                        )}
                        <p>
                          <strong>Computed Site Access:</strong>{' '}
                          {inspectResult.productType === 'sanctuary'
                            ? 'Full Sanctuary (All 105 plates + 4K + Cloud Sync + PDFs)'
                            : isPdfVariant(inspectResult.variant)
                              ? 'Printable PDF Edition + Online Coloring (All 53 plates)'
                              : 'Online Digital Edition Only (No Print / Watermarked PNG)'}
                        </p>
                      </div>
                    ) : (
                      <p className="inline-flex items-center gap-1.5">
                        <XCircle size={14} />
                        <span>{inspectResult.error || 'License not found or inactive.'}</span>
                      </p>
                    )}
                  </div>
                )}
              </section>

              <section className="rounded-3xl border border-line bg-surface p-6">
                <h2 className="font-serif text-xl text-ink">Connected Gumroad Products</h2>
                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg/70 px-4 py-3">
                    <div>
                      <p className="font-medium text-ink">Samaadhiya Sanctuary</p>
                      <p className="font-mono text-[11px] text-faint">{GUMROAD_PRODUCTS.sanctuary.productId}</p>
                    </div>
                    <a
                      href={GUMROAD_PRODUCTS.sanctuary.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <span>Open on Gumroad</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg/70 px-4 py-3">
                    <div>
                      <p className="font-medium text-ink">Complex Mandalas of the World</p>
                      <p className="font-mono text-[11px] text-faint">{GUMROAD_PRODUCTS.flagshipBook.productId}</p>
                    </div>
                    <a
                      href={GUMROAD_PRODUCTS.flagshipBook.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <span>Open on Gumroad</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg/70 px-4 py-3">
                    <div>
                      <p className="font-medium text-ink">Gift a Cup of Tea (Tip Jar)</p>
                      <p className="text-[11px] text-faint">Pay-what-you-want ($5 / $9 / $15)</p>
                    </div>
                    <a
                      href={GUMROAD_PRODUCTS.tipJar.permalink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-accent hover:underline"
                    >
                      <span>Open on Gumroad</span>
                      <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* TAB 4: BOOKS & GUMROAD CATALOG */}
          {tab === 'books' && (
            <>
              <div>
                <h1 className="font-serif text-3xl font-normal text-ink">Books &amp; Gumroad Catalog</h1>
                <p className="mt-1 text-xs text-muted">
                  All {PRINTABLE_BOOKS.length} volumes configured in <code className="text-ink">booksCatalog.ts</code>.
                </p>
              </div>

              <div className="space-y-4">
                {PRINTABLE_BOOKS.map((book) => {
                  const plates = artworks ? getBookArtworks(book, artworks).length : book.artworkCount;
                  return (
                    <article key={book.id} className="rounded-3xl border border-line bg-surface p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                                book.gumroadUrl
                                  ? 'bg-accent-soft text-accent'
                                  : 'bg-bg text-muted'
                              }`}
                            >
                              {book.gumroadUrl ? 'Live on Gumroad' : 'Coming Soon'}
                            </span>
                            <span className="text-xs text-faint">
                              {plates} plates · {book.tiers}
                            </span>
                          </div>
                          <h2 className="mt-1.5 font-serif text-2xl text-ink">{book.title}</h2>
                          <p className="text-xs text-muted">{book.subtitle}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/books/${book.id}/read`}
                            className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs text-ink hover:bg-bg"
                          >
                            <BookOpen size={13} className="text-accent" />
                            <span>Open Reader</span>
                          </Link>
                          {book.gumroadUrl && (
                            <a
                              href={book.gumroadUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-medium text-[#1A1918]"
                            >
                              <span>Gumroad</span>
                              <ExternalLink size={12} />
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {book.formats.map((f) => (
                          <span
                            key={f.id}
                            className="rounded-xl border border-line bg-bg/70 px-3 py-1.5 text-[11px] text-muted"
                          >
                            {f.shortLabel}: <strong className="text-ink">${f.priceUsd}</strong>
                          </span>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 5: MARKETING & SEO COMMAND CENTER */}
          {tab === 'marketing' && (
            <>
              <div>
                <h1 className="font-serif text-3xl font-normal text-ink">Marketing &amp; SEO Command Center</h1>
                <p className="mt-1 text-xs text-muted">
                  Search indexing, social channels, and live SEO endpoints for samaadhiya.com.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <section className="rounded-3xl border border-line bg-surface p-6">
                  <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-accent">
                    <BarChart3 size={13} />
                    <span>Live Growth Channels</span>
                  </p>
                  <div className="mt-4 space-y-2.5 text-xs">
                    {QUICK_LINKS.map((l) => (
                      <a
                        key={l.label}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-2xl bg-bg/70 px-4 py-2.5 text-ink transition-colors hover:bg-surface-2"
                      >
                        <span>
                          {l.label}{' '}
                          <span className="ml-1.5 rounded-full bg-surface px-2 py-0.5 text-[10px] text-muted">
                            {l.tag}
                          </span>
                        </span>
                        <ExternalLink size={12} className="text-accent" />
                      </a>
                    ))}
                  </div>
                </section>

                <section className="rounded-3xl border border-line bg-surface p-6">
                  <p className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-accent">
                    <Sparkles size={13} />
                    <span>SEO &amp; PWA Endpoints</span>
                  </p>
                  <div className="mt-4 space-y-2.5 text-xs">
                    {[
                      { label: 'XML Sitemap (118 URLs)', href: '/sitemap.xml' },
                      { label: 'Robots.txt', href: '/robots.txt' },
                      { label: 'Web App Manifest (PWA)', href: '/manifest.webmanifest' },
                      { label: 'Artworks Catalog JSON', href: '/artworks/catalog.json' },
                    ].map((ep) => (
                      <a
                        key={ep.href}
                        href={ep.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-2xl bg-bg/70 px-4 py-2.5 text-ink transition-colors hover:bg-surface-2"
                      >
                        <span>{ep.label}</span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-accent">
                          {ep.href} <ExternalLink size={11} />
                        </span>
                      </a>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
