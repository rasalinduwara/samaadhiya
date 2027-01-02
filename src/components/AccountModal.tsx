import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Check, Cloud, CloudOff, Lock, LogOut, Mail, RefreshCw, Sparkles, X } from 'lucide-react';
import { isCloudConfigured } from '../lib/supabase';
import { signInWithGoogle, signInWithMagicLink, signOutCloud, syncAll } from '../store/cloudSync';
import { useStudioStore } from '../store/useStudioStore';
import { useEntitlements } from '../hooks/useEntitlements';

export function AccountModal({ onClose }: { onClose: () => void }) {
  const userEmail = useStudioStore((s) => s.userEmail);
  const syncStatus = useStudioStore((s) => s.syncStatus);

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isSanctuary } = useEntitlements();
  const { pathname } = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const err = await signInWithMagicLink(email);
    setBusy(false);
    if (err) setError(err);
    else setSent(true);
  };

  const handleGoogle = async () => {
    setError(null);
    setBusy(true);
    const err = await signInWithGoogle();
    setBusy(false);
    if (err) setError(err);
  };

  const handleSignOut = async () => {
    setBusy(true);
    await signOutCloud();
    setBusy(false);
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
      aria-label="Cloud sync & account"
    >
      <div className="glass fade-up w-full max-w-sm rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {isCloudConfigured ? <Cloud size={18} className="text-accent" /> : <CloudOff size={18} className="text-muted" />}
            <h2 className="font-serif text-2xl text-ink">Cloud Sync</h2>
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

        {!isSanctuary && !userEmail ? (
          <div className="mt-4 space-y-3 text-xs">
            <p className="leading-relaxed text-muted">
              Your mandalas and drawings are already saved automatically on this device for free — no account needed.
            </p>
            <div className="rounded-2xl border border-accent/30 bg-accent-soft/50 p-4">
              <p className="flex items-center gap-1.5 font-medium text-ink">
                <Lock size={13} className="text-accent" />
                <span>Multi-device Cloud Sync · Sanctuary Perk</span>
              </p>
              <p className="mt-1 leading-relaxed text-muted">
                Sync your colored mandalas, saved custom creations, and palettes across phone, tablet, and desktop with
                Samaadhiya Sanctuary.
              </p>
              {pathname !== '/sanctuary' && (
                <Link
                  to="/sanctuary"
                  onClick={onClose}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-xs font-medium text-[#1A1918]"
                >
                  <Sparkles size={12} />
                  <span>Explore Sanctuary · $6/mo</span>
                </Link>
              )}
            </div>
          </div>
        ) : !isCloudConfigured ? (
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-muted">
            <p>Your mandalas and custom palettes are already saved automatically on this device.</p>
            <p className="rounded-2xl bg-surface-2/70 p-3.5 text-xs">
              To enable optional cross-device sync, connect your Supabase project by setting{' '}
              <code className="text-ink">VITE_SUPABASE_URL</code> and{' '}
              <code className="text-ink">VITE_SUPABASE_ANON_KEY</code> and redeploying.
            </p>
          </div>
        ) : userEmail ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-2xl bg-surface-2/70 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-muted">Signed in as</p>
              <p className="mt-1 truncate text-sm font-medium text-ink">{userEmail}</p>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-muted">
                {syncStatus === 'syncing' && (
                  <>
                    <RefreshCw size={12} className="animate-spin text-accent" /> Syncing your mandalas & palettes…
                  </>
                )}
                {syncStatus === 'synced' && (
                  <>
                    <Check size={12} className="text-accent" /> All progress & palettes synced
                  </>
                )}
                {syncStatus === 'error' && <span className="text-accent">Sync paused — saved locally on this device</span>}
                {syncStatus === 'idle' && 'Ready to sync'}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={syncStatus === 'syncing'}
                onClick={() => void syncAll()}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-surface-2 px-4 py-2.5 text-sm text-ink transition-colors hover:bg-accent-soft hover:text-accent disabled:opacity-50"
              >
                <RefreshCw size={14} className={syncStatus === 'syncing' ? 'animate-spin' : ''} />
                Sync now
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSignOut()}
                className="flex items-center gap-1.5 rounded-full px-4 py-2.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <LogOut size={14} />
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-sm leading-relaxed text-muted">
              Sign in optionally to keep your colored mandalas and custom palettes in sync across devices.
            </p>

            {sent ? (
              <div className="rounded-2xl bg-accent-soft p-4 text-sm text-ink">
                <p className="font-medium">Check your inbox</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  We sent a one-click sign-in link to <span className="text-ink">{email}</span>.
                </p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleGoogle()}
                  className="flex w-full items-center justify-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-sm font-medium text-bg transition-transform hover:scale-[1.01] disabled:opacity-60"
                >
                  Continue with Google
                </button>

                <div className="flex items-center gap-3 text-xs text-faint">
                  <span className="h-px flex-1 bg-line" />
                  <span>or email magic link</span>
                  <span className="h-px flex-1 bg-line" />
                </div>

                <form onSubmit={(e) => void handleMagicLink(e)} className="space-y-2.5">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-2xl border border-line bg-bg px-4 py-2.5 text-sm text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-surface-2 px-4 py-2.5 text-sm text-ink transition-colors hover:bg-accent-soft hover:text-accent disabled:opacity-60"
                  >
                    <Mail size={15} />
                    {busy ? 'Sending link…' : 'Send magic link'}
                  </button>
                </form>
              </>
            )}

            {error && <p className="text-xs text-accent">{error}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
