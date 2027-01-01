import { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { Coffee } from 'lucide-react';
import { LogoMark } from './Logo';

const TeaTipModal = lazy(() => import('./TeaTipModal').then((m) => ({ default: m.TeaTipModal })));

export function Footer() {
  const [teaOpen, setTeaOpen] = useState(false);

  return (
    <>
      <footer className="mx-auto mt-20 flex max-w-6xl flex-col items-center gap-2.5 px-6 pb-8 text-center text-xs text-faint">
        <LogoMark size={28} />
        <p>Samaadhiya · Mindful Mandala Arts · samaadhiya.com</p>
        <p>Everything you color stays on this device unless you choose to sync.</p>
        <nav aria-label="Footer" className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-muted">
          <Link to="/" className="transition-colors hover:text-ink">
            Gallery
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/studio" className="transition-colors hover:text-ink">
            Blank Canvas
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/create" className="transition-colors hover:text-ink">
            Generate Mandala
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/books" className="transition-colors hover:text-ink">
            Print Books
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/sanctuary" className="transition-colors hover:text-ink">
            Sanctuary
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/sanctuary#activate" className="transition-colors hover:text-ink">
            Activate License
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/privacy" className="transition-colors hover:text-ink">
            Privacy
          </Link>
          <span aria-hidden="true" className="opacity-40">
            ·
          </span>
          <Link to="/terms" className="transition-colors hover:text-ink">
            Terms
          </Link>
        </nav>

        <button
          type="button"
          onClick={() => setTeaOpen(true)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/70 px-3.5 py-1.5 text-[11px] text-muted transition-colors hover:border-accent/40 hover:text-ink"
        >
          <Coffee size={13} className="text-accent" />
          <span>Gift a Cup of Tea</span>
        </button>
      </footer>

      {teaOpen && (
        <Suspense fallback={null}>
          <TeaTipModal onClose={() => setTeaOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
