import { Suspense, lazy, useEffect } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { useStudioStore } from './store/useStudioStore';
import { initCloudAuth } from './store/cloudSync';
import { useCatalog } from './hooks/useCatalog';
import { ambientRain } from './engine/audioEngine';
import { GalleryView } from './components/GalleryView';
import { LogoMark } from './components/Logo';
import { SeoHead } from './components/SeoHead';
import { TermsPage, PrivacyPage } from './components/LegalPage';

const SvgColoringStudio = lazy(() =>
  import('./components/SvgColoringStudio').then((m) => ({ default: m.SvgColoringStudio })),
);
const FreehandStudio = lazy(() =>
  import('./components/FreehandStudio').then((m) => ({ default: m.FreehandStudio })),
);
const MandalaCreatorStudio = lazy(() =>
  import('./components/MandalaCreatorStudio').then((m) => ({ default: m.MandalaCreatorStudio })),
);
const BooksShopPage = lazy(() =>
  import('./components/BooksShopPage').then((m) => ({ default: m.BooksShopPage })),
);
const DigitalBookReader = lazy(() =>
  import('./components/DigitalBookReader').then((m) => ({ default: m.DigitalBookReader })),
);
const SanctuaryPage = lazy(() =>
  import('./components/SanctuaryPage').then((m) => ({ default: m.SanctuaryPage })),
);
const AdminPage = lazy(() =>
  import('./components/AdminPage').then((m) => ({ default: m.AdminPage })),
);

function RouteFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg">
      <LogoMark size={64} className="slow-spin opacity-60" />
    </div>
  );
}

function CollectionRoute() {
  const { countryId } = useParams<{ countryId: string }>();
  return <GalleryView countryId={countryId} />;
}

function ArtworkRoute() {
  const { artworkId } = useParams<{ artworkId: string }>();
  const { artworks, collections, error } = useCatalog();

  const artwork = artworks?.find((a) => a.id === artworkId);
  if (artwork) {
    const collection = collections.find((c) => c.id === artwork.collectionId);
    return <SvgColoringStudio key={artwork.id} artwork={artwork} artworks={artworks ?? []} collection={collection} />;
  }

  if (artworks || error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <SeoHead
          title="Mandala Not Found — Samaadhiya"
          description="This mandala could not be found. Return to the Samaadhiya gallery to explore mindful mandalas."
          pathname={`/art/${artworkId ?? ''}`}
        />
        <LogoMark size={56} className="opacity-60" />
        <h1 className="font-serif text-2xl text-ink">Mandala not found</h1>
        <Link
          to="/"
          className="rounded-full bg-surface px-5 py-2.5 text-sm text-ink transition-colors hover:bg-surface-2"
        >
          Return to gallery
        </Link>
      </div>
    );
  }

  return <RouteFallback />;
}

export function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const theme = useStudioStore((s) => s.theme);
  const zen = useStudioStore((s) => s.zen);
  const setZen = useStudioStore((s) => s.setZen);

  const isStudioRoute =
    location.pathname === '/studio' ||
    location.pathname === '/create' ||
    location.pathname.startsWith('/art/');

  // Redirect legacy hash links (#/draw, #/color/:id) smoothly to clean URLs
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || hash === '#/' || hash === '#') return;
    const cleaned = hash.replace(/^#\/?/, '');
    const [seg, id] = cleaned.split('/');
    if (seg === 'draw') {
      navigate('/studio', { replace: true });
    } else if (seg === 'color' && id) {
      navigate(`/art/${encodeURIComponent(decodeURIComponent(id))}`, { replace: true });
    }
  }, [navigate]);

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Sync theme class & browser theme-color meta tag
  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#F5F1E8' : '#1A1918';
  }, [theme]);

  // Reset Zen mode when leaving studio routes
  useEffect(() => {
    if (!isStudioRoute && zen) setZen(false);
  }, [isStudioRoute, zen, setZen]);

  // Global keyboard shortcuts: H for Zen Mode (in studios), Esc to exit Zen Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === 'h' && isStudioRoute) {
        e.preventDefault();
        useStudioStore.getState().toggleZen();
      } else if (e.key === 'Escape' && useStudioStore.getState().zen) {
        useStudioStore.getState().setZen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isStudioRoute]);

  // Initialize optional Supabase auth & cloud sync listener (lazy-loaded only if needed)
  useEffect(() => initCloudAuth(), []);

  // Stop procedural audio cleanly on unmount
  useEffect(() => () => ambientRain.stop(), []);

  return (
    <div className={zen ? 'zen' : ''}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<GalleryView />} />
          <Route path="/studio" element={<FreehandStudio />} />
          <Route path="/create" element={<MandalaCreatorStudio />} />
          <Route path="/books" element={<BooksShopPage />} />
          <Route path="/books/:bookId/read" element={<DigitalBookReader />} />
          <Route path="/sanctuary" element={<SanctuaryPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/collections/:countryId" element={<CollectionRoute />} />
          <Route path="/art/:artworkId" element={<ArtworkRoute />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      {zen && isStudioRoute && (
        <button
          type="button"
          onClick={() => setZen(false)}
          aria-label="Exit Zen mode"
          title="Exit Zen mode (H or Esc)"
          className="glass fixed right-4 top-4 z-40 flex h-10 items-center gap-2 rounded-full px-3.5 text-xs text-muted opacity-40 transition-opacity duration-300 hover:opacity-100 hover:text-ink"
        >
          <Eye size={15} />
          <span>Exit Zen</span>
        </button>
      )}
    </div>
  );
}

export default App;
