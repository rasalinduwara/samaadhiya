import { useEffect, useState } from 'react';

const PHASES = ['Inhale', 'Hold', 'Exhale'] as const;

/**
 * A soft 4-4-4 breathing halo. Sits behind the artwork (pointer-events: none)
 * and shows a gentle cue label. Size is the diameter in CSS units.
 */
export function BreathingRing({ size }: { size: string }) {
  const [start] = useState(() => performance.now());
  const [phase, setPhase] = useState(0);
  const [count, setCount] = useState(4);

  useEffect(() => {
    const id = window.setInterval(() => {
      const t = (performance.now() - start) % 12000;
      setPhase(Math.floor(t / 4000));
      setCount(4 - Math.floor((t % 4000) / 1000));
    }, 200);
    return () => clearInterval(id);
  }, [start]);

  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
      <div
        className="breathing-halo rounded-full"
        style={{
          width: size,
          height: size,
          background: 'radial-gradient(circle, transparent 58%, var(--accent-soft) 66%, transparent 72%)',
          boxShadow: '0 0 80px 10px var(--accent-soft)',
        }}
      />
      <div className="fixed left-4 top-[4.75rem] z-20 sm:left-6">
        <span className="glass flex items-center gap-2 rounded-full px-4 py-1.5 text-sm tracking-wide text-ink" aria-live="polite">
          <span className="font-serif text-base">{PHASES[phase]}</span>
          <span className="tabular-nums text-muted">{count}</span>
        </span>
      </div>
    </div>
  );
}
