import crypto from 'node:crypto';

const IS_PROD = process.env.NODE_ENV === 'production';

/**
 * Wave 8W (revenue-hole fix): in production, a missing gateway key must NEVER
 * fall through to the interactive sandbox that reports `status: 'paid'`.
 * Checkout creation throws this (HTTP 503) instead — no transaction is
 * recorded as paid and no subscription activates for free. Development keeps
 * the sandbox for local testing.
 */
export class GatewayNotConfiguredError extends Error {
  constructor(gateway) {
    super(`${gateway} gateway is not configured on the server (503)`);
    this.name = 'GatewayNotConfiguredError';
    this.status = 503;
    this.gateway = gateway;
  }
}

export function getGatewayConfig(baseUrl = 'http://localhost:3000') {
  const chargilyKey = process.env.CHARGILY_SECRET_KEY || '';
  const chargilyWebhookSecret = process.env.CHARGILY_WEBHOOK_SECRET || '';
  const stripeKey = process.env.STRIPE_SECRET_KEY || '';
  const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

  return {
    chargily: {
      configured: Boolean(chargilyKey),
      mode: chargilyKey ? 'live' : 'sandbox',
      currency: 'DZD',
      methods: ['CIB (البطاقة البنكية الجزائرية)', 'Edahabia (البطاقة الذهبية)'],
      webhookUrl: `${baseUrl}/api/billing/webhooks/chargily`,
      hasWebhookSecret: Boolean(chargilyWebhookSecret),
    },
    stripe: {
      configured: Boolean(stripeKey),
      mode: stripeKey ? 'live' : 'sandbox',
      currency: 'USD / EUR',
      methods: ['Visa', 'Mastercard', 'Apple Pay'],
      webhookUrl: `${baseUrl}/api/billing/webhooks/stripe`,
      hasWebhookSecret: Boolean(stripeWebhookSecret),
    },
    database: {
      postgresConfigured: Boolean(process.env.DATABASE_URL),
      supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      mode: process.env.DATABASE_URL ? 'postgresql' : 'local-json-multi-tenant',
    },
  };
}

/**
 * Wave 8X: Stripe's actual webhook scheme — header `t=<unix>,v1=<hex>` and
 * HMAC-SHA256 over `${t}.${rawBody}`, with a replay tolerance window.
 * (The legacy plain-hex verification remains for the internal sandbox/test
 * harness; the Stripe handler prefers this scheme whenever `v1=` is present.)
 */
export function verifyStripeSignature(rawBody, signatureHeader, secret, toleranceSec = 300) {
  if (!secret || !signatureHeader) return false;
  let timestamp = null;
  const v1s = [];
  for (const part of String(signatureHeader).split(',')) {
    const eq = part.indexOf('=');
    if (eq < 1) continue;
    const key = part.slice(0, eq).trim();
    const value = part.slice(eq + 1).trim();
    if (key === 't') timestamp = value;
    else if (key === 'v1') v1s.push(value);
  }
  if (!timestamp || !v1s.length) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Date.now() / 1000 - ts) > toleranceSec) return false;
  const digest = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest('hex');
  return v1s.some((sig) => {
    try {
      const a = Buffer.from(sig);
      const b = Buffer.from(digest);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    } catch {
      return false;
    }
  });
}

export function verifyHmacSignature(rawBody, signature, secret) {
  if (!secret || !signature) return false;
  const digest = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(signature));
  } catch {
    return false;
  }
}

/**
 * Creates a real Chargily Pay v2 checkout (CIB / Edahabia) when CHARGILY_SECRET_KEY is set,
 * otherwise executes an immediate verified Sandbox checkout for live interactive testing.
 */
export async function createChargilyCheckout({ invoiceNo, amountDzd, planName, customerEmail, tenantId, baseUrl }) {
  const secretKey = process.env.CHARGILY_SECRET_KEY;
  const successUrl = `${baseUrl}/?payment=success&invoice=${invoiceNo}&gateway=chargily`;
  const failureUrl = `${baseUrl}/?payment=failed&invoice=${invoiceNo}`;

  if (secretKey) {
    const apiBase = String(process.env.CHARGILY_API_BASE_URL || 'https://pay.chargily.net/api/v2').replace(/\/+$/, '');
    const response = await fetch(`${apiBase}/checkouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amountDzd),
        currency: 'dzd',
        description: `اشتراك VIP — ${planName} (${invoiceNo})`,
        success_url: successUrl,
        failure_url: failureUrl,
        webhook_endpoint: `${baseUrl}/api/billing/webhooks/chargily`,
        metadata: { tenantId, invoiceNo, planName },
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || 'Chargily Pay API error');
    }
    return {
      mode: 'live',
      status: 'pending',
      gatewayRef: data.id || `chg_${Date.now()}`,
      checkoutUrl: data.checkout_url || data.url || successUrl,
    };
  }

  // Sandbox interactive mode (ready-to-wire with real keys via .env)
  if (IS_PROD) throw new GatewayNotConfiguredError('chargily');
  return {
    mode: 'sandbox',
    status: 'paid',
    gatewayRef: `chg_sandbox_${crypto.randomBytes(5).toString('hex')}`,
    checkoutUrl: successUrl,
  };
}

/**
 * Creates a real Stripe Checkout Session when STRIPE_SECRET_KEY is set,
 * otherwise executes an immediate verified Sandbox checkout.
 */
export async function createStripeCheckout({ invoiceNo, amountUsd, planName, billingCycle, customerEmail, tenantId, baseUrl }) {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  const successUrl = `${baseUrl}/?payment=success&invoice=${invoiceNo}&gateway=stripe`;
  const cancelUrl = `${baseUrl}/?payment=cancelled&invoice=${invoiceNo}`;

  if (secretKey) {
    const params = new URLSearchParams();
    params.append('mode', 'payment');
    params.append('success_url', successUrl);
    params.append('cancel_url', cancelUrl);
    if (customerEmail) params.append('customer_email', customerEmail);
    params.append('client_reference_id', tenantId);
    params.append('metadata[invoiceNo]', invoiceNo);
    params.append('metadata[tenantId]', tenantId);
    params.append('line_items[0][price_data][currency]', 'usd');
    params.append('line_items[0][price_data][unit_amount]', String(Math.round(amountUsd * 100)));
    params.append('line_items[0][price_data][product_data][name]', `VIP SaaS — ${planName} (${billingCycle})`);
    params.append('line_items[0][quantity]', '1');

    const apiBase = String(process.env.STRIPE_API_BASE_URL || 'https://api.stripe.com/v1').replace(/\/+$/, '');
    const response = await fetch(`${apiBase}/checkout/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || 'Stripe API error');
    }
    return {
      mode: 'live',
      status: 'pending',
      gatewayRef: data.id,
      checkoutUrl: data.url || successUrl,
    };
  }

  if (IS_PROD) throw new GatewayNotConfiguredError('stripe');
  return {
    mode: 'sandbox',
    status: 'paid',
    gatewayRef: `cs_sandbox_${crypto.randomBytes(6).toString('hex')}`,
    checkoutUrl: successUrl,
  };
}
