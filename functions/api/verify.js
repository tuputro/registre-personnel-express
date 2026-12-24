import { OFFRES, MARQUE } from '../_lib/offres.js';
import { json, stripe } from '../_lib/stripe.js';
/* GET ?session_id=cs_… -> {ok, offre, inclut, expire} ; refuse un paiement non réglé, remboursé, expiré ou d'un autre site */
export async function onRequestGet({ request, env }) {
  if (!env.STRIPE_SECRET_KEY) return json({ ok: false, message: 'Le paiement n’est pas encore configuré.' }, 503);
  const id = new URL(request.url).searchParams.get('session_id') || ''; if (!/^cs_[A-Za-z0-9_]{10,200}$/.test(id)) return json({ ok: false, message: 'Référence de paiement invalide.' }, 400);
  try {
    const s = await stripe(env, 'checkout/sessions/' + id, { 'expand[]': 'payment_intent.latest_charge' }, 'GET');
    const o = OFFRES[s.metadata?.offre];
    if (!o || s.metadata.site !== MARQUE) return json({ ok: false, message: 'Ce paiement ne concerne pas ce site.' }, 404);
    if (s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required') return json({ ok: false, message: 'Le paiement n’est pas terminé.' }, 402);
    if (s.payment_intent?.latest_charge?.refunded) return json({ ok: false, message: 'Ce paiement a été remboursé.' }, 410);
    const expire = s.created * 1000 + (o.jours || 365) * 864e5; if (expire < Date.now()) return json({ ok: false, message: 'La période de modification est terminée.' }, 410);
    return json({ ok: true, offre: s.metadata.offre, inclut: o.inclut || [], expire });
  } catch (e) { console.error(e.message); return json({ ok: false, message: e.status === 404 ? 'Paiement introuvable.' : 'Vérification impossible pour le moment. Réessayez dans un instant.' }, e.status === 404 ? 404 : 502); }
}
