/**
 * Cloudflare Worker / Pages Function reference: POST /api/verify-license
 * Deployed live on Cloudflare Worker `samaadhiya-license-api`.
 * Supports:
 *   1. Complimentary VIP keys (`SAMA-VIP-...`) verified via Supabase RPC `verify_vip_key`
 *   2. Gumroad License Keys verified against Gumroad v2 API (auto-detects Sanctuary & Flagship Book)
 *   3. Automatic masked activation logging via Supabase RPC `log_license_event` (skipped when `dryRun: true`)
 */

const ALLOWED_PRODUCT_IDS = new Set([
  'xjb_djaoQz0aW1kWE1qh3w==', // Samaadhiya Sanctuary
  'Hr30XhF-eccEBYc15ypYvw==', // Complex Mandalas of the World
]);

const SUPABASE_URL = 'https://nmgglkiefercmplzighp.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_tZ3YuPIJ1v32Lh4mRDMSZg_flxBLirl';

function corsHeaders(origin: string): Record<string, string> {
  const allow =
    origin === 'https://samaadhiya.com' ||
    origin === 'https://www.samaadhiya.com' ||
    origin === 'http://localhost:4173' ||
    origin === 'http://localhost:5173'
      ? origin
      : 'https://samaadhiya.com';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json',
  };
}

function maskKey(key: string): string {
  const clean = key.trim();
  if (clean.length <= 8) return '****';
  return `${clean.slice(0, 4)}-****-${clean.slice(-4)}`;
}

async function callSupabaseRpc(fnName: string, payload: Record<string, unknown>): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    return null;
  }
}

async function verifySingle(productId: string, licenseKey: string) {
  const form = new URLSearchParams({
    product_id: productId,
    license_key: licenseKey,
    increment_uses_count: 'false',
  });
  const res = await fetch('https://api.gumroad.com/v2/licenses/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });
  const data = (await res.json()) as {
    success?: boolean;
    message?: string;
    purchase?: {
      email?: string;
      variants?: string;
      recurrence?: string;
      refunded?: boolean;
      chargebacked?: boolean;
      subscription_ended_at?: string | null;
      subscription_failed_at?: string | null;
    };
  };
  return { ok: res.ok && Boolean(data.success && data.purchase), status: res.status, data };
}

export async function onRequestOptions(context: { request: Request }): Promise<Response> {
  const origin = context.request.headers.get('Origin') || '';
  return new Response(null, { status: 204, headers: corsHeaders(origin) });
}

export async function onRequestPost(context: { request: Request; waitUntil?: (p: Promise<unknown>) => void }): Promise<Response> {
  const origin = context.request.headers.get('Origin') || '';
  const headers = corsHeaders(origin);

  try {
    const body = (await context.request.json()) as {
      productId?: string;
      licenseKey?: string;
      dryRun?: boolean;
    };
    const requestedId = String(body.productId ?? '').trim();
    const licenseKey = String(body.licenseKey ?? '').trim();
    const dryRun = Boolean(body.dryRun);

    if (!licenseKey || licenseKey.length < 8) {
      return new Response(JSON.stringify({ ok: false, error: 'Please enter a valid license key.' }), {
        status: 400,
        headers,
      });
    }

    if (licenseKey.toUpperCase().startsWith('SAMA-VIP-')) {
      const vip = await callSupabaseRpc('verify_vip_key', {
        p_code: licenseKey,
        p_increment: !dryRun,
      });
      if (vip && vip.ok) {
        const productType = vip.product_type === 'flagshipBook' ? 'flagshipBook' : 'sanctuary';
        const productId = productType === 'sanctuary' ? 'xjb_djaoQz0aW1kWE1qh3w==' : 'Hr30XhF-eccEBYc15ypYvw==';
        if (!dryRun && context.waitUntil) {
          context.waitUntil(
            callSupabaseRpc('log_license_event', {
              p_license_key_masked: maskKey(licenseKey),
              p_product_type: productType,
              p_product_id: productId,
              p_buyer_email: String(vip.recipient_email || vip.label || 'VIP Guest'),
              p_variant: String(vip.variant || 'Complimentary VIP'),
              p_recurrence: 'complimentary',
              p_source: 'vip',
            }),
          );
        }
        return new Response(
          JSON.stringify({
            ok: true,
            source: 'vip',
            productId,
            productType,
            email: String(vip.recipient_email || vip.label || 'Complimentary Guest'),
            variant: String(vip.variant || 'Complimentary VIP'),
            recurrence: 'complimentary',
          }),
          { status: 200, headers },
        );
      }
      if (vip && vip.revoked) {
        return new Response(JSON.stringify({ ok: false, error: 'This complimentary VIP key has been revoked.' }), {
          status: 403,
          headers,
        });
      }
      return new Response(JSON.stringify({ ok: false, error: 'That VIP license key was not found.' }), {
        status: 404,
        headers,
      });
    }

    const candidates =
      requestedId && ALLOWED_PRODUCT_IDS.has(requestedId)
        ? [requestedId, ...[...ALLOWED_PRODUCT_IDS].filter((id) => id !== requestedId)]
        : [...ALLOWED_PRODUCT_IDS];

    let matchedId: string | null = null;
    let matchedPurchase: Awaited<ReturnType<typeof verifySingle>>['data']['purchase'] | null = null;
    let lastMessage = 'That license key was not found for Samaadhiya.';

    for (const pid of candidates) {
      const result = await verifySingle(pid, licenseKey);
      if (result.ok && result.data?.purchase) {
        matchedId = pid;
        matchedPurchase = result.data.purchase;
        break;
      }
      if (result.data?.message) lastMessage = result.data.message;
    }

    if (!matchedPurchase || !matchedId) {
      return new Response(JSON.stringify({ ok: false, error: lastMessage }), { status: 404, headers });
    }

    if (
      matchedPurchase.refunded ||
      matchedPurchase.chargebacked ||
      matchedPurchase.subscription_ended_at ||
      matchedPurchase.subscription_failed_at
    ) {
      return new Response(
        JSON.stringify({ ok: false, error: 'This membership or purchase is no longer active.' }),
        { status: 403, headers },
      );
    }

    const productType = matchedId === 'xjb_djaoQz0aW1kWE1qh3w==' ? 'sanctuary' : 'flagshipBook';
    if (!dryRun && context.waitUntil) {
      context.waitUntil(
        callSupabaseRpc('log_license_event', {
          p_license_key_masked: maskKey(licenseKey),
          p_product_type: productType,
          p_product_id: matchedId,
          p_buyer_email: matchedPurchase.email || '',
          p_variant: matchedPurchase.variants || '',
          p_recurrence: matchedPurchase.recurrence || '',
          p_source: 'gumroad',
        }),
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        source: 'gumroad',
        productId: matchedId,
        productType,
        email: matchedPurchase.email ?? '',
        variant: matchedPurchase.variants ?? '',
        recurrence: matchedPurchase.recurrence ?? '',
      }),
      { status: 200, headers },
    );
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Unable to verify license right now.' }), {
      status: 500,
      headers,
    });
  }
}
