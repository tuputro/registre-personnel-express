// node tools/build.mjs — assemble en-tête, pied et contenus dans les .html de la racine (à relancer après chaque changement de tools/).
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
import { logo, favicon } from './illus.mjs';
import accueil from './accueil.mjs'; import outils from './outils.mjs'; import guides from './guides.mjs'; import service from './service.mjs';
const racine = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), M = 'Registre du Personnel Express';
const MOIS = 'Vérifié le 24 décembre 2026';
export const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const nb = s => s.replace(/(<(script|style|svg|textarea)[\s\S]*?<\/\2>)|(<[^>]+>)|([^<]+)/g, (m, a, _b, c, t) => t ? t.replace(/ ([:;?!»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/(\d) (€|mois|ans|jours|heures|salariés|%)/g, '$1\u00a0$2').replace(/\b(article|articles|L\.|D\.|R\.) (?=[\dLDR])/g, '$1\u00a0') : m);
const titres = s => s.replace(/(<h[12][^>]*data-split[^>]*>)([\s\S]*?)(<\/h[12]>)/g, (m, a, b, c) => a + b.replace(/([^\s<>\u00a0]+)\u00a0([:;?!»€])/g, '<span class="nw">$1\u00a0$2</span>') + c);
/* tableaux : rôles explicites (le CSS les passe en blocs sur téléphone) et intitulé de colonne sur chaque cellule */
const tableaux = s => s.replace(/<table class="t">([\s\S]*?)<\/table>/g, (m, t) => { const col = [...t.matchAll(/<th scope="col"[^>]*>([\s\S]*?)<\/th>/g)].map(x => x[1].replace(/<[^>]+>/g, '')); return `<table class="t pile${col.length > 2 ? '' : ' deux'}" role="table">` + t.replace(/<(thead|tbody)>/g, '<$1 role="rowgroup">').replace(/<th scope="col"/g, '<th role="columnheader" scope="col"').replace(/<th scope="row"/g, '<th role="rowheader" scope="row"').replace(/<tr>([\s\S]*?)<\/tr>/g, (r, c) => { let i = -1; return '<tr role="row">' + c.replace(/<(td|th)([^>]*)>/g, (x, b, a) => { i++; return b === 'th' ? x : `<td role="cell"${/data-l/.test(a) ? a : `${a} data-l="${esc(col[i] || '')}"`}>`; }) + '</tr>'; }) + '</table>'; });
const menu = [['exemple.html', 'Exemple'], ['outils.html', 'Outils gratuits'], ['guides.html', 'Guides'], ['tarif.html', 'Tarif'], ['aide.html', 'Aide']];
const page = p => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.titre}</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#5a0f24">
<meta property="og:type" content="${p.article ? 'article' : 'website'}">
<meta property="og:locale" content="fr_FR">
<meta property="og:site_name" content="${M}">
<meta property="og:title" content="${esc(p.titre)}">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:image" content="og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/hepta-slab-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="assets/fonts/fonts.css">
<link rel="stylesheet" href="kit/kit.css">
<link rel="stylesheet" href="assets/site.css">${(p.css || []).map(c => `\n<link rel="stylesheet" href="${c}">`).join('')}${(p.ld || []).map(l => `\n<script type="application/ld+json">${JSON.stringify(l).replace(/</g, '\\u003c')}</script>`).join('')}
</head>
<body class="${p.classe || ''}">
<a class="passer" href="#contenu">Aller au contenu</a>
<header class="tete" data-header>
<div class="tete-in">
<a class="marque" href="index.html">${logo}<span>Registre du <br>Personnel Express</span></a>
<nav class="nav" id="nav" data-nav aria-label="Menu principal">${menu.map(([h, t]) => `<a href="${h}">${t}</a>`).join('')}</nav>
${p.sansBouton ? '' : '<a class="k-btn rose" href="creer.html">Ouvrir<span class="long">\u00a0mon registre</span></a>'}
<button class="menu" type="button" data-menu aria-expanded="false" aria-controls="nav" aria-label="Menu"><i></i></button>
</div>
</header>
<main id="contenu">
${titres(nb(tableaux(p.main)))}
</main>
<footer class="pied">
<div class="pied-in">
<div class="moi"><h2>${M}</h2><p>${nb('Service privé d’aide à la tenue du registre. Il ne dépend ni de l’État, ni de l’inspection du travail. Vous restez responsable de votre registre : vous le relisez, vous le signez.')}</p></div>
<div><h2>Le service</h2><ul><li><a href="creer.html">Ouvrir mon registre</a></li><li><a href="exemple.html">Voir un exemple</a></li><li><a href="tarif.html">Tarif</a></li><li><a href="retrouver.html">Retrouver mon registre</a></li></ul></div>
<div><h2>Gratuit</h2><ul><li><a href="test.html">Mon registre est-il complet ?</a></li><li><a href="modele-vierge.html">Modèle vierge en PDF</a></li><li><a href="conservation.html">Durée de conservation</a></li><li><a href="periode-essai.html">Fin de période d’essai</a></li><li><a href="guides.html">Tous les guides</a></li></ul></div>
<div><h2>Informations</h2><ul><li><a href="aide.html">Aide</a></li><li><a href="mentions-legales.html">Mentions légales</a></li><li><a href="cgv.html">Conditions de vente</a></li><li><a href="confidentialite.html">Confidentialité</a></li></ul></div>
<p class="bas">${nb(MOIS + ' : textes du code du travail lus sur code.travail.gouv.fr. Aucun conseil juridique individuel.')}</p>
</div>
</footer>
<script src="config.js"></script>
${(p.js || ['kit/kit.js', 'assets/site.js']).map(j => `<script src="${j}"></script>`).join('\n')}
</body>
</html>
`;
const toutes = [...accueil, ...outils, ...guides, ...service];
for (const p of toutes) fs.writeFileSync(path.join(racine, p.f), page(p));
fs.writeFileSync(path.join(racine, 'favicon.svg'), favicon);
fs.writeFileSync(path.join(racine, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
console.log(toutes.length + ' pages : ' + toutes.map(p => p.f).join(', '));
