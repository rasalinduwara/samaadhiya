import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Cloud,
  Compass,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  KeyRound,
  Sparkles,
} from 'lucide-react';
import {
  GUMROAD_PRODUCTS,
  clearSanctuaryEntitlement,
  loadEntitlements,
  saveEntitlements,
  verifyGumroadLicense,
  type StoredEntitlements,
} from '../data/entitlements';
import { TopUtilityBar } from './TopUtilityBar';
import { Footer } from './Footer';
import { SeoHead } from './SeoHead';

const PERKS = [
  {
    icon: BookOpen,
    title: 'All Printable True-Vector PDF Books',
    body: 'Instant access to every Square 8.5×8.5 in and marker-safe A4 Single-Sided PDF edition as we release each volume.',
  },
  {
    icon: ImageIcon,
    title: 'Watermark-Free 4K Wallpapers',
    body: 'Export your colored mandalas and generated creations as crisp, clean 9:16 phone and 16:9 desktop wallpapers.',
  },
  {
    icon: Cloud,
    title: 'Cloud-Synced Custom Mandalas',
    body: 'Save unlimited custom generated mandalas and resume coloring seamlessly across phone, tablet, and desktop.',
  },
  {
    icon: Compass,
    title: 'Exclusive Deep Focus & Soundscapes',
    body: 'Full access to intricate collector plates, regional heritage palettes, and handcrafted world soundscapes.',
  },
];

