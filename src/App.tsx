import { useEffect } from 'react';
import { Eye } from 'lucide-react';
import { useStudioStore } from './store/useStudioStore';
import { initCloudAuth } from './store/cloudSync';
import { useHashRoute, navigate } from './hooks/useHashRoute';
import { useCatalog } from './hooks/useCatalog';
import { ambientRain } from './engine/audioEngine';
import { GalleryView } from './components/GalleryView';
import { SvgColoringStudio } from './components/SvgColoringStudio';
import { FreehandStudio } from './components/FreehandStudio';
import { LogoMark } from './components/Logo';

export function App() {
  const route = useHashRoute();
  const { artworks, collections, error } = useCatalog();
  const theme = useStudioStore((s) => s.theme);
  const zen = useStudioStore((s) => s.zen);
  const setZen = useStudioStore((s) => s.setZen);

  // Sync theme class & browser theme-color meta tag
  useEffect(() => {
    document.documentElement.classList.toggle('light', theme === 'light');
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'light' ? '#F5F1E8' : '#1A1918';
  }, [theme]);

  // Reset Zen mode when returning to gallery
  useEffect(() => {
    if (route.name === 'gallery' && zen) setZen(false);
  }, [route.name, zen, setZen]);

  // Global keyboard shortcuts: H for Zen Mode (in studios), Esc to exit Zen Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() === 'h' && route.name !== 'gallery') {
        e.preventDefault();
        useStudioStore.getState().toggleZen();
      } else if (e.key === 'Escape' && useStudioStore.getState().zen) {
        useStudioStore.getState().setZen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [route.name]);

  // Initialize optional Supabase auth & cloud sync listener
  useEffect(() => initCloudAuth(), []);

  // Stop procedural audio cleanly on unmount
  useEffect(() => () => ambientRain.stop(), []);

  let view: React.ReactNode;
  if (route.name === 'draw') {
    view = <FreehandStudio />;
  } else if (route.name === 'color') {
    const artwork = artworks?.find((a) => a.id === route.id);
    if (artwork) {
      const collection = collections.find((c) => c.id === artwork.collectionId);
      view = <SvgColoringStudio key={artwork.id} artwork={artwork} artworks={artworks ?? []} collection={collection} />;
    } else if (artworks || error) {
      view = (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
          <LogoMark size={56} className="opacity-60" />
          <p className="font-serif text-2xl text-ink">Mandala not found</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="rounded-full bg-surface px-5 py-2.5 text-sm text-ink transition-colors hover:bg-surface-2"
          >
            Return to gallery
          </button>
        </div>
      );
    } else {
      view = (
        <div className="flex min-h-dvh items-center justify-center">
          <LogoMark size={64} className="slow-spin opacity-60" />
        </div>
      );
    }
  } else {
    view = <GalleryView />;
  }

  return (
    <div className={zen ? 'zen' : ''}>
      {view}
      {zen && route.name !== 'gallery' && (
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
