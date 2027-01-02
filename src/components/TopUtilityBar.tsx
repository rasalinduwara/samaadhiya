import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coffee,
  Download,
  Eye,
  EyeOff,
  Info,
  Moon,
  Music,
  Sparkles,
  Sun,
  User,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudioStore } from '../store/useStudioStore';
import { useEntitlements } from '../hooks/useEntitlements';
import { ambientRain } from '../engine/audioEngine';
import { Logo } from './Logo';

const AccountModal = lazy(() => import('./AccountModal').then((m) => ({ default: m.AccountModal })));
const TeaTipModal = lazy(() => import('./TeaTipModal').then((m) => ({ default: m.TeaTipModal })));

interface TopUtilityBarProps {
  studio?: boolean;
  title?: string;
  subtitle?: string;
  description?: string;
  soundscapeName?: string;
  onPrev?: () => void;
  onNext?: () => void;
  prevTitle?: string;
  nextTitle?: string;
}

export function IconButton({
  label,
  active,
  onClick,
  children,
  disabled,
  className = '',
}: {
  label: string;
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-30 sm:h-10 sm:w-10 ${
        active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function ExportMenu({ onExported }: { onExported: () => void }) {
  const options = useStudioStore((s) => s.exportOptions);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!options.length) return null;
  return (
    <div ref={ref} className="relative">
      <IconButton label="Save & print" active={open} onClick={() => setOpen((o) => !o)}>
        <Download size={18} />
      </IconButton>
      {open && (
        <div className="fade-up absolute right-0 top-12 z-40 w-64 rounded-2xl border border-line bg-surface/95 p-1.5 shadow-2xl backdrop-blur-xl">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={busy !== null}
              onClick={async () => {
                setBusy(o.id);
                try {
                  const res = await o.run();
                  if (res !== false) onExported();
                } finally {
                  setBusy(null);
                  setOpen(false);
                }
              }}
              className="flex w-full flex-col items-start rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2 disabled:opacity-60"
            >
              <span className="text-sm text-ink">{busy === o.id ? 'Preparing…' : o.label}</span>
              {o.hint && <span className="text-xs text-muted">{o.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TopUtilityBar({
  studio = false,
  title,
  subtitle,
  description,
  soundscapeName,
  onPrev,
  onNext,
  prevTitle,
  nextTitle,
}: TopUtilityBarProps) {
  const theme = useStudioStore((s) => s.theme);
  const toggleTheme = useStudioStore((s) => s.toggleTheme);
  const audioOn = useStudioStore((s) => s.audioOn);
  const setAudioOn = useStudioStore((s) => s.setAudioOn);
  const breathing = useStudioStore((s) => s.breathing);
  const toggleBreathing = useStudioStore((s) => s.toggleBreathing);
  const zen = useStudioStore((s) => s.zen);
  const toggleZen = useStudioStore((s) => s.toggleZen);
  const userEmail = useStudioStore((s) => s.userEmail);
  const syncStatus = useStudioStore((s) => s.syncStatus);
  const { entitlements, isSanctuary } = useEntitlements();
  const hasUnlockedBook = isSanctuary || Object.keys(entitlements.books).length > 0;
  const [accountOpen, setAccountOpen] = useState(false);
  const [teaOpen, setTeaOpen] = useState(false);
  const [exportGratitude, setExportGratitude] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const infoRef = useRef<HTMLDivElement>(null);
  const gratitudeTimerRef = useRef<number | null>(null);

  const handleExported = () => {
    setExportGratitude(true);
    if (gratitudeTimerRef.current !== null) window.clearTimeout(gratitudeTimerRef.current);
    gratitudeTimerRef.current = window.setTimeout(() => setExportGratitude(false), 7500);
  };

  useEffect(
    () => () => {
      if (gratitudeTimerRef.current !== null) window.clearTimeout(gratitudeTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    setInfoOpen(false);
  }, [title]);

  useEffect(() => {
    if (!infoOpen) return;
    const onDown = (e: PointerEvent) => {
      if (infoRef.current && !infoRef.current.contains(e.target as Node)) setInfoOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setInfoOpen(false);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [infoOpen]);

  const toggleAudio = () => {
    if (audioOn) ambientRain.stop();
    else void ambientRain.start();
    setAudioOn(!audioOn);
  };

  const audioLabel = soundscapeName
    ? audioOn
      ? `Mute: ${soundscapeName}`
      : `Play: ${soundscapeName}`
    : audioOn
      ? 'Mute ambient music'
      : 'Play ambient music';

  return (
    <>
      <header
        className={`chrome chrome-top z-30 flex items-center gap-1.5 px-2.5 py-2.5 sm:gap-2 sm:px-5 sm:py-3 ${
          studio ? 'absolute inset-x-0 top-0' : 'relative mx-auto w-full max-w-6xl'
        }`}
      >
        {studio ? (
          <Link
            to="/"
            className="group flex items-center gap-2 rounded-full py-1 pl-1 pr-2 text-muted transition-colors hover:text-ink sm:pr-3"
            aria-label="Back to gallery"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full transition-colors group-hover:bg-surface-2">
              <ArrowLeft size={18} />
            </span>
            <span className="hidden lg:block">
              <Logo compact />
            </span>
          </Link>
        ) : (
          <Link to="/" aria-label="Samaadhiya home">
            <Logo />
          </Link>
        )}

        {studio && title && (
          <div
            ref={infoRef}
            className="relative flex min-w-0 flex-1 items-center gap-0.5 sm:justify-center sm:gap-1 md:absolute md:left-1/2 md:flex-none md:-translate-x-1/2"
          >
            {onPrev && (
              <IconButton
                label={prevTitle ? `Previous: ${prevTitle}` : 'Previous artwork'}
                onClick={onPrev}
                className="hidden h-8 w-8 sm:inline-flex"
              >
                <ChevronLeft size={17} />
              </IconButton>
            )}
            <button
              type="button"
              onClick={() => description && setInfoOpen((o) => !o)}
              disabled={!description}
              className="flex min-w-0 flex-col items-start rounded-2xl px-1.5 py-1 text-left transition-colors hover:bg-surface-2/70 disabled:cursor-default disabled:hover:bg-transparent sm:items-center sm:px-2 sm:text-center"
              title={description ? 'View artwork story' : undefined}
            >
              <h1 className="flex max-w-full items-center gap-1 font-serif text-sm font-normal leading-tight text-ink sm:max-w-none sm:gap-1.5 sm:text-lg">
                <span className="truncate">{title}</span>
                {description && <Info size={12} className="shrink-0 text-muted sm:h-[13px] sm:w-[13px]" />}
              </h1>
              {subtitle && <span className="hidden text-xs text-muted sm:block">{subtitle}</span>}
            </button>
            {onNext && (
              <IconButton
                label={nextTitle ? `Next: ${nextTitle}` : 'Next artwork'}
                onClick={onNext}
                className="hidden h-8 w-8 sm:inline-flex"
              >
                <ChevronRight size={17} />
              </IconButton>
            )}

            {infoOpen && description && (
              <div className="fade-up absolute left-1/2 top-14 z-40 w-72 -translate-x-1/2 rounded-2xl border border-line bg-surface/95 p-4 text-left shadow-2xl backdrop-blur-xl sm:w-80">
                <p className="font-serif text-lg leading-snug text-ink">{title}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{description}</p>
                {soundscapeName && (
                  <p className="mt-3 flex items-center gap-1.5 border-t border-line pt-2.5 text-[11px] text-accent">
                    <Music size={12} />
                    <span>Soundscape: {soundscapeName}</span>
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div className="ml-auto flex shrink-0 items-center gap-0.5">
          {!studio && (
            <>
              <Link
                to="/books"
                aria-label={hasUnlockedBook ? 'My E-Books' : 'Print Books'}
                className={`mr-0.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs transition-colors sm:mr-1 sm:px-3 ${
                  hasUnlockedBook
                    ? 'border-accent/40 bg-accent-soft/70 text-ink hover:border-accent'
                    : 'border-line bg-surface/80 text-muted hover:border-accent/40 hover:text-ink'
                }`}
              >
                <BookOpen size={14} className="text-accent" />
                <span className="hidden sm:inline">{hasUnlockedBook ? 'My E-Books' : 'Print Books'}</span>
              </Link>
              <Link
                to="/sanctuary"
                aria-label="Sanctuary"
                className="mr-0.5 inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-2.5 py-1.5 text-xs text-muted transition-colors hover:border-accent/40 hover:text-ink sm:mr-1.5 sm:px-3"
              >
                <Sparkles size={13} className="text-accent" />
                <span className="hidden md:inline">Sanctuary</span>
              </Link>
            </>
          )}
          {studio && (
            <IconButton label="Breathing ring (4-4-4)" active={breathing} onClick={toggleBreathing}>
              <Wind size={18} />
            </IconButton>
          )}
          <IconButton label={audioLabel} active={audioOn} onClick={toggleAudio}>
            {audioOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </IconButton>
          <IconButton label={theme === 'dark' ? 'Warm paper theme' : 'Warm dark theme'} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </IconButton>
          {studio && (
            <IconButton label="Zen mode (H)" active={zen} onClick={toggleZen}>
              {zen ? <Eye size={18} /> : <EyeOff size={18} />}
            </IconButton>
          )}
          {studio && <ExportMenu onExported={handleExported} />}
          <IconButton
            label={userEmail ? `Cloud sync · ${userEmail}` : 'Optional cloud sync'}
            active={Boolean(userEmail)}
            onClick={() => setAccountOpen(true)}
            className="relative"
          >
            {userEmail ? <Cloud size={18} /> : <User size={18} />}
            {userEmail && (
              <span
                className={`absolute right-2 top-2 h-2 w-2 rounded-full ${
                  syncStatus === 'syncing' ? 'animate-pulse bg-accent' : 'bg-accent'
                }`}
              />
            )}
          </IconButton>
        </div>
      </header>
      {accountOpen && (
        <Suspense fallback={null}>
          <AccountModal onClose={() => setAccountOpen(false)} />
        </Suspense>
      )}
      {exportGratitude && (
        <div className="chrome fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 sm:bottom-20">
          <div className="glass fade-up flex items-center gap-3 rounded-full border border-line px-4 py-2 text-xs text-ink shadow-lg">
            <span className="text-muted">Artwork saved ·</span>
            <button
              type="button"
              onClick={() => {
                setExportGratitude(false);
                setTeaOpen(true);
              }}
              className="inline-flex items-center gap-1.5 font-medium text-accent hover:underline"
            >
              <Coffee size={13} />
              <span>Gift a cup of tea?</span>
            </button>
            <button
              type="button"
              onClick={() => setExportGratitude(false)}
              aria-label="Dismiss"
              className="text-faint hover:text-ink"
            >
              <X size={13} />
            </button>
          </div>
        </div>
      )}
      {teaOpen && (
        <Suspense fallback={null}>
          <TeaTipModal onClose={() => setTeaOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
