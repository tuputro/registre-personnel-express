/* Appels Stripe sans dépendance (Cloudflare Pages Functions). Secret attendu : STRIPE_SECRET_KEY */
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
export async function stripe(env, path, params, method = 'POST') {
  const body = params && new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined));
  const r = await fetch('https://api.stripe.com/v1/' + path + (method === 'GET' && body ? '?' + body : ''), { method, headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, ...(method === 'POST' ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: method === 'POST' ? body : undefined });
  const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error?.message || 'Stripe'), { status: r.status }); return j;
}
