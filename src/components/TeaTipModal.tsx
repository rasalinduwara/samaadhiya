import { useEffect, useState } from 'react';
import { Coffee, ExternalLink, Heart, X } from 'lucide-react';

const GUMROAD_TEA_URL = 'https://rasalind.gumroad.com/l/gift-a-cup-of-tea';

const TEA_TIERS = [
  { id: 'tea5' as const, amount: 5, label: 'Cup of Ceylon Tea', note: 'A warm thank-you' },
  { id: 'pot9' as const, amount: 9, label: 'Afternoon Teapot', note: 'Helps cover monthly hosting' },
  { id: 'patron15' as const, amount: 15, label: 'Sanctuary Patron', note: 'Funds new cultural mandalas' },
];

export function TeaTipModal({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState<'tea5' | 'pot9' | 'patron15'>('pot9');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const tier = TEA_TIERS.find((t) => t.id === selected) ?? TEA_TIERS[1];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Gift a cup of tea"
    >
      <div className="glass fade-up w-full max-w-sm rounded-3xl p-6 text-left">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
              <Coffee size={17} />
            </span>
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-accent">Support the Sanctuary</p>
              <h2 className="font-serif text-2xl font-normal text-ink">Gift a Cup of Tea</h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <p className="text-xs leading-relaxed text-muted">
            Samaadhiya is free and ad-free by design. If a coloring session brought you a few quiet minutes, you can
            leave a small one-time tip to help keep the servers humming.
          </p>

          <div className="grid grid-cols-3 gap-2">
            {TEA_TIERS.map((t) => {
              const active = selected === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelected(t.id)}
                  className={`rounded-2xl border px-2.5 py-3 text-center transition-colors ${
                    active
                      ? 'border-accent bg-accent-soft/80 text-ink'
                      : 'border-line bg-bg/70 text-muted hover:border-muted/40 hover:text-ink'
                  }`}
                >
                  <span className="block font-serif text-xl text-accent">${t.amount}</span>
                  <span className="mt-0.5 block text-[10px] leading-tight">{t.label}</span>
                </button>
              );
            })}
          </div>

          <p className="text-center text-[11px] text-faint">{tier.note}</p>

          <a
            href={`${GUMROAD_TEA_URL}?price=${tier.amount}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 text-xs font-medium text-[#1A1918] transition-transform hover:scale-[1.01]"
          >
            <Heart size={14} />
            <span>Gift ${tier.amount} via Gumroad</span>
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </div>
  );
}