export function SanctuaryPage() {
  const [plan, setPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [entitlements, setEntitlements] = useState<StoredEntitlements>(() => loadEntitlements());
  const [licenseInput, setLicenseInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyError, setVerifyError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const sanctuary = entitlements.sanctuary;

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    setVerifying(true);
    const res = await verifyGumroadLicense(GUMROAD_PRODUCTS.sanctuary.productId, licenseInput);
    setVerifying(false);
    if (!res.ok) {
      setVerifyError(res.error ?? 'Could not verify license key.');
      return;
    }
    const next: StoredEntitlements = {
      ...loadEntitlements(),
      sanctuary: {
        active: true,
        licenseKey: licenseInput.trim(),
        email: res.email ?? '',
        recurrence: res.recurrence,
        verifiedAt: Date.now(),
      },
    };
    saveEntitlements(next);
    setEntitlements(next);
    setLicenseInput('');
    showToast('Welcome to Samaadhiya Sanctuary — membership activated on this device.');
  };

  const handleDisconnect = () => {
    clearSanctuaryEntitlement();
    setEntitlements(loadEntitlements());
    showToast('Sanctuary license removed from this device.');
  };

  const checkoutUrl = `${GUMROAD_PRODUCTS.sanctuary.permalink}?wanted=true`;

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <SeoHead
        title="Samaadhiya Sanctuary — Optional Supporter Membership"
        description="Core coloring stays 100% free and ad-free. Join Samaadhiya Sanctuary ($6/mo or $39/yr) to unlock printable PDF books, watermark-free 4K wallpapers, and cloud sync."
        pathname="/sanctuary"
      />

      <TopUtilityBar />

      <main className="mx-auto max-w-4xl px-4 pb-24 pt-20 sm:px-6 sm:pt-24">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-xs text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <ArrowLeft size={14} />
            <span>Back to Gallery</span>
          </Link>

          <span className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3.5 py-1.5 text-xs text-accent">
            <Sparkles size={13} />
            <span>Optional Supporter Tier · Zero Ads Forever</span>
          </span>
        </div>

        {/* Serene Header */}
        <header className="mt-10 text-center">
          <p className="text-xs uppercase tracking-[0.28em] text-accent">Samaadhiya Sanctuary</p>
          <h1 className="mx-auto mt-2 max-w-xl font-serif text-4xl font-normal leading-tight text-ink sm:text-5xl">
            Keep the Sanctuary Calm, Free &amp; Ad-Free
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
            Core coloring, radial drawing, and the mandala generator stay free with zero ads or pop-ups. Sanctuary is a
            quiet supporter membership for anyone who wants printable books, 4K exports, and deeper calm included.
          </p>
        </header>

        {/* Pricing Card */}
        <section className="mx-auto mt-10 max-w-xl rounded-[2.25rem] border border-line bg-surface p-6 sm:p-8">
          <div className="flex justify-center">
            <div className="inline-flex rounded-full border border-line bg-bg p-1">
              <button
                type="button"
                onClick={() => setPlan('monthly')}
                className={`rounded-full px-4 py-1.5 text-xs transition-colors ${
                  plan === 'monthly' ? 'bg-surface-2 font-medium text-ink' : 'text-muted hover:text-ink'
                }`}
              >
                Monthly · $6/mo
              </button>
              <button
                type="button"
                onClick={() => setPlan('yearly')}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs transition-colors ${
                  plan === 'yearly' ? 'bg-accent font-medium text-[#1A1918]' : 'text-muted hover:text-ink'
                }`}
              >
                <span>Yearly · $39/yr</span>
                <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[10px]">Save 46%</span>
              </button>
            </div>
          </div>

          <div className="mt-6 text-center">
            <p className="font-serif text-5xl font-normal text-ink">
              {plan === 'yearly' ? '$39' : '$6'}
              <span className="text-lg text-muted">{plan === 'yearly' ? ' / year' : ' / month'}</span>
            </p>
            <p className="mt-1 text-xs text-muted">
              {plan === 'yearly'
                ? 'Just $3.25/month · Cancel anytime in one click'
                : 'Simple monthly support · Cancel anytime in one click'}
            </p>
          </div>

          {sanctuary ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-start gap-3 rounded-2xl border border-accent/40 bg-accent-soft/70 p-4">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-[#1A1918]">
                  <Check size={14} />
                </span>
                <div className="text-xs leading-relaxed text-ink">
                  <p className="font-medium">Sanctuary Active on this device</p>
                  {sanctuary.email && <p className="mt-0.5 text-muted">Verified for {sanctuary.email}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/books"
                  className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-[#1A1918]"
                >
                  <BookOpen size={16} />
                  <span>Explore Print Books</span>
                </Link>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  className="rounded-full bg-surface-2 px-4 py-3 text-xs text-muted transition-colors hover:text-ink"
                >
                  Remove license from device
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 text-sm font-medium text-[#1A1918] transition-transform hover:scale-[1.01]"
              >
                <Heart size={15} />
                <span>Join Sanctuary via Gumroad · {plan === 'yearly' ? '$39/yr' : '$6/mo'}</span>
                <ExternalLink size={14} />
              </a>

              {/* Real Gumroad License Key Activation */}
              <form onSubmit={handleVerify} className="border-t border-line pt-5">
                <label className="block">
                  <span className="flex items-center gap-1.5 text-xs font-medium text-ink">
                    <KeyRound size={13} className="text-accent" />
                    Already a Sanctuary member? Activate with your Gumroad License Key
                  </span>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={licenseInput}
                      onChange={(e) => setLicenseInput(e.target.value)}
                      placeholder="XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX"
                      className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-3.5 py-2 font-mono text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={verifying || !licenseInput.trim()}
                      className="shrink-0 rounded-2xl bg-surface-2 px-4 py-2 text-xs font-medium text-ink transition-colors hover:bg-bg disabled:opacity-40"
                    >
                      {verifying ? 'Verifying…' : 'Activate'}
                    </button>
                  </div>
                </label>
                {verifyError && (
                  <p role="alert" className="mt-2 text-xs text-[#E8A592]">
                    {verifyError}
                  </p>
                )}
              </form>
            </div>
          )}
        </section>

        {/* Perks Grid */}
        <section className="mt-12 grid gap-4 sm:grid-cols-2" aria-label="Sanctuary member perks">
          {PERKS.map((p) => {
            const Icon = p.icon;
            return (
              <div key={p.title} className="rounded-3xl border border-line bg-surface/70 p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Icon size={18} />
                </span>
                <h2 className="mt-4 font-serif text-2xl font-normal text-ink">{p.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{p.body}</p>
              </div>
            );
          })}
        </section>
      </main>

      <Footer />

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <p className="glass fade-up rounded-full px-5 py-2.5 text-xs text-ink sm:text-sm">{toast}</p>
        </div>
      )}
    </div>
  );
}
