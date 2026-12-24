import { OFFRES, MARQUE } from '../_lib/offres.js';
import { json, stripe } from '../_lib/stripe.js';
/* POST {offre, retour} -> {url} : le prix vient du serveur, jamais du navigateur */
export async function onRequestPost({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json({ message: 'Le paiement n’est pas encore configuré.' }, 503);
  let b; try { b = await request.json(); } catch { return json({ message: 'Demande illisible.' }, 400); }
  const o = Object.hasOwn(OFFRES, b.offre) ? OFFRES[b.offre] : null; if (!o) return json({ message: 'Offre inconnue.' }, 400);
  const origin = new URL(request.url).origin, back = /^\/[\w\-./]*$/.test(b.retour || '') && !b.retour.startsWith('//') ? b.retour : '/';
  try {
    const s = await stripe(env, 'checkout/sessions', {
      mode: 'payment', locale: 'fr', 'line_items[0][quantity]': 1, 'line_items[0][price_data][currency]': 'eur', 'line_items[0][price_data][unit_amount]': Math.round(o.prix * 100),
      'line_items[0][price_data][product_data][name]': `${MARQUE} : ${o.nom}`, 'metadata[offre]': b.offre, 'metadata[site]': MARQUE, 'invoice_creation[enabled]': true, 'tax_id_collection[enabled]': true, customer_creation: 'always', billing_address_collection: 'required', allow_promotion_codes: true,
      success_url: `${origin}${back}?session_id={CHECKOUT_SESSION_ID}`, cancel_url: `${origin}${back}`
    });
    return json({ url: s.url });
  } catch (e) { console.error(e.message); return json({ message: 'Le paiement n’a pas pu s’ouvrir. Rien n’a été débité.' }, 502); }
}
