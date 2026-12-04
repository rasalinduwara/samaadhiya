import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { Palette } from '../constants/palettes';

interface PaletteEditorModalProps {
  initial?: Palette | null;
  seedColors: readonly string[];
  onSave: (data: { id?: string; name: string; colors: string[] }) => void;
  onClose: () => void;
}

function hslToHex(h: number, s: number, l: number): string {
  const sn = s / 100;
  const ln = l / 100;
  const a = sn * Math.min(ln, 1 - ln);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = ln - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * c)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

/** Generates a calm, low-stimulation 8-color analogous/earth harmony. */
function randomCalmHarmony(): string[] {
  const base = Math.floor(Math.random() * 360);
  const offsets = [0, 14, -14, 28, -28, 165, 180, 195];
  const lights = [52, 65, 42, 74, 34, 58, 70, 44];
  const sats = [36, 30, 34, 24, 28, 26, 22, 30];
  return offsets.map((off, i) => hslToHex((base + off + 360) % 360, sats[i]!, lights[i]!));
}

export function PaletteEditorModal({ initial, seedColors, onSave, onClose }: PaletteEditorModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [colors, setColors] = useState<string[]>(() => {
    const src = initial?.colors ?? seedColors;
    return Array.from({ length: 8 }, (_, i) => (src[i] ?? '#B8A992').toUpperCase());
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const updateColor = (index: number, hex: string) => {
    setColors((prev) => prev.map((c, i) => (i === index ? hex.toUpperCase() : c)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ id: initial?.id, name: name.trim() || 'My Palette', colors });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={initial ? 'Edit custom palette' : 'Create custom palette'}
    >
      <form onSubmit={handleSubmit} className="glass fade-up w-full max-w-md rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl text-ink">{initial ? 'Edit Palette' : 'New Palette'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <label className="mt-5 block">
          <span className="text-xs uppercase tracking-[0.2em] text-muted">Palette name</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Evening Tea, Ocean Mist"
            maxLength={32}
            autoFocus
            className="mt-2 w-full rounded-2xl border border-line bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </label>

        <div className="mt-5">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase tracking-[0.2em] text-muted">8 colors · tap any swatch</span>
            <button
              type="button"
              onClick={() => setColors(randomCalmHarmony())}
              className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs text-accent transition-colors hover:bg-accent-soft"
            >
              <Sparkles size={12} /> Calm harmony
            </button>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-3">
            {colors.map((hex, i) => (
              <label
                key={i}
                className="group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl bg-surface-2/60 p-2.5 transition-colors hover:bg-surface-2"
              >
                <span
                  className="h-10 w-10 rounded-full shadow-sm transition-transform group-hover:scale-105"
                  style={{
                    background: hex,
                    boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.14)',
                  }}
                />
                <span className="font-mono text-[10px] text-muted">{hex}</span>
                <input
                  type="color"
                  value={hex}
                  onChange={(e) => updateColor(i, e.target.value)}
                  aria-label={`Swatch ${i + 1} color`}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.02]"
          >
            Save palette
          </button>
        </div>
      </form>
    </div>
  );
}
