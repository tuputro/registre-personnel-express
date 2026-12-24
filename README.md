# Registre du Personnel Express

Registre unique du personnel tenu dans le navigateur et imprimable en PDF, pour les employeurs de 1 à 30 salariés. Site statique, sans framework ni dépendance. Les données du personnel ne quittent jamais l'appareil du client.

## Lancer en local
```
python3 -m http.server 8000     # puis http://localhost:8000
node tools/build.mjs            # après chaque modification dans tools/ (régénère les .html de la racine)
```

## Où se trouve quoi
| Fichier | Rôle |
|---|---|
| `config.js` et `functions/_lib/offres.js` | Marque, éditeur, prix (à garder identiques) |
| `assets/registre.js` | Métier : mentions selon le contrat, journal chaîné SHA-256, échéances, import et export, chiffrement. Sans DOM, testable dans Node |
| `assets/doc.js` | Documents PDF : registre, extrait, échéancier, dossier du support électronique, extrait individuel, modèle vierge |
| `assets/app.js`, `assets/app.css` | La page `creer.html` |
| `assets/outils.js` | Exemple, test, modèle vierge, conservation, période d'essai, retrouver |
| `assets/exemples.js` | Trois établissements fictifs |
| `assets/site.css`, `assets/site.js` | Identité et animations |
| `tools/*.mjs` | Contenu des pages et dessins SVG |
| `kit/`, `functions/` | Moteur commun (questionnaire, PDF, paiement Stripe) |

## Règles à respecter
- Une ligne inscrite dans un registre en service ne s'efface jamais : passer par `R.corriger`, `R.evenement`, `R.depart`, `R.annuler`.
- Le suivi interne (`ligne.s` : essai, visite, fin de contrat, fin de titre) n'est jamais imprimé dans le registre.
- Chaque chiffre juridique renvoie à un texte officiel. Dernière vérification : 24 décembre 2026.

## Ouvrir le site
1. Remplir `editeur` dans `config.js` (nom, statut, SIRET, adresse, e-mail, téléphone, directeur).
2. Relire `mentions-legales.html`, `cgv.html` et `confidentialite.html` avec l'hébergeur définitif.
3. Dans Cloudflare Pages, ajouter le secret `STRIPE_SECRET_KEY`.
4. `node tools/lancer.mjs https://domaine.fr` : active le paiement, retire le `noindex`, écrit le sitemap. À relancer après chaque `build.mjs`, qui réécrit les pages.
5. Faire un achat réel, vérifier le PDF sans filigrane, la page « Retrouver mon registre » et un remboursement.

L'offre `suivi` (renouvellement) n'est proposée qu'aux clients dont l'accès a expiré. Le serveur accepte techniquement cette offre sans contrôler l'achat précédent.
