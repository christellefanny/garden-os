import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import { createClient } from '@supabase/supabase-js';

export function betaJson(value: unknown, status = 200, extraHeaders?: HeadersInit) {
  const headers = new Headers(extraHeaders);
  headers.set('Cache-Control', 'private, no-store');
  return Response.json(value, { status, headers });
}

export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (request.headers.get('sec-fetch-site') === 'cross-site' || !origin) return false;
  try {
    const actual = new URL(request.url);
    const supplied = new URL(origin);
    // Next can normalize the URL hostname internally. The browser's Host header
    // still identifies the served origin; don't use client-supplied forwarding headers.
    if (origin !== supplied.origin) return false;
    const protocol = process.env.VERCEL === '1' ? 'https:' : actual.protocol;
    if (supplied.protocol !== protocol) return false;
    return supplied.host === actual.host || supplied.host === request.headers.get('host');
  } catch { return false; }
}

/** Bound request bytes before assembling or parsing the document. */
export async function readBetaJson(request: Request, maxBytes: number): Promise<unknown> {
  if (request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new SyntaxError('Expected JSON');
  }
  const claimed = Number(request.headers.get('content-length') ?? 0);
  if (!Number.isSafeInteger(claimed) || claimed < 0) throw new SyntaxError('Invalid content length');
  if (claimed > maxBytes) throw new RangeError('Request is too large');
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError('Body is missing');
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let count = 0;
  let input = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      count += value.byteLength;
      if (count > maxBytes) throw new RangeError('Request is too large');
      input += decoder.decode(value, { stream: true });
    }
    input += decoder.decode();
    return JSON.parse(input);
  } catch (error) {
    void reader.cancel().catch(() => {});
    if (error instanceof RangeError) throw error;
    throw new SyntaxError('Invalid JSON');
  } finally {
    reader.releaseLock();
  }
}

type QuotaResult = 'ok' | 'limited' | 'unavailable';
export async function reserveBetaQuota(request: Request, options: {
  feature: 'sage' | 'contact'; identity?: string; limit: number; globalLimit: number;
}): Promise<QuotaResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return 'unavailable';
  // Vercel sets this separately from X-Forwarded-For; don't trust client headers elsewhere.
  const forwarded = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for')?.trim() : undefined;
  const local = process.env.NODE_ENV === 'development' && ['localhost', '127.0.0.1'].includes(new URL(request.url).hostname);
  const subject = options.identity ? 'account:' + options.identity
    : forwarded && isIP(forwarded) ? 'ip:' + forwarded
    : local ? 'local-preview' : null;
  if (!subject) return 'unavailable';
  try {
    const day = new Date().toISOString().slice(0, 10);
    const identity = createHmac('sha256', process.env.GARDEN_BETA_QUOTA_SECRET || key)
      .update(`garden-atelier-beta-v1:${options.feature}:${day}:${subject}`)
      .digest('hex');
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(5000) }) },
    });
    const { data, error } = await db.rpc('garden_beta_reserve', {
      p_feature: options.feature, p_identity: identity, p_limit: options.limit,
      p_global_limit: options.globalLimit,
    });
    return !error && data === true ? 'ok' : !error && data === false ? 'limited' : 'unavailable';
  } catch { return 'unavailable'; }
}
