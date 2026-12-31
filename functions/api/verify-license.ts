/**
 * Cloudflare Pages Function: POST /api/verify-license
 * Verifies a Gumroad License Key server-side against Gumroad's public v2 API
 * without exposing any private tokens or running into browser CORS blocks.
 */

const ALLOWED_PRODUCT_IDS = new Set([
  'xjb_djaoQz0aW1kWE1qh3w==', // Samaadhiya Sanctuary
  'Hr30XhF-eccEBYc15ypYvw==', // Complex Mandalas of the World
]);

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': 'https://samaadhiya.com',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Content-Type': 'application/json',
};

export async function onRequestOptions(): Promise<Response> {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestPost(context: { request: Request }): Promise<Response> {
  try {
    const body = (await context.request.json()) as { productId?: string; licenseKey?: string };
    const productId = String(body.productId ?? '').trim();
    const licenseKey = String(body.licenseKey ?? '').trim();

    if (!ALLOWED_PRODUCT_IDS.has(productId)) {
      return new Response(JSON.stringify({ ok: false, error: 'Unknown Samaadhiya product.' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }
    if (!licenseKey || licenseKey.length < 8) {
      return new Response(JSON.stringify({ ok: false, error: 'Please enter a valid Gumroad license key.' }), {
        status: 400,
        headers: CORS_HEADERS,
      });
    }

    const form = new URLSearchParams({
      product_id: productId,
      license_key: licenseKey,
      increment_uses_count: 'false',
    });

    const gumroadRes = await fetch('https://api.gumroad.com/v2/licenses/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });

    const data = (await gumroadRes.json()) as {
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

    if (!gumroadRes.ok || !data.success || !data.purchase) {
      return new Response(
        JSON.stringify({ ok: false, error: data.message || 'That license key was not found for this product.' }),
        { status: 404, headers: CORS_HEADERS },
      );
    }

    const p = data.purchase;
    if (p.refunded || p.chargebacked || p.subscription_ended_at || p.subscription_failed_at) {
      return new Response(
        JSON.stringify({ ok: false, error: 'This membership or purchase is no longer active.' }),
        { status: 403, headers: CORS_HEADERS },
      );
    }

    return new Response(
      JSON.stringify({
        ok: true,
        email: p.email ?? '',
        variant: p.variants ?? '',
        recurrence: p.recurrence ?? '',
      }),
      { status: 200, headers: CORS_HEADERS },
    );
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Unable to verify license right now.' }), {
      status: 500,
      headers: CORS_HEADERS,
    });
  }
}
