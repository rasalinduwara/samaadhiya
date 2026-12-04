import { useEffect, useRef, useState } from 'react';
import { ChevronUp, Palette as PaletteIcon, Plus } from 'lucide-react';
import { PALETTES, getPalette } from '../constants/palettes';
import { useStudioStore } from '../store/useStudioStore';

/** Bottom floating toolbar shell, shared across studios. Fades away in Zen Mode. */
export function FloatingDock({ children }: { children: React.ReactNode }) {
  return (
    <div className="chrome chrome-bottom pointer-events-none absolute inset-x-0 bottom-0 z-30 flex justify-center px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="glass pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-x-1 gap-y-1.5 rounded-3xl px-2 py-2 sm:flex-nowrap sm:rounded-full sm:px-3">
        {children}
      </div>
    </div>
  );
}

export function DockDivider() {
  return <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />;
}

export function DockGroup({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`flex items-center gap-0.5 ${className}`}>{children}</div>;
}

/** Palette swatches, palette switcher, and the subtle custom color picker. */
export function PaletteBar({ dimmed = false }: { dimmed?: boolean }) {
  const paletteId = useStudioStore((s) => s.paletteId);
  const color = useStudioStore((s) => s.color);
  const customColor = useStudioStore((s) => s.customColor);
  const setColor = useStudioStore((s) => s.setColor);
  const setPalette = useStudioStore((s) => s.setPalette);
  const palette = getPalette(paletteId);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  const isCustomActive = !palette.colors.includes(color) && color === customColor;

  return (
    <div ref={ref} className={`relative flex items-center gap-1 transition-opacity ${dimmed ? 'opacity-50' : ''}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`flex h-10 items-center gap-1 rounded-full px-2.5 text-muted transition-colors hover:bg-surface-2 hover:text-ink ${open ? 'bg-surface-2 text-ink' : ''}`}
        aria-label={`Palette: ${palette.name}. Change palette`}
        title="Change palette"
      >
        <PaletteIcon size={17} />
        <ChevronUp size={13} className={`transition-transform ${open ? '' : 'rotate-180'}`} />
      </button>

      <div className="flex items-center gap-1" role="radiogroup" aria-label={`${palette.name} colors`}>
        {palette.colors.map((c) => {
          const active = c === color;
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={`Color ${c}`}
              onClick={() => setColor(c)}
              className="relative flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9"
            >
              <span
                className={`block rounded-full transition-all duration-200 ${active ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-6 w-6 sm:h-7 sm:w-7'}`}
                style={{
                  background: c,
                  boxShadow: active ? `0 0 0 2px var(--bg), 0 0 0 3.5px ${c}` : 'inset 0 0 0 1px rgba(0,0,0,0.12)',
                }}
              />
            </button>
          );
        })}
        <label
          className="relative flex h-8 w-8 cursor-pointer items-center justify-center rounded-full sm:h-9 sm:w-9"
          title="Custom color"
        >
          <span
            className="flex h-6 w-6 items-center justify-center rounded-full sm:h-7 sm:w-7"
            style={{
              background: isCustomActive ? customColor : `conic-gradient(from 0deg, #C87A5B, #D6CFA3, #7FA087, #8FB3B0, #8796C2, #A08DB8, #C87A5B)`,
              boxShadow: isCustomActive ? `0 0 0 2px var(--bg), 0 0 0 3.5px ${customColor}` : undefined,
              opacity: isCustomActive ? 1 : 0.75,
            }}
          >
            {!isCustomActive && <Plus size={12} className="text-[#2C2926]" />}
          </span>
          <input
            type="color"
            value={customColor}
            onChange={(e) => setColor(e.target.value.toUpperCase(), true)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            aria-label="Choose a custom color"
          />
        </label>
      </div>

      {open && (
        <div className="glass fade-up absolute bottom-14 left-0 z-40 w-64 rounded-2xl p-1.5">
          {PALETTES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPalette(p.id);
                setOpen(false);
              }}
              className={`flex w-full flex-col gap-1.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-surface-2 ${
                p.id === paletteId ? 'bg-surface-2' : ''
              }`}
            >
              <span className="text-sm text-ink">{p.name}</span>
              <span className="flex gap-1">
                {p.colors.map((c) => (
                  <span key={c} className="h-4 w-4 rounded-full" style={{ background: c }} />
                ))}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
