// tools/accueil.mjs — page d'accueil
import { createRequire } from 'node:module';
/* le registre du héros, dessiné d'avance pour les navigateurs sans JavaScript */
const req = createRequire(import.meta.url); req('../kit/pdf.js'); req('../assets/registre.js'); req('../assets/doc.js');
const fixe = (() => { const { R, RDoc } = globalThis, reg = R.nouveau({ nom: 'Domaine des Tilleuls (fictif)' }); [['cdi', 'Traoré', 'Awa', 'Cheffe de cuisine', '2022-03-01'], ['cdi', 'Lemoine', 'Paul', 'Serveur', '2024-04-11', { partiel: true }], ['apprenti', 'Garnier', 'Lola', 'Menuisière', '2025-09-01'], ['interim', 'Haddad', 'Karim', 'Maçon', '2026-06-15'], ['cdd', 'Silva', 'Mia', 'Vendangeuse', '2026-09-07'], ['stage', 'Roussel', 'Tom', '', '2026-11-16', { lieu: 'Bureau d’accueil' }]].forEach(([nature, nom, prenoms, emploi, entree, x]) => R.ajouter(reg, Object.assign({ nature, nom, prenoms, emploi, entree }, x))); return `<noscript>${RDoc.hero(reg).svg(0)}</noscript>`; })();
import { equipe, tampon, appareil, controle, etagere, calendrier, oMentions, oVierge, oGarde, oEssai } from './illus.mjs';
const CT = 'https://code.travail.gouv.fr/code-du-travail/', art = (n, t) => `<a href="${CT}${n}" rel="noopener">${t}</a>`;
const base = ['Nom et prénoms', 'Nationalité', 'Date de naissance', 'Sexe', 'Emploi', 'Qualification', 'Date d’entrée', 'Date de sortie, le moment venu'];
const contrats = [
  ['cdi', 'CDI', 'Un CDI, temps plein', '', base, 'Aucune mention de contrat n’est exigée. Ces huit informations suffisent, à condition de les noter le jour de l’embauche.', 'd1221-23'],
  ['cdd', 'CDD, saison, extra', 'Un CDD, même d’une soirée', 'contrat à durée déterminée', base, 'Un extra ou un vendangeur s’inscrit comme les autres. La durée du contrat ne dispense de rien.', 'd1221-23'],
  ['partiel', 'Temps partiel', 'Un salarié à temps partiel', 'salarié à temps partiel', base, 'La mention s’ajoute à celle du contrat. Si la personne passe à temps plein, notez le changement avec sa date.', 'd1221-23'],
  ['apprenti', 'Apprentissage, contrat pro', 'Un apprenti', 'apprenti', base, 'Pour l’autre contrat en alternance, la mention devient « contrat de professionnalisation ».', 'd1221-23'],
  ['interim', 'Intérim', 'Un intérimaire', 'salarié temporaire', [...base, '+Nom de l’agence d’intérim', '+Adresse de l’agence'], 'L’intérimaire figure dans votre registre, alors que son employeur est l’agence. C’est l’oubli le plus facile à faire.', 'd1221-23'],
  ['groupement', 'Groupement d’employeurs', 'Un salarié partagé', 'mis à disposition par un groupement d’employeurs', [...base, '+Nom du groupement', '+Adresse du groupement'], 'Même principe que l’intérim : la personne travaille chez vous, elle s’inscrit chez vous.', 'd1221-23'],
  ['etranger', 'Titre de travail', 'Un salarié étranger qui a besoin d’un titre', '', [...base, '+Type du titre', '+Numéro du titre', '+Copie du titre, en annexe'], 'Cela ne concerne pas les citoyens de l’Union européenne, de l’Espace économique européen ou de Suisse.', 'd1221-24'],
  ['stage', 'Stagiaire', 'Un stagiaire', '', ['Nom et prénoms', 'Dates de début et de fin', 'Nom et prénoms du tuteur', 'Lieu de présence'], 'Les stagiaires ont leur propre partie du registre, dans l’ordre d’arrivée. Une liste des conventions de stage se tient en parallèle.', 'd1221-23-1'],
  ['civique', 'Service civique', 'Un volontaire en service civique', '', ['Nom et prénoms'], 'Partie à part, dans l’ordre d’arrivée. Le texte n’exige rien de plus, nous proposons d’ajouter les dates.', 'l1221-13']
];
const lignes = {"cdi": "MOREL Julien, homme, 17/05/1984, française, chef de cuisine, agent de maîtrise, entré le 01/03/2021.", "cdd": "SILVA Mia, femme, 09/08/1995, portugaise, vendangeuse, ouvrière, entrée le 07/09/2026, contrat à durée déterminée.", "partiel": "LEFÈVRE Inès, femme, 25/02/1998, française, serveuse, employée, entrée le 11/04/2023, salarié à temps partiel.", "apprenti": "GARNIER Lola, femme, 19/01/2008, française, commis de cuisine, employée, entrée le 01/09/2025, apprenti.", "interim": "PETIT Damien, homme, 07/07/1990, française, barman, employé qualifié, entré le 12/12/2026, salarié temporaire, Relais Intérim, 3 rue de la Gare, Villexemple.", "groupement": "DUBREUIL Marc, homme, 21/06/1988, belge, ouvrier agricole, ouvrier qualifié, entré le 04/03/2024, mis à disposition par un groupement d’employeurs, Groupement des Vallons, 8 route du Moulin, Villexemple.", "etranger": "TRAORÉ Awa, femme, 03/11/1992, malienne, cuisinière, employée qualifiée, entrée le 05/09/2022, carte de séjour pluriannuelle et son numéro.", "stage": "ROUSSEL Tom, du 04/01/2027 au 26/03/2027, tuteur Julien Morel, cuisine, 12 place des Tilleuls.", "civique": "KAYA Emir, arrivé le 05/10/2026."};
const gens = [['cheffe', 'Awa, cheffe de cuisine en CDI. Ligne complète, aucune mention de contrat à ajouter.'], ['serveur', 'Paul, serveur. Mention obligatoire : « salarié à temps partiel ».'], ['apprentie', 'Lola, apprentie menuisière. Mention obligatoire : « apprenti ».'], ['interimaire', 'Karim, envoyé par une agence. Mention « salarié temporaire », avec le nom et l’adresse de l’agence.'], ['saisonniere', 'Mia, vendangeuse. Mention obligatoire : « contrat à durée déterminée ».'], ['stagiaire', 'Tom, stagiaire. Il va dans une partie à part, avec le nom de son tuteur.']];
const faq = [
  ['J’ai un seul salarié. Le registre est-il obligatoire ?', `<p>Oui. Le registre s’ouvre dès la première embauche, quelle que soit la taille de l’entreprise (${art('l1221-13', 'article L. 1221-13')}). Deux exceptions : les associations qui passent par le chèque-emploi associatif et les particuliers employeurs. <a href="guide-registre-obligatoire.html">Qui est concerné, cas par cas</a>.</p>`],
  ['Un registre électronique est-il accepté ?', `<p>Oui, si les garanties de contrôle sont équivalentes au papier (${art('l1221-14', 'article L. 1221-14')}). S’il y a un CSE, il est consulté avant et son avis part à l’inspection du travail. Nous préparons ces courriers. <a href="guide-registre-electronique.html">Les conditions en détail</a>.</p>`],
  ['Pourquoi payer alors qu’il existe des modèles gratuits ?', '<p>Un tableau gratuit suffit si vous connaissez les mentions et si personne ne modifie les anciennes lignes. Ici, les mentions s’ajoutent selon le contrat, chaque correction laisse une trace, les échéances se calculent et le PDF est prêt à signer. Nous offrons aussi <a href="modele-vierge.html">un modèle vierge</a>.</p>'],
  ['Où sont stockées les données de mes salariés ?', '<p>Dans votre navigateur, sur votre appareil. Nous ne recevons aucun nom. En contrepartie, pensez à télécharger une sauvegarde : si l’appareil disparaît, nous ne pouvons rien récupérer. <a href="confidentialite.html">Ce que nous voyons et ce que nous ne voyons pas</a>.</p>'],
  ['Que se passe-t-il après 12 mois ?', '<p>Rien n’est débité. Votre registre reste ouvert sur votre appareil : vous pouvez le lire, le compléter, le sauvegarder et l’exporter en CSV. Seule l’édition de nouveaux PDF sans filigrane demande un renouvellement, à <span data-prix="suivi">19 €</span> pour 12 mois.</p>']
];
export default [{
  f: 'index.html', classe: 'accueil', titre: 'Registre unique du personnel en ligne, à jour en 1 minute',
  desc: 'Tenez votre registre unique du personnel en ligne : mentions exigées selon le contrat, corrections tracées, alertes, PDF prêt à signer. 39 €, sans abonnement.',
  js: ['kit/pdf.js', 'kit/kit.js', 'assets/registre.js', 'assets/doc.js', 'assets/site.js'],
  ld: [{ '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Registre du Personnel Express', applicationCategory: 'BusinessApplication', operatingSystem: 'Navigateur web', inLanguage: 'fr', description: 'Registre unique du personnel tenu en ligne et imprimable, pour les employeurs de 1 à 30 salariés.', offers: { '@type': 'Offer', price: '39', priceCurrency: 'EUR' } }, { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, r]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: r.replace(/<[^>]+>/g, '') } })) }],
  main: `
<section class="hero">
<div class="hero-in">
<div>
<h1>Votre registre du personnel, à jour en une minute</h1>
<p class="chapo">Ajoutez une personne : les mentions exigées pour son contrat apparaissent, la ligne s’écrit, le PDF est prêt à signer.</p>
<div class="actions"><a class="k-btn rose" href="creer.html">Ouvrir mon registre</a><a class="k-btn clair" href="exemple.html">Voir un exemple complet</a></div>
<p class="prix">Saisie et aperçu gratuits. <b><span data-prix="complet">39 €</span></b> pour tous vos PDF pendant 12 mois, sans abonnement.</p>
</div>
<div class="scene" id="scene">
<div class="equipe">${gens.map(([k, t], i) => `<button type="button" style="--i:${i}" data-qui="${i}" data-texte="${t}" aria-pressed="false" aria-label="${t}">${equipe[k]}</button>`).join('')}</div>
<div class="livre" aria-hidden="true"><div class="livre-in"><div class="plat"></div><div class="page d">${fixe}</div><div class="volet"><div class="page g">${fixe}</div><div class="couv"><span>Registre<br>unique du<br>personnel</span></div></div><div class="tampon-vol">${tampon}</div></div></div>
<p class="legende" id="legende" aria-live="polite">Six arrivées, six lignes différentes. Touchez une personne pour voir ce qu’il faut écrire.</p>
</div>
</div>
</section>

<section class="bande" id="mentions">
<div class="large">
<div class="intro"><h2 data-split>Ce qu’il faut écrire dépend de qui arrive</h2><p>Choisissez un cas. Voici exactement ce que le code du travail demande d’inscrire. Dans l’outil, ces champs s’affichent tout seuls. Les personnes citées sont inventées.</p></div>
<div class="classeur" data-onglets data-reveal="clip">
<ul class="onglets" role="tablist" aria-label="Type d’arrivée">${contrats.map(([k, l], i) => `<li role="presentation"><button type="button" role="tab" id="o-${k}" aria-controls="f-${k}" aria-selected="${i ? 'false' : 'true'}"${i ? ' tabindex="-1"' : ''}>${l}</button></li>`).join('')}</ul>
<div>${contrats.map(([k, , t, m, c, n, a]) => `<div class="fiche" role="tabpanel" id="f-${k}" aria-labelledby="o-${k}" tabindex="0"><h3>${t}</h3>${m ? `<p class="mention">« ${m} »</p>` : ''}<ul class="cases">${c.map((x, i) => x[0] === '+' ? `<li class="plus" style="--n:${i}">${x.slice(1)}</li>` : `<li style="--n:${i}">${x}</li>`).join('')}</ul><p>${n} ${art(a, 'Lire l’article')}.</p><p class="modele"><b>Ce que donne la ligne :</b> <span>${lignes[k]}</span></p></div>`).join('')}</div>
</div>
</div>
</section>

<section class="bande sombre" id="vie">
<div class="large vie-in" data-vie>
<div class="vie-fixe"><div class="feuillet" aria-hidden="true"><h3>Ligne 12</h3><dl>
<dt>Nom</dt><dd><span data-e="0"><s class="faute" data-e="2">BENALLI Samir</s> <span data-e="2">BENALI Samir</span><span class="premier">BENALLI Samir</span></span></dd>
<dt>Emploi</dt><dd><span data-e="0">Plongeur, employé</span></dd>
<dt>Entrée</dt><dd><span data-e="0">06/10/2026</span></dd>
<dt>Mention</dt><dd><span data-e="0">Contrat à durée déterminée</span><span class="trace" data-e="1">16/01/2027 : passage en CDI</span></dd>
<dt>Sortie</dt><dd><span data-e="3">30/06/2028</span><span class="trace" data-e="4">Conservée jusqu’au 30/06/2033</span></dd></dl>
<div class="tamp" data-e="3">Sorti le<br>30 juin 2028</div></div><div class="jauge" aria-hidden="true"><i></i></div></div>
<ol class="etapes">
<li><h3>Samir arrive</h3><p>Vous choisissez « CDD », vous tapez son nom, son emploi et sa date d’entrée. La mention obligatoire s’inscrit d’elle-même, à la suite des embauches précédentes.</p></li>
<li><h3>Son contrat change</h3><p>Il passe en CDI. Vous notez l’événement au moment où il survient, comme le demande l’${art('d1221-25', 'article D. 1221-25')}. L’historique reste sur sa ligne.</p></li>
<li><h3>Vous repérez une faute</h3><p>Son nom prend un seul « l ». Vous corrigez, sans rien effacer : l’ancienne valeur, l’heure et le motif restent dans le journal, imprimé à la fin du registre.</p></li>
<li><h3>Il s’en va</h3><p>Vous tamponnez la date de sortie. Sa ligne reste à sa place, son numéro ne sera jamais réutilisé.</p></li>
<li><h3>Cinq ans plus tard</h3><p>Le délai de conservation prend fin (${art('r1221-26', 'article R. 1221-26')}). L’outil vous propose de retirer ses données personnelles, pour respecter aussi le RGPD.</p></li>
</ol>
</div>
</section>

<section class="bande">
<div class="large duo">
<div data-reveal="left">${calendrier}</div>
<div><h2 data-split>Les dates à ne pas laisser passer</h2><p>Vous entrez les dates que vous connaissez. L’outil calcule les autres à partir du code du travail, cite l’article et les envoie dans votre agenda.</p>
<ul class="alertes">
<li><b>Fin de CDD</b><span>Un contrat qui continue après son terme devient un CDI (${art('l1243-11', 'L. 1243-11')}).</span></li>
<li><b>Période d’essai</b><span>La date limite pour prévenir le salarié, délai compris (${art('l1221-25', 'L. 1221-25')}).</span></li>
<li><b>Visite médicale</b><span>Dans les trois mois qui suivent la prise de poste en général (${art('r4624-10', 'R. 4624-10')}), deux mois pour un apprenti (${art('r6222-36', 'R. 6222-36')}), avant l’affectation pour un mineur (${art('r4624-18', 'R. 4624-18')}).</span></li>
<li><b>Titre de travail</b><span>Une alerte quatre mois avant la fin de validité, pour laisser au salarié le temps de renouveler.</span></li>
</ul></div>
</div>
</section>

<section class="bande pap">
<div class="large duo g">
<div><h2 data-split>Le jour où l’inspection demande le registre</h2><p>L’agent de contrôle peut se le faire présenter pendant sa visite (${art('l8113-4', 'article L. 8113-4')}). Vous lui tendez un document daté, paginé, lisible par quelqu’un qui ne connaît pas votre outil.</p>
<ul class="liste"><li>Salariés, stagiaires et volontaires dans trois parties distinctes</li><li>Liste des titres de travail et des déclarations de détachement à joindre</li><li>Journal de toutes les corrections, avec l’ancienne valeur</li><li>Page de signature pour la personne qui tient le registre</li></ul>
<p class="src">Registre absent, pas à jour ou incomplet : jusqu’à 750 € d’amende par salarié concerné, selon <a href="https://entreprendre.service-public.gouv.fr/vosdroits/F1784" rel="noopener">Service-Public</a>. <a href="guide-controle-amende.html">Comment se passe un contrôle</a>.</p></div>
<div data-reveal="right">${controle}</div>
</div>
</section>

<section class="bande">
<div class="large">
<div class="duo"><div class="intro"><h2 data-split>Carnet, tableur ou registre en ligne ?</h2><p>La loi n’impose aucune forme. Voici ce que chaque solution fait bien, et ce qu’elle vous laisse à faire.</p></div><div data-reveal="up">${etagere}</div></div>
<div class="defile compare" tabindex="0" role="region" aria-label="Comparatif des solutions, tableau qui défile"><table class="t"><thead><tr><th scope="col">Critère</th><th scope="col">Carnet papier</th><th scope="col">Modèle Excel gratuit</th><th scope="col">Logiciel de paie ou RH</th><th scope="col" class="nous">Registre du Personnel Express</th></tr></thead><tbody>
<tr><th scope="row">Coût</th><td data-l="Carnet papier">Quelques euros le carnet</td><td data-l="Modèle Excel gratuit">Gratuit</td><td data-l="Logiciel de paie ou RH">Souvent compris dans un abonnement mensuel</td><td class="nous" data-l="Registre du Personnel Express"><span data-prix="complet">39 €</span> pour 12 mois, saisie gratuite</td></tr>
<tr><th scope="row">Mentions selon le contrat</th><td data-l="Carnet papier">À connaître</td><td data-l="Modèle Excel gratuit">À connaître</td><td data-l="Logiciel de paie ou RH">Variable selon le logiciel</td><td class="nous" data-l="Registre du Personnel Express">Ajoutées et contrôlées ligne par ligne</td></tr>
<tr><th scope="row">Corrections</th><td data-l="Carnet papier">Rature visible</td><td data-l="Modèle Excel gratuit">Aucune trace si on écrase une cellule</td><td data-l="Logiciel de paie ou RH">Variable selon le logiciel</td><td class="nous" data-l="Registre du Personnel Express">Ancienne valeur, heure et motif gardés</td></tr>
<tr><th scope="row">Échéances</th><td data-l="Carnet papier">Non</td><td data-l="Modèle Excel gratuit">À programmer soi-même</td><td data-l="Logiciel de paie ou RH">Souvent</td><td class="nous" data-l="Registre du Personnel Express">Calculées, export vers votre agenda</td></tr>
<tr><th scope="row">À surveiller</th><td data-l="Carnet papier">Perte, dégât des eaux, écriture illisible</td><td data-l="Modèle Excel gratuit">Suppression d’une ligne par erreur</td><td data-l="Logiciel de paie ou RH">Accès au registre si vous résiliez</td><td class="nous" data-l="Registre du Personnel Express">Sauvegarde à faire vous-même</td></tr>
</tbody></table></div>
<p class="src apres">Vous utilisez déjà un logiciel de paie qui édite un registre complet ? Gardez-le, vous n’avez pas besoin de nous.</p>
</div>
</section>

<section class="bande encre">
<div class="large duo g">
<div><h2 data-split>Les noms de vos salariés restent chez vous</h2><p>Le registre s’enregistre dans votre navigateur, sur votre appareil. Nous n’avons ni compte à vous faire créer, ni serveur qui reçoit vos données.</p>
<ul class="liste"><li>Sauvegarde en un fichier, protégée par mot de passe si vous le souhaitez</li><li>Aucun numéro de sécurité sociale demandé, aucune donnée de santé</li><li>Export CSV toujours gratuit : vous pouvez partir quand vous voulez</li></ul><p><a href="confidentialite.html">Lire la page Confidentialité</a></p></div>
<div data-reveal="scale">${appareil.replace(/#16204a/g, '#0c1433').replace(/#31407c/g, '#5a6bab')}</div>
</div>
</section>

<section class="bande pap" id="tarif">
<div class="large">
<div class="intro"><h2 data-split>Un prix, tous vos salariés</h2><p>Vous remplissez votre registre et vous voyez le document avant de payer.</p></div>
<div class="compte" data-reveal="up"><div><h3>La première année</h3><p class="somme"><span data-prix="complet">39 €</span><small>paiement unique</small></p>
<ul class="liste"><li>Registre complet en PDF, sans filigrane, réédité autant que nécessaire</li><li>Extrait des présents, extrait individuel, échéancier interne</li><li>Dossier « registre électronique » : note au CSE, courrier à l’inspection, fiche RGPD, notice</li><li>Tous les établissements de votre entreprise</li></ul>
<div class="actions"><a class="k-btn" href="creer.html">Ouvrir mon registre</a><a class="k-btn ghost" href="tarif.html">Voir le détail</a></div></div>
<div class="second"><h3>Ensuite, si vous voulez</h3><p class="somme"><span data-prix="suivi">19 €</span><small>pour 12 mois de plus</small></p><p>Jamais prélevé tout seul. Sans renouvellement, votre registre reste lisible, modifiable et exportable.</p><p><b>30 jours pour changer d’avis.</b> Le document ne vous convient pas ? Nous remboursons.</p></div></div>
</div>
</section>

<section class="bande">
<div class="large">
<div class="intro"><h2 data-split>Quatre outils gratuits</h2><p>Sans inscription, sans adresse e-mail.</p></div>
<ul class="rep" data-stagger="80">
<li><a href="test.html">${oMentions}<h3>Mon registre est-il complet ?</h3><p>Dix questions, puis la liste de ce qui manque, avec l’article de loi.</p></a></li>
<li><a href="modele-vierge.html">${oVierge}<h3>Modèle vierge en PDF</h3><p>À votre nom, au format A4 ou A3, avec le nombre de lignes voulu.</p></a></li>
<li><a href="conservation.html">${oGarde}<h3>Jusqu’à quand garder les données ?</h3><p>Entrez une date de départ, obtenez la date de fin pour le registre, la paie et les horaires.</p></a></li>
<li><a href="periode-essai.html">${oEssai}<h3>Fin de période d’essai</h3><p>La date maximale et le dernier jour pour prévenir le salarié.</p></a></li>
</ul>
</div>
</section>

<section class="bande pap">
<div class="large duo haut">
<div class="intro"><h2 data-split>Questions fréquentes</h2><p>Une autre question ? Elle est peut-être dans <a href="aide.html">l’aide</a> ou dans <a href="guides.html">les guides</a>.</p></div>
<div class="faq">${faq.map(([q, r]) => `<details><summary>${q}</summary><div class="rep-q">${r}</div></details>`).join('')}</div>
</div>
</section>

<section class="bande sombre final">
<div class="large final-in"><div class="intro"><h2 data-split>Écrivez la première ligne</h2><p>Ouvrez votre registre, ajoutez votre équipe, regardez le résultat. Vous décidez après.</p><div class="actions"><a class="k-btn rose" href="creer.html">Ouvrir mon registre</a></div></div>
<div class="frise" aria-hidden="true" data-stagger="70">${Object.values(equipe).join('')}</div></div>
</section>`
}];
