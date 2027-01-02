/**
 * Production Gumroad product & entitlement helpers for Samaadhiya.
 * Verifies real Gumroad License Keys via our live Cloudflare Worker at
 * `POST /api/verify-license` (auto-detects Sanctuary OR Flagship Book keys).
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

export function clearBookEntitlement(bookId: string): void {
  const cur = loadEntitlements();
  const nextBooks = { ...cur.books };
  delete nextBooks[bookId];
  saveEntitlements({ ...cur, books: nextBooks });
}

/**
 * True when the user has Printable PDF access for a book (via Sanctuary or a
 * Square / A4 / Bundle PDF purchase). Online-only ($8) book licenses return false.
 */
export function hasBookPdfAccess(bookId: string, entitlements: StoredEntitlements): boolean {
  if (entitlements.sanctuary?.active) return true;
  const book = entitlements.books[bookId];
  if (!book) return false;
  const v = (book.variant ?? '').toLowerCase();
  if (!v || v.includes('online')) return false;
  return (
    v.includes('square') ||
    v.includes('a4') ||
    v.includes('bundle') ||
    v.includes('pdf') ||
    v.includes('print')
  );
}

export interface VerifyLicenseResult {
  ok: boolean;
  productType?: 'sanctuary' | 'flagshipBook';
  productId?: string;
  email?: string;
  variant?: string;
  recurrence?: string;
  error?: string;
}

const env = import.meta.env as Record<string, string | undefined>;
const VERIFY_ENDPOINT = env.VITE_LICENSE_VERIFY_URL || '/api/verify-license';

export async function verifyAndActivateLicense(
  licenseKey: string,
  preferredProductId?: string,
): Promise<VerifyLicenseResult> {
  const cleanKey = licenseKey.trim();
  if (!cleanKey || cleanKey.length < 8) {
    return { ok: false, error: 'Please paste your full Gumroad license key.' };
  }

  try {
    const res = await fetch(VERIFY_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productId: preferredProductId ?? '',
        licenseKey: cleanKey,
      }),
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error: 'License verification service is unavailable right now. Please try again shortly.',
      };
    }
    const data = (await res.json()) as VerifyLicenseResult;
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || 'We could not verify that license key. Please double-check your Gumroad receipt.',
      };
    }

    const cur = loadEntitlements();
    const isSanctuaryKey =
      data.productType === 'sanctuary' || data.productId === GUMROAD_PRODUCTS.sanctuary.productId;

    if (isSanctuaryKey) {
      saveEntitlements({
        ...cur,
        sanctuary: {
          active: true,
          licenseKey: cleanKey,
          email: data.email ?? '',
          recurrence: data.recurrence,
          verifiedAt: Date.now(),
        },
      });
    } else {
      saveEntitlements({
        ...cur,
        books: {
          ...cur.books,
          'complex-mandalas-world': {
            licenseKey: cleanKey,
            email: data.email ?? '',
            variant: data.variant,
            verifiedAt: Date.now(),
          },
        },
      });
    }

    return {
      ok: true,
      productType: isSanctuaryKey ? 'sanctuary' : 'flagshipBook',
      productId: data.productId,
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
