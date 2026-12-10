/**
 * Cloudflare Worker — وسيط آمن لبوابة Chargily Pay (البطاقة الذهبية Edahabia / CIB)
 *
 * المتغير السري المطلوب في إعدادات Cloudflare Worker (Secrets):
 *   CHARGILY_SECRET_KEY = live_sk_... (أو test_sk_... للتجربة)
 */

const ALLOWED_ORIGIN = 'https://fan-elhayat.github.io';

function corsHeaders(origin) {
  const allow = origin === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : ALLOWED_ORIGIN;
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, x-admin-pin',
  };
}

function jsonResponse(data, status = 200, origin = ALLOWED_ORIGIN) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...corsHeaders(origin),
    },
  });
}

function getChargilyBaseUrl(secretKey) {
  return secretKey && secretKey.startsWith('test_')
    ? 'https://pay.chargily.net/test/api/v2'
    : 'https://pay.chargily.net/api/v2';
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || ALLOWED_ORIGIN;

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);
    const adminPin = env.ADMIN_PIN || '06560417652026';

    // 0. حفظ واسترجاع سجل المسجلين للإدارة (يتطلب ربط KV باسم BOOKINGS_KV)
    if (url.pathname === '/bookings') {
      if (request.method === 'POST') {
        try {
          const record = await request.json();
          if (!record || !record.id || !record.phone) {
            return jsonResponse({ error: 'Invalid booking record' }, 400, origin);
          }
          if (!env.BOOKINGS_KV) {
            return jsonResponse({ ok: true, synced: false, reason: 'BOOKINGS_KV not configured' }, 200, origin);
          }
          const existing = (await env.BOOKINGS_KV.get('bookings_list', 'json')) || [];
          if (!existing.some((b) => b.id === record.id)) {
            existing.push(record);
            await env.BOOKINGS_KV.put('bookings_list', JSON.stringify(existing));
          }
          return jsonResponse({ ok: true, synced: true, count: existing.length }, 200, origin);
        } catch (err) {
          return jsonResponse({ error: err.message || 'Server error' }, 500, origin);
        }
      }

      if (request.method === 'GET') {
        if (request.headers.get('x-admin-pin') !== adminPin) {
          return jsonResponse({ error: 'Unauthorized' }, 401, origin);
        }
        if (!env.BOOKINGS_KV) {
          return jsonResponse({ ok: true, synced: false, bookings: [] }, 200, origin);
        }
        const bookings = (await env.BOOKINGS_KV.get('bookings_list', 'json')) || [];
        return jsonResponse({ ok: true, synced: true, bookings }, 200, origin);
      }

      if (request.method === 'DELETE') {
        if (request.headers.get('x-admin-pin') !== adminPin) {
          return jsonResponse({ error: 'Unauthorized' }, 401, origin);
        }
        if (env.BOOKINGS_KV) {
          await env.BOOKINGS_KV.delete('bookings_list');
        }
        return jsonResponse({ ok: true, synced: Boolean(env.BOOKINGS_KV) }, 200, origin);
      }
    }

    if (!env.CHARGILY_SECRET_KEY) {
      return jsonResponse({ error: 'CHARGILY_SECRET_KEY is not configured' }, 500, origin);
    }

    const baseUrl = getChargilyBaseUrl(env.CHARGILY_SECRET_KEY);

    // 1. إنشاء جلسة دفع بالبطاقة الذهبية / CIB
    if (url.pathname === '/create-checkout' && request.method === 'POST') {
      try {
        const body = await request.json();
        const amount = Number(body.amount);
        if (![200, 400, 600, 800, 1200, 1600].includes(amount)) {
          return jsonResponse({ error: 'Invalid ticket amount' }, 400, origin);
        }

        const payload = {
          amount,
          currency: 'dzd',
          locale: 'ar',
          success_url: `${ALLOWED_ORIGIN}/?payment=success`,
          failure_url: `${ALLOWED_ORIGIN}/?payment=failed`,
          description: `${body.showTitle || 'تذكرة مسرحية'} (${body.totalTickets || 1} تذاكر)`,
          metadata: {
            showId: String(body.showId || ''),
            firstName: String(body.firstName || ''),
            lastName: String(body.lastName || ''),
            phone: String(body.phone || ''),
            email: String(body.email || ''),
            totalTickets: String(body.totalTickets || 1),
          },
        };

        const res = await fetch(`${baseUrl}/checkouts`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${env.CHARGILY_SECRET_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          return jsonResponse({ error: data.message || 'Chargily error', details: data }, res.status, origin);
        }

        return jsonResponse(
          {
            checkout_id: data.id,
            checkout_url: data.checkout_url,
          },
          200,
          origin,
        );
      } catch (err) {
        return jsonResponse({ error: err.message || 'Server error' }, 500, origin);
      }
    }

    // 2. التحقق من حالة الدفع بعد عودة الزبون
    if (url.pathname === '/verify-checkout' && request.method === 'GET') {
      const checkoutId = url.searchParams.get('id');
      if (!checkoutId) {
        return jsonResponse({ error: 'Missing checkout id' }, 400, origin);
      }

      const res = await fetch(`${baseUrl}/checkouts/${encodeURIComponent(checkoutId)}`, {
        headers: {
          Authorization: `Bearer ${env.CHARGILY_SECRET_KEY}`,
        },
      });

      const data = await res.json();
      if (!res.ok) {
        return jsonResponse({ error: data.message || 'Verification failed' }, res.status, origin);
      }

      return jsonResponse(
        {
          paid: data.status === 'paid',
          status: data.status,
          amount: data.amount,
          payment_method: data.payment_method || 'edahabia',
          id: data.id,
        },
        200,
        origin,
      );
    }

    return jsonResponse({ status: 'ok', service: 'fan-elhayat-chargily-worker' }, 200, origin);
  },
};
