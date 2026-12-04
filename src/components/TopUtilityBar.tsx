import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Cloud, Download, Eye, EyeOff, Moon, Sun, User, Volume2, VolumeX, Wind } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { ambientRain } from '../engine/audioEngine';
import { navigate } from '../hooks/useHashRoute';
import { Logo } from './Logo';
import { AccountModal } from './AccountModal';

interface TopUtilityBarProps {
  studio?: boolean;
  title?: string;
  subtitle?: string;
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
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-30 ${
        active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink'
      } ${className}`}
    >
      {children}
    </button>
  );
}

function ExportMenu() {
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
        <div className="glass fade-up absolute right-0 top-12 z-40 w-64 rounded-2xl p-1.5">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              disabled={busy !== null}
              onClick={async () => {
                setBusy(o.id);
                try {
                  await o.run();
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

export function TopUtilityBar({ studio = false, title, subtitle }: TopUtilityBarProps) {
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
  const [accountOpen, setAccountOpen] = useState(false);

  const toggleAudio = () => {
    if (audioOn) ambientRain.stop();
    else void ambientRain.start();
    setAudioOn(!audioOn);
  };

  return (
    <>
      <header
        className={`chrome chrome-top z-30 flex items-center gap-2 px-3 py-3 sm:px-5 ${
          studio ? 'absolute inset-x-0 top-0' : 'relative mx-auto w-full max-w-6xl'
        }`}
      >
        {studio ? (
          <button
            type="button"
            onClick={() => navigate('/')}
            className="group flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-muted transition-colors hover:text-ink"
            aria-label="Back to gallery"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full transition-colors group-hover:bg-surface-2">
              <ArrowLeft size={18} />
            </span>
            <span className="hidden sm:block">
              <Logo compact />
            </span>
          </button>
        ) : (
          <a href="#/" aria-label="Samaadhiya home">
            <Logo />
          </a>
        )}

        {studio && title && (
          <div className="pointer-events-none absolute left-1/2 hidden -translate-x-1/2 flex-col items-center md:flex">
            <span className="font-serif text-lg leading-tight text-ink">{title}</span>
            {subtitle && <span className="text-xs text-muted">{subtitle}</span>}
          </div>
        )}

        <div className="ml-auto flex items-center gap-0.5">
          {studio && (
            <IconButton label="Breathing ring (4-4-4)" active={breathing} onClick={toggleBreathing}>
              <Wind size={18} />
            </IconButton>
          )}
          <IconButton label={audioOn ? 'Mute ambient rain' : 'Play ambient rain'} active={audioOn} onClick={toggleAudio}>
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
          {studio && <ExportMenu />}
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
      {accountOpen && <AccountModal onClose={() => setAccountOpen(false)} />}
    </>
  );
}
