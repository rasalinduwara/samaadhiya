/**
 * Production Gumroad product & entitlement helpers for Samaadhiya.
 * Verifies real Gumroad License Keys via our serverless verifier endpoint
 * (Cloudflare Pages Function `/api/verify-license` or configured Worker URL).
 */

export const GUMROAD_PRODUCTS = {
  sanctuary: {
    productId: 'xjb_djaoQz0aW1kWE1qh3w==',
    permalink: 'https://rasalind.gumroad.com/l/samaadhiya-sanctuary',
  },
  flagshipBook: {
    productId: 'Hr30XhF-eccEBYc15ypYvw==',
    permalink: 'https://rasalind.gumroad.com/l/complex-mandalas-world',
  },
  tipJar: {
    permalink: 'https://rasalind.gumroad.com/l/gift-a-cup-of-tea',
  },
} as const;

const ENTITLEMENTS_KEY = 'samaadhiya_entitlements_v1';

export interface StoredEntitlements {
  sanctuary?: {
    active: boolean;
    licenseKey: string;
    email: string;
    recurrence?: string;
    verifiedAt: number;
  };
  books: Record<
    string,
    {
      licenseKey: string;
      email: string;
      variant?: string;
      verifiedAt: number;
    }
  >;
}

export function loadEntitlements(): StoredEntitlements {
  try {
    const raw = localStorage.getItem(ENTITLEMENTS_KEY);
    if (!raw) return { books: {} };
    const parsed = JSON.parse(raw) as Partial<StoredEntitlements>;
    return {
      sanctuary: parsed.sanctuary?.active ? parsed.sanctuary : undefined,
      books: parsed.books && typeof parsed.books === 'object' ? parsed.books : {},
    };
  } catch {
    return { books: {} };
  }
}

export function saveEntitlements(next: StoredEntitlements): void {
  try {
    localStorage.setItem(ENTITLEMENTS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event('samaadhiya:entitlements-change'));
  } catch {
    // ignore storage quota errors
  }
}

export function clearSanctuaryEntitlement(): void {
  const cur = loadEntitlements();
  saveEntitlements({ ...cur, sanctuary: undefined });
}

export interface VerifyLicenseResult {
  ok: boolean;
  email?: string;
  variant?: string;
  recurrence?: string;
  error?: string;
}

const env = import.meta.env as Record<string, string | undefined>;
const VERIFY_ENDPOINT = env.VITE_LICENSE_VERIFY_URL || '/api/verify-license';

export async function verifyGumroadLicense(
  productId: string,
  licenseKey: string,
): Promise<VerifyLicenseResult> {
  const cleanKey = licenseKey.trim();
  if (!cleanKey) {
    return { ok: false, error: 'Please paste your Gumroad license key.' };
  }

  try {
    const res = await fetch(VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, licenseKey: cleanKey }),
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error: 'License verification service is not reachable yet. Please try again shortly.',
      };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      email?: string;
      variant?: string;
      recurrence?: string;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || 'We could not verify that license key. Please double-check your Gumroad receipt.',
      };
    }
    return {
      ok: true,
      email: data.email,
      variant: data.variant,
      recurrence: data.recurrence,
    };
  } catch {
    return {
      ok: false,
      error: 'Could not connect to verify your license key. Please check your internet connection.',
    };
  }
}
