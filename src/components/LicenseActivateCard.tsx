import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, KeyRound } from 'lucide-react';
import {
  clearBookEntitlement,
  clearSanctuaryEntitlement,
  verifyAndActivateLicense,
} from '../data/entitlements';
import { useEntitlements } from '../hooks/useEntitlements';

export function LicenseActivateCard({
  preferredProductId,
  heading = 'Already purchased on Gumroad?',
  subheading = 'Paste the License Key from your Gumroad receipt email to unlock Sanctuary or Complex Mandalas of the World on this device.',
  onActivated,
}: {
  preferredProductId?: string;
  heading?: string;
  subheading?: string;
  onActivated?: (productType: 'sanctuary' | 'flagshipBook') => void;
}) {
  const { entitlements } = useEntitlements();
  const [licenseInput, setLicenseInput] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hasSanctuary = Boolean(entitlements.sanctuary?.active);
  const hasFlagship = Boolean(entitlements.books['complex-mandalas-world']);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setVerifying(true);
    const res = await verifyAndActivateLicense(licenseInput, preferredProductId);
    setVerifying(false);
    if (!res.ok || !res.productType) {
      setError(res.error ?? 'Could not verify that license key.');
      return;
    }
    setLicenseInput('');
    const label =
      res.productType === 'sanctuary'
        ? 'Samaadhiya Sanctuary unlocked on this device.'
        : 'Complex Mandalas of the World unlocked on this device (all 53 Intricate & Deep Focus plates).';
    setSuccessMsg(label);
    onActivated?.(res.productType);
  };

  return (
    <section
      id="activate"
      aria-label="Activate Gumroad license key"
      className="rounded-3xl border border-line bg-surface/80 p-6"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <KeyRound size={17} />
        </span>
        <div>
          <h3 className="font-serif text-xl font-normal text-ink">{heading}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted">{subheading}</p>
        </div>
      </div>

      {/* Active entitlements summary */}
      {(hasSanctuary || hasFlagship) && (
        <div className="mt-4 space-y-2">
          {hasSanctuary && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent/35 bg-accent-soft/60 px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2 text-ink">
                <Check size={14} className="text-accent" />
                <span>
                  <strong>Samaadhiya Sanctuary</strong> active
                  {entitlements.sanctuary?.email ? ` · ${entitlements.sanctuary.email}` : ''}
                </span>
              </span>
              <div className="flex items-center gap-3">
                <Link
                  to="/books/complex-mandalas-world/read"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  <span>Open E-Book</span>
                  <ArrowRight size={12} />
                </Link>
                <button
                  type="button"
                  onClick={clearSanctuaryEntitlement}
                  className="text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
          {hasFlagship && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-accent/35 bg-accent-soft/60 px-4 py-2.5 text-xs">
              <span className="inline-flex items-center gap-2 text-ink">
                <Check size={14} className="text-accent" />
                <span>
                  <strong>Complex Mandalas of the World</strong> unlocked
                  {entitlements.books['complex-mandalas-world']?.email
                    ? ` · ${entitlements.books['complex-mandalas-world'].email}`
                    : ''}
                </span>
              </span>
              <div className="flex items-center gap-3">
                <Link
                  to="/books/complex-mandalas-world/read"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  <span>Open E-Book</span>
                  <ArrowRight size={12} />
                </Link>
                <button
                  type="button"
                  onClick={() => clearBookEntitlement('complex-mandalas-world')}
                  className="text-[11px] text-muted underline-offset-2 hover:text-ink hover:underline"
                >
                  Remove
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Verification form */}
      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={licenseInput}
          onChange={(e) => setLicenseInput(e.target.value)}
          placeholder="Paste Gumroad License Key (e.g. XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX)"
          aria-label="Gumroad license key"
          className="min-w-0 flex-1 rounded-2xl border border-line bg-bg px-4 py-2.5 font-mono text-xs text-ink placeholder:text-faint focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={verifying || !licenseInput.trim()}
          className="shrink-0 rounded-2xl bg-accent px-5 py-2.5 text-xs font-medium text-[#1A1918] transition-transform hover:scale-[1.01] disabled:opacity-45"
        >
          {verifying ? 'Verifying…' : 'Verify & Unlock'}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2.5 text-xs text-[#E8A592]">
          {error}
        </p>
      )}
      {successMsg && (
        <p role="status" className="mt-2.5 flex items-center gap-1.5 text-xs text-accent">
          <Check size={14} />
          <span>{successMsg}</span>
        </p>
      )}
    </section>
  );
}
