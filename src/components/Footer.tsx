import { Link } from 'react-router-dom';
import { LogoMark } from './Logo';

export function Footer() {
  return (
    <footer className="mx-auto mt-20 flex max-w-6xl flex-col items-center gap-2.5 px-6 text-center text-xs text-faint">
      <LogoMark size={28} />
      <p>Samaadhiya · Mindful Mandala Arts · samaadhiya.com</p>
      <p>Everything you color stays on this device unless you choose to sync.</p>
      <nav aria-label="Footer" className="mt-1 flex items-center gap-4 text-muted">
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
    </footer>
  );
}
