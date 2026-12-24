/* registre.js — le métier du registre unique du personnel : mentions, ordre, journal, échéances, import et export.
   Aucun accès à la page : ce fichier se teste aussi dans Node. Références : Code du travail, état au 24 décembre 2026. */
(function (root) {
  'use strict';
  const R = {};

  /* ---------- dates (toujours AAAA-MM-JJ) ---------- */
  const D = s => new Date(s + 'T00:00:00Z'), I = d => d.toISOString().slice(0, 10);
  R.estDate = s => { if (!/^(19|20|21)\d\d-\d\d-\d\d$/.test(s || '')) return false; const d = D(s); return !isNaN(d) && I(d) === s; };
  R.jours = (s, n) => { const d = D(s); d.setUTCDate(d.getUTCDate() + n); return I(d); };
  R.mois = (s, n) => { const d = D(s), j = d.getUTCDate(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n); const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate(); d.setUTCDate(Math.min(j, m)); return I(d); };
  R.ecart = (a, b) => Math.round((D(b) - D(a)) / 864e5);
  R.fr = s => R.estDate(s) ? s.split('-').reverse().join('/') : '';
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  R.long = s => { if (!R.estDate(s)) return ''; const [a, m, j] = s.split('-').map(Number); return `${j === 1 ? '1er' : j} ${MOIS[m - 1]} ${a}`; };
  R.auj = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  R.maintenant = () => { const d = new Date(), z = -d.getTimezoneOffset(), p = n => String(Math.floor(Math.abs(n))).padStart(2, '0'); return new Date(d.getTime() + z * 6e4).toISOString().slice(0, 19) + (z < 0 ? '-' : '+') + p(z / 60) + ':' + p(z % 60); };
  R.horo = ts => ts ? `${R.fr(ts.slice(0, 10))} à ${ts.slice(11, 13)} h ${ts.slice(14, 16)}` : '';

  /* ---------- empreinte SHA-256 (synchrone, sans dépendance) ---------- */
  const KK = [], H0 = []; { let n = 2, k = 0; const fr = x => ((x - Math.floor(x)) * 4294967296) | 0; while (k < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (k < 8) H0[k] = fr(Math.pow(n, 1 / 2)); KK[k++] = fr(Math.pow(n, 1 / 3)); } n++; } }
  R.sha = str => {
    const b = [...new TextEncoder().encode(str)], L = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(Math.floor(L / Math.pow(2, i * 8)) & 255);
    const h = H0.slice(), w = new Int32Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let o = 0; o < b.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (b[o + i * 4] << 24) | (b[o + i * 4 + 1] << 16) | (b[o + i * 4 + 2] << 8) | b[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = (w[i - 16] + (rr(x, 7) ^ rr(x, 18) ^ (x >>> 3)) + w[i - 7] + (rr(y, 17) ^ rr(y, 19) ^ (y >>> 10))) | 0; }
      let [a, c, d, e, f, g, i2, j] = h;
      for (let i = 0; i < 64; i++) { const t1 = (j + (rr(f, 6) ^ rr(f, 11) ^ rr(f, 25)) + ((f & g) ^ (~f & i2)) + KK[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0; j = i2; i2 = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0; }
      [a, c, d, e, f, g, i2, j].forEach((x, i) => h[i] = (h[i] + x) | 0);
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  };
  const canon = o => o && typeof o === 'object' ? Array.isArray(o) ? '[' + o.map(canon).join(',') + ']' : '{' + Object.keys(o).filter(k => o[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(o[k])).join(',') + '}' : JSON.stringify(o === undefined ? null : o);
  const uid = () => { const a = new Uint8Array(8); (root.crypto || globalThis.crypto).getRandomValues(a); return [...a].map(x => x.toString(16).padStart(2, '0')).join(''); };
  R.court = h => h ? h.slice(0, 16).toUpperCase().replace(/(.{4})(?=.)/g, '$1 ') : '';

  /* ---------- catégories de personnes ---------- */
  R.NATURES = {
    cdi: { l: 'CDI', p: 'S', mention: '', desc: 'Contrat à durée indéterminée' },
    cdd: { l: 'CDD', p: 'S', mention: 'contrat à durée déterminée', desc: 'Remplacement, saison, extra, surcroît' },
    apprenti: { l: 'Apprentissage', p: 'S', mention: 'apprenti', desc: 'Contrat d’apprentissage' },
    pro: { l: 'Professionnalisation', p: 'S', mention: 'contrat de professionnalisation', desc: 'Contrat de professionnalisation' },
    interim: { l: 'Intérim', p: 'S', mention: 'salarié temporaire', desc: 'Envoyé par une agence de travail temporaire' },
    groupement: { l: 'Groupement d’employeurs', p: 'S', mention: 'mis à disposition par un groupement d’employeurs', desc: 'Partagé avec d’autres entreprises' },
    stage: { l: 'Stage', p: 'T', mention: '', desc: 'Stage ou période en milieu professionnel' },
    civique: { l: 'Service civique', p: 'V', mention: '', desc: 'Volontaire accueilli dans votre structure' },
    detache: { l: 'Détachement', p: 'D', mention: '', desc: 'Salariés envoyés par une entreprise étrangère' }
  };
  R.PARTIES = {
    S: { l: 'Salariés', un: 'salarié', titre: 'Partie 1 : salariés, dans l’ordre des embauches', pre: '' },
    T: { l: 'Stagiaires', un: 'stagiaire', titre: 'Partie 2 : stagiaires, dans l’ordre d’arrivée', pre: 'ST' },
    V: { l: 'Volontaires en service civique', un: 'volontaire', titre: 'Partie 3 : volontaires en service civique, dans l’ordre d’arrivée', pre: 'SC' },
    D: { l: 'Déclarations de détachement', un: 'déclaration', titre: 'Annexe : déclarations de détachement', pre: 'DT' }
  };
  R.numero = l => l.num ? (R.PARTIES[l.partie].pre ? R.PARTIES[l.partie].pre + ' ' : '') + l.num : '';
  R.nomComplet = l => l.retire ? 'Mentions retirées' : l.partie === 'D' ? (l.detEnt || 'Entreprise étrangère') : [String(l.nom || '').toLocaleUpperCase('fr-FR'), l.prenoms].filter(Boolean).join(' ') || 'Sans nom';

  /* Mentions du registre : tracées dès la mise en service. t : texte, date, bool, choix */
  R.CHAMPS = {
    nature: { l: 'Type de contrat', t: 'nature' }, nom: { l: 'Nom', max: 90 }, prenoms: { l: 'Prénoms', max: 90 }, sexe: { l: 'Sexe', t: 'sexe' }, naissance: { l: 'Date de naissance', t: 'date' }, nationalite: { l: 'Nationalité', max: 60 },
    emploi: { l: 'Emploi', max: 120 }, qualif: { l: 'Qualification', max: 120 }, partiel: { l: 'Temps partiel', t: 'bool' }, saison: { l: 'Saisonnier', t: 'bool' }, entree: { l: 'Date d’entrée', t: 'date' }, sortie: { l: 'Date de sortie', t: 'date' },
    etNom: { l: 'Agence ou groupement', max: 120 }, etAdresse: { l: 'Adresse de l’agence ou du groupement', max: 200 },
    titreOn: { l: 'Titre de travail nécessaire', t: 'bool' }, titreType: { l: 'Type du titre', max: 120 }, titreNum: { l: 'Numéro du titre', max: 60 }, titreCopie: { l: 'Copie du titre annexée', t: 'bool' },
    autoType: { l: 'Autorisation administrative', t: 'auto' }, autoDate: { l: 'Date de l’autorisation ou de la demande', t: 'date' }, autoDem: { l: 'Autorisation encore en attente', t: 'bool' },
    tuteur: { l: 'Nom et prénoms du tuteur', max: 120 }, lieu: { l: 'Lieu de présence', max: 160 },
    detEnt: { l: 'Entreprise étrangère', max: 120 }, detPays: { l: 'Pays', max: 60 }, detNb: { l: 'Nombre de salariés détachés', max: 6 }, detRef: { l: 'Référence de la déclaration', max: 80 }, detCopie: { l: 'Déclaration annexée', t: 'bool' },
    obs: { l: 'Observations', max: 400 }
  };
  /* Suivi interne : jamais imprimé dans le registre, modifiable librement */
  R.SUIVI = { cat: 'Catégorie professionnelle', finPrevue: 'Fin de contrat prévue', essaiFin: 'Fin de la période d’essai', titreFin: 'Fin de validité du titre', suivi: 'Type de suivi médical', visite: 'Dernière visite', visiteProch: 'Prochaine visite' };
  R.CATS = [{ v: 'employe', label: 'Ouvrier ou employé' }, { v: 'maitrise', label: 'Agent de maîtrise ou technicien' }, { v: 'cadre', label: 'Cadre' }];
  R.AUTO = { embauche: 'Autorisation d’embauche', licenciement: 'Autorisation de licenciement' };
  R.valeur = (c, v) => { const t = (R.CHAMPS[c] || {}).t; if (v === undefined || v === null || v === '') return t === 'bool' ? 'non' : ''; if (t === 'bool') return v ? 'oui' : 'non'; if (t === 'date') return R.fr(v); if (t === 'nature') return (R.NATURES[v] || {}).l || v; if (t === 'sexe') return v === 'F' ? 'Femme' : v === 'M' ? 'Homme' : v; if (t === 'auto') return R.AUTO[v] || v; return String(v); };

  /* ---------- mentions manquantes ---------- */
  R.champsRequis = l => {
    if (l.partie === 'T') return ['nom', 'prenoms', 'entree', 'sortie', 'tuteur', 'lieu'];
    if (l.partie === 'V') return ['nom', 'prenoms'];
    if (l.partie === 'D') return ['detEnt', 'detRef', 'detCopie'];
    return ['nom', 'prenoms', 'nationalite', 'naissance', 'sexe', 'emploi', 'qualif', 'entree'].concat(l.nature === 'interim' || l.nature === 'groupement' ? ['etNom', 'etAdresse'] : [], l.titreOn ? ['titreType', 'titreNum', 'titreCopie'] : [], l.autoType ? ['autoDate'] : []);
  };
  R.article = (l, c) => l.partie === 'T' ? 'D. 1221-23-1' : l.partie === 'V' ? 'L. 1221-13' : l.partie === 'D' ? 'L. 1221-15-1' : c === 'nom' || c === 'prenoms' ? 'L. 1221-13' : c === 'titreCopie' ? 'D. 1221-24' : 'D. 1221-23';
  R.manques = l => l.annule || l.retire ? [] : R.champsRequis(l).filter(c => !l[c]).map(c => ({ champ: c, l: R.CHAMPS[c].l, art: R.article(l, c) }));
  R.mentions = l => {
    const m = [], n = R.NATURES[l.nature] || {};
    if (n.mention) m.push(n.mention.charAt(0).toUpperCase() + n.mention.slice(1) + (l.nature === 'cdd' && l.saison ? ' (saisonnier)' : ''));
    if (l.partiel && l.partie === 'S') m.push('Salarié à temps partiel');
    return m;
  };
  R.bilan = reg => { const ls = reg.lignes.filter(l => !l.annule && !l.retire); let t = 0, k = 0; ls.forEach(l => { const r = R.champsRequis(l).length, m = R.manques(l).length; t += r; k += r - m; }); return { total: t, ok: k, pc: t ? Math.floor(k / t * 100) : 0, lignes: ls.filter(l => R.manques(l).length).length }; };
  R.present = (l, j = R.auj()) => !l.annule && !l.retire && (!l.entree || l.entree <= j) && !(l.sortie && l.sortie < j);
  R.effectif = (reg, j = R.auj()) => reg.lignes.filter(l => l.partie === 'S' && l.entree && R.present(l, j)).length;

  /* ---------- registre, lignes, journal ---------- */
  R.nouveau = (ent = {}, o = {}) => ({ id: uid(), cree: R.maintenant(), service: '', ent: Object.assign({ nom: '', siret: '', adresse: '', cp: '', ville: '', ape: '', dirigeant: '' }, ent), resp: o.resp || '', cse: o.cse || '', metier: o.metier || 'autre', support: o.support || 'electronique', lignes: [], journal: [] });
  const legal = l => { const o = {}; ['id', 'partie', 'num', 'evts', 'annule', 'retire', 'ins', ...Object.keys(R.CHAMPS)].forEach(k => { if (l[k] !== undefined && l[k] !== '' && l[k] !== false) o[k] = l[k]; }); return o; };
  const empreinteLigne = l => R.sha(canon(legal(l)));
  const ecrire = (reg, act, l, detail) => {
    const prev = reg.journal.length ? reg.journal[reg.journal.length - 1].h : '0', e = { n: reg.journal.length + 1, ts: R.maintenant(), act, lid: l ? l.id : '', num: l ? R.numero(l) : '', detail: Object.assign({ sel: uid() }, detail) };
    e.d = R.sha(canon(e.detail)); e.e = l ? empreinteLigne(l) : ''; e.h = R.sha([prev, e.n, e.ts, e.act, e.lid, e.num, e.d, e.e].join('|')); reg.journal.push(e); return e;
  };
  const propre = d => { const o = {}; for (const k in R.CHAMPS) { if (d[k] === undefined) continue; const c = R.CHAMPS[k]; let v = d[k]; if (c.t === 'bool') v = !!v; else if (c.t === 'date') v = R.estDate(v) ? v : ''; else if (k === 'nationalite') v = R.nationalite(v).slice(0, 60); else v = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, c.max || 120); o[k] = v; } return o; };
  const suiviPropre = s => { const o = {}; for (const k in R.SUIVI) { const v = (s || {})[k]; if (v) o[k] = /^(cat|suivi)$/.test(k) ? String(v).slice(0, 20) : R.estDate(v) ? v : ''; } return o; };
  /* efface les champs qui n'ont pas de sens pour ce type de personne */
  R.nettoyer = l => {
    const S = l.partie === 'S', garde = S ? null : l.partie === 'T' ? ['nom', 'prenoms', 'entree', 'sortie', 'tuteur', 'lieu', 'obs'] : l.partie === 'V' ? ['nom', 'prenoms', 'entree', 'sortie', 'obs'] : ['detEnt', 'detPays', 'detNb', 'detRef', 'detCopie', 'entree', 'sortie', 'obs'];
    if (garde) Object.keys(R.CHAMPS).forEach(k => { if (k !== 'nature' && !garde.includes(k)) delete l[k]; });
    else { ['tuteur', 'lieu', 'detEnt', 'detPays', 'detNb', 'detRef', 'detCopie'].forEach(k => delete l[k]); if (l.nature !== 'interim' && l.nature !== 'groupement') { delete l.etNom; delete l.etAdresse; } if (l.nature !== 'cdd') delete l.saison; if (!l.titreOn) { delete l.titreType; delete l.titreNum; delete l.titreCopie; } if (!l.autoType) { delete l.autoDate; delete l.autoDem; } }
    return l;
  };
  const trier = (a, b) => (a.entree || '9999').localeCompare(b.entree || '9999') || (a.num || 0) - (b.num || 0) || (a.ordre || 0) - (b.ordre || 0);
  R.lignes = (reg, p) => reg.lignes.filter(l => !p || l.partie === p).slice().sort(trier);
  const renumeroter = reg => Object.keys(R.PARTIES).forEach(p => R.lignes(reg, p).forEach((l, i) => l.num = i + 1));
  R.ajouter = (reg, data, suivi, o = {}) => {
    const n = R.NATURES[data.nature] ? data.nature : 'cdi', l = R.nettoyer(Object.assign({ id: uid(), partie: R.NATURES[n].p, ins: R.auj(), ordre: reg.lignes.length + 1, evts: [] }, propre(data), { nature: n })); l.s = suiviPropre(suivi);
    if (reg.service) { l.num = reg.lignes.filter(x => x.partie === l.partie).reduce((m, x) => Math.max(m, x.num || 0), 0) + 1; reg.lignes.push(l); ecrire(reg, 'inscription', l, { ligne: legal(l), source: o.source || 'saisie' }); }
    else { reg.lignes.push(l); renumeroter(reg); }
    return l;
  };
  R.trouver = (reg, id) => reg.lignes.find(l => l.id === id);
  /* avant la mise en service : modification libre */
  R.modifier = (reg, id, data, suivi) => { const l = R.trouver(reg, id); if (reg.service) throw new Error('Registre en service : utilisez une correction.'); const n = data.nature || l.nature; Object.assign(l, propre(data), { nature: n, partie: R.NATURES[n].p }); R.nettoyer(l); if (suivi) l.s = suiviPropre(suivi); renumeroter(reg); return l; };
  R.supprimer = (reg, id) => { if (reg.service) throw new Error('Registre en service : une ligne ne s’efface pas, elle s’annule.'); reg.lignes = reg.lignes.filter(l => l.id !== id); renumeroter(reg); };
  R.suivre = (reg, id, suivi) => { const l = R.trouver(reg, id); l.s = suiviPropre(Object.assign({}, l.s, suivi)); return l; };
  R.mettreEnService = reg => { if (reg.service) return; renumeroter(reg); reg.service = R.maintenant(); ecrire(reg, 'ouverture', null, { etablissement: reg.ent.nom, lignes: reg.lignes.length }); reg.lignes.forEach(l => { l.reprise = l.entree && l.entree < reg.service.slice(0, 10); }); Object.keys(R.PARTIES).forEach(p => R.lignes(reg, p).forEach(l => ecrire(reg, 'inscription', l, { ligne: legal(l), source: 'mise en service' }))); };
  R.corriger = (reg, id, data, motif) => {
    const l = R.trouver(reg, id), p = propre(data), av = {}, ap = {}; if (p.nature && R.NATURES[p.nature].p !== l.partie) throw new Error('Changer de partie du registre impose d’annuler la ligne puis d’en créer une autre.');
    const avant = Object.assign({}, l); Object.assign(l, p); R.nettoyer(l);
    Object.keys(R.CHAMPS).forEach(k => { const a = avant[k] || '', b = l[k] || ''; if (a !== b) { av[k] = a; ap[k] = b; } });
    if (!Object.keys(av).length) return null; ecrire(reg, 'correction', l, { avant: av, apres: ap, motif: String(motif || '').slice(0, 300) }); return l;
  };
  R.EVTS = {
    emploi: { l: 'Changement d’emploi ou de qualification', c: ['emploi', 'qualif'] }, cdi: { l: 'Passage en CDI', c: [] }, renouv: { l: 'Renouvellement ou prolongation du contrat', c: [] }, temps: { l: 'Changement de temps de travail', c: ['partiel'] },
    titre: { l: 'Nouveau titre autorisant à travailler', c: ['titreType', 'titreNum', 'titreCopie'] }, auto: { l: 'Demande ou autorisation de licenciement', c: ['autoType', 'autoDate', 'autoDem'] }, autre: { l: 'Autre événement', c: [] }
  };
  R.evenement = (reg, id, { type, date, data = {}, texte = '', suivi }) => {
    const l = R.trouver(reg, id), av = {}, ap = {}, avant = Object.assign({}, l), p = propre(data); if (type === 'cdi') p.nature = 'cdi'; Object.assign(l, p); R.nettoyer(l); if (suivi) l.s = suiviPropre(Object.assign({}, l.s, suivi)); if (type === 'cdi') delete l.s.finPrevue;
    Object.keys(R.CHAMPS).forEach(k => { const a = avant[k] || '', b = l[k] || ''; if (a !== b) { av[k] = a; ap[k] = b; } });
    const phr = { emploi: () => [av.emploi !== undefined ? `emploi : ${l.emploi} (avant : ${av.emploi || 'non renseigné'})` : '', av.qualif !== undefined ? `qualification : ${l.qualif} (avant : ${av.qualif || 'non renseignée'})` : ''].filter(Boolean).join(' ; '), cdi: () => `passage en CDI (avant : ${R.NATURES[avant.nature].l})`, renouv: () => `contrat prolongé${suivi && suivi.finPrevue ? ' jusqu’au ' + R.fr(suivi.finPrevue) : ''}`, temps: () => l.partiel ? 'passage à temps partiel' : 'passage à temps plein', titre: () => `nouveau titre : ${l.titreType || ''} n° ${l.titreNum || ''} (avant : ${avant.titreNum ? 'n° ' + avant.titreNum : 'aucun'})`, auto: () => l.autoDem ? 'autorisation de licenciement demandée' : 'autorisation de licenciement obtenue', autre: () => '' }[type]();
    const t = [phr, String(texte || '').replace(/\s+/g, ' ').trim().slice(0, 300)].filter(Boolean).join(' ; '); if (!t) return null;
    const ev = { date: R.estDate(date) ? date : R.auj(), type, texte: t }; l.evts = (l.evts || []).concat(ev).sort((a, b) => a.date.localeCompare(b.date));
    if (reg.service) ecrire(reg, 'événement', l, { date: ev.date, texte: t, avant: av, apres: ap }); return l;
  };
  R.depart = (reg, id, sortie, suivi) => { const l = R.trouver(reg, id), a = l.sortie || ''; l.sortie = sortie; if (suivi) l.s = suiviPropre(Object.assign({}, l.s, suivi)); if (reg.service) ecrire(reg, 'sortie', l, { avant: { sortie: a }, apres: { sortie } }); return l; };
  R.annuler = (reg, id, motif) => { const l = R.trouver(reg, id); l.annule = { date: R.auj(), motif: String(motif || '').replace(/\s+/g, ' ').trim().slice(0, 300) }; ecrire(reg, 'annulation', l, { motif: l.annule.motif }); return l; };
  /* après 5 ans : les données personnelles partent, le numéro et l'empreinte restent */
  R.finConservation = l => l.sortie && l.partie !== 'D' ? R.mois(l.sortie, 60) : '';
  R.retirer = (reg, id) => { const l = R.trouver(reg, id), f = R.finConservation(l); if (!f || f >= R.auj()) throw new Error('Le délai de conservation n’est pas terminé.'); Object.keys(R.CHAMPS).forEach(k => delete l[k]); l.nature = R.PARTIES[l.partie] ? (l.partie === 'T' ? 'stage' : l.partie === 'V' ? 'civique' : 'cdi') : 'cdi'; l.evts = []; l.s = {}; delete l.annule; l.retire = R.auj(); reg.journal.forEach(e => { if (e.lid === id) delete e.detail; }); if (reg.service) ecrire(reg, 'retrait', l, { motif: 'Fin du délai de conservation de 5 ans' }); return l; };
  R.etablissement = (reg, ent) => { const av = {}, ap = {}; for (const k of ['nom', 'siret', 'adresse', 'cp', 'ville', 'ape']) { const b = String(ent[k] == null ? reg.ent[k] || '' : ent[k]).slice(0, 200); if ((reg.ent[k] || '') !== b) { av[k] = reg.ent[k] || ''; ap[k] = b; } } Object.assign(reg.ent, ent); if (reg.service && Object.keys(av).length) ecrire(reg, 'établissement', null, { avant: av, apres: ap }); };
  R.verifier = reg => {
    const err = []; let prev = '0'; const last = {};
    reg.journal.forEach((e, i) => { if (e.n !== i + 1) err.push(`Opération ${i + 1} : numéro inattendu.`); if (e.detail && R.sha(canon(e.detail)) !== e.d) err.push(`Opération ${e.n} : contenu modifié.`); if (R.sha([prev, e.n, e.ts, e.act, e.lid, e.num, e.d, e.e].join('|')) !== e.h) err.push(`Opération ${e.n} : chaîne rompue.`); prev = e.h; if (e.lid) last[e.lid] = e.e; });
    if (reg.service) { reg.lignes.forEach(l => { if (!last[l.id]) err.push(`Ligne ${R.numero(l)} : absente du journal.`); else if (last[l.id] !== empreinteLigne(l)) err.push(`Ligne ${R.numero(l)} : contenu différent du journal.`); }); Object.keys(last).forEach(id => { if (!R.trouver(reg, id)) err.push('Une ligne du journal n’existe plus dans le registre.'); }); }
    return { ok: !err.length, err: [...new Set(err)] };
  };
  R.empreinte = reg => reg.journal.length ? reg.journal[reg.journal.length - 1].h : '';
  R.phrase = e => {
    if (!e.detail) return 'Détail retiré à la fin du délai de conservation.'; const d = e.detail, ch = d.avant ? Object.keys(d.avant).map(k => `${(R.CHAMPS[k] || { l: { nom: 'Nom', siret: 'SIRET', adresse: 'Adresse', cp: 'Code postal', ville: 'Ville', ape: 'Code APE' }[k] || k }).l} : « ${R.valeur(k, d.avant[k]) || 'vide'} » devient « ${R.valeur(k, d.apres[k]) || 'vide'} »`).join(' ; ') : '';
    const P = {
      ouverture: () => `Mise en service du registre avec ${d.lignes} ligne${d.lignes > 1 ? 's' : ''}.`,
      inscription: () => `Inscription${d.source && d.source !== 'saisie' ? ` (${d.source})` : ''} : ${R.nomComplet(d.ligne)}${d.ligne.entree ? ', entrée le ' + R.fr(d.ligne.entree) : ''}.`,
      correction: () => `${ch}.${d.motif ? ' Motif : ' + d.motif : ''}`,
      'événement': () => `${R.fr(d.date)}, ${d.texte}.`,
      sortie: () => `Date de sortie : ${R.fr(d.apres.sortie)}${d.avant.sortie ? ' (avant : ' + R.fr(d.avant.sortie) + ')' : ''}.`,
      annulation: () => `Ligne annulée. Motif : ${d.motif}`,
      retrait: () => d.motif + '.',
      'établissement': () => ch + '.'
    };
    try { return P[e.act] ? P[e.act]() : ''; } catch (x) { return 'Détail illisible.'; }
  };

  /* ---------- délais légaux ---------- */
  R.essaiMax = l => {
    if (!R.estDate(l.entree)) return null; const s = l.s || {};
    if (l.nature === 'cdi' && s.cat) { const n = { employe: 2, maitrise: 3, cadre: 4 }[s.cat]; return n ? { fin: R.jours(R.mois(l.entree, n), -1), txt: `${n} mois au maximum pour un CDI de cette catégorie, sans compter un renouvellement prévu par la branche.`, art: 'L. 1221-19' } : null; }
    if (l.nature === 'cdd' && R.estDate(s.finPrevue) && s.finPrevue >= l.entree) { const j = R.ecart(l.entree, s.finPrevue) + 1, sem = Math.max(1, Math.floor(j / 7)), court = s.finPrevue < R.mois(l.entree, 6), a = R.jours(l.entree, Math.min(sem, court ? 14 : 31) - 1), b = R.jours(R.mois(l.entree, 1), -1), fin = !court && a > b ? b : a; return { fin, txt: `un jour par semaine de contrat, ${court ? 'deux semaines' : 'un mois'} au maximum pour cette durée.`, art: 'L. 1242-10' }; }
    return null;
  };
  /* dernier jour pour prévenir le salarié en respectant L. 1221-25 (rupture par l'employeur, essai d'au moins une semaine) */
  R.prevenance = (entree, fin) => { if (R.ecart(entree, fin) < 6) return null; for (let d = fin; d >= entree; d = R.jours(d, -1)) { const k = R.ecart(entree, d) + 1, dl = k < 8 ? ['24 heures', R.jours(d, 1)] : d < R.mois(entree, 1) ? ['48 heures', R.jours(d, 2)] : d < R.mois(entree, 3) ? ['deux semaines', R.jours(d, 14)] : ['un mois', R.mois(d, 1)]; if (dl[1] <= fin) return { jour: d, delai: dl[0] }; } return { jour: entree, delai: '24 heures' }; };
  R.age = (naissance, j) => { if (!R.estDate(naissance) || !R.estDate(j)) return null; let a = +j.slice(0, 4) - +naissance.slice(0, 4); if (j.slice(5) < naissance.slice(5)) a--; return a; };
  R.SUIVIS = [{ v: 'simple', label: 'Suivi simple' }, { v: 'nuit', label: 'Travail de nuit' }, { v: 'adapte', label: 'Autre suivi adapté fixé par le médecin' }, { v: 'renforce', label: 'Suivi renforcé (poste à risques)' }];
  R.visite = l => {
    if (!['cdi', 'cdd', 'apprenti', 'pro'].includes(l.nature) || !R.estDate(l.entree)) return null; const s = l.s || {}, k = s.suivi || 'simple';
    if (s.visiteProch) return { date: s.visiteProch, txt: 'Date indiquée par votre service de santé au travail.', art: '' };
    if (s.visite) { if (k === 'renforce') return { date: R.mois(s.visite, 24), txt: 'Visite intermédiaire au plus tard 2 ans après l’examen du médecin du travail, puis nouvel examen au plus tard à 4 ans.', art: 'R. 4624-28' }; const a = k === 'simple' ? 5 : 3; return { date: R.mois(s.visite, a * 12), txt: `Renouvellement au plus tard ${a} ans après la dernière visite. Le médecin du travail peut fixer une date plus proche.`, art: k === 'simple' ? 'R. 4624-16' : 'R. 4624-17' }; }
    const mineur = l.naissance && R.age(l.naissance, l.entree) < 18;
    if (k === 'renforce') return { date: l.entree, avant: 1, txt: 'Examen médical d’aptitude avant l’affectation au poste.', art: 'R. 4624-24' };
    if (k === 'nuit' || mineur) return { date: l.entree, avant: 1, txt: `Visite avant l’affectation au poste (${mineur ? 'salarié de moins de 18 ans' : 'travail de nuit'}).`, art: 'R. 4624-18' };
    if (l.nature === 'apprenti') return { date: R.mois(l.entree, 2), txt: 'Visite au plus tard 2 mois après l’embauche d’un apprenti.', art: 'R. 6222-36' };
    return { date: R.mois(l.entree, 3), txt: 'Visite d’information et de prévention au plus tard 3 mois après la prise de poste, sauf dispense liée à une visite récente.', art: 'R. 4624-10' };
  };
  R.TYPES = { contrat: 'Fin de contrat', titre: 'Titre de travail', essai: 'Période d’essai', visite: 'Visite médicale', garde: 'Conservation' };
  R.echeances = (reg, j = R.auj(), fen = 30) => {
    const out = [], add = (l, type, date, titre, txt, art, o = {}) => { if (!R.estDate(date)) return; const n = R.ecart(j, date); out.push({ lid: l.id, num: R.numero(l), nom: R.nomComplet(l), emploi: l.emploi || '', type, date, n, titre, txt, art: art || '', niveau: o.info && n < 0 ? 'faire' : n < 0 ? 'retard' : n <= (o.fen || fen) ? 'proche' : 'loin' }); };
    reg.lignes.forEach(l => {
      if (l.annule || l.retire) return; const s = l.s || {}, parti = l.sortie && l.sortie < j;
      if (l.partie === 'T' || l.partie === 'V') { if (l.sortie && !parti) add(l, 'contrat', l.sortie, l.partie === 'T' ? 'Fin du stage' : 'Fin de la mission', 'La date est déjà inscrite au registre.', ''); }
      else if (l.partie === 'D') { if (l.sortie && !parti) add(l, 'contrat', l.sortie, 'Fin du détachement', 'Demandez une nouvelle déclaration si la mission continue.', 'L. 1262-2-1'); }
      else if (!parti) {
        const avant = d => !l.sortie || d <= l.sortie;
        if (l.sortie) add(l, 'contrat', l.sortie, 'Départ prévu', 'La date de sortie est déjà inscrite au registre.', '');
        else if (s.finPrevue && l.nature !== 'cdi') add(l, 'contrat', s.finPrevue, { interim: 'Fin de la mission d’intérim', apprenti: 'Fin du contrat d’apprentissage', pro: 'Fin du contrat de professionnalisation' }[l.nature] || (l.nature === 'groupement' ? 'Fin de la mise à disposition' : 'Fin du CDD'), l.nature === 'cdd' ? 'Notez la date de sortie. Si le travail continue après le terme, le contrat devient un CDI.' : 'Notez la date de sortie ou la prolongation.', l.nature === 'cdd' ? 'L. 1243-11' : '');
        if (s.essaiFin && s.essaiFin >= R.jours(j, -7) && avant(s.essaiFin)) { const p = R.prevenance(l.entree || s.essaiFin, s.essaiFin); add(l, 'essai', s.essaiFin, 'Fin de la période d’essai', p ? `Si vous ne confirmez pas l’embauche, prévenez au plus tard le ${R.fr(p.jour)} (délai de ${p.delai}).` : 'Décidez avant cette date.', p ? 'L. 1221-25' : ''); }
        if (l.titreOn && s.titreFin && avant(s.titreFin)) add(l, 'titre', s.titreFin, 'Fin de validité du titre', 'Le salarié dépose en général sa demande de renouvellement entre 4 et 2 mois avant cette date. Demandez-lui le justificatif puis notez le nouveau titre.', 'D. 1221-24', { fen: 122 });
        const v = R.visite(l); if (v && avant(v.date) && !(s.finPrevue && s.finPrevue < v.date) && !(v.avant && l.entree < R.mois(j, -12) && !s.suivi)) add(l, 'visite', v.date, s.visite ? 'Prochaine visite médicale' : 'Visite médicale d’embauche', v.txt, v.art);
      }
      const f = R.finConservation(l); if (f && l.sortie < j) add(l, 'garde', f, 'Fin des 5 ans de conservation', 'Après cette date, vous pouvez retirer les données personnelles de la ligne.', 'R. 1221-26', { info: 1 });
    });
    return out.sort((a, b) => a.date.localeCompare(b.date));
  };
  R.dans = n => n < -1 ? `il y a ${dur(-n)}` : n === -1 ? 'hier' : n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${dur(n)}`;
  const dur = n => { if (n < 45) return `${n} jours`; const m = Math.round(n / 30.44), a = Math.floor(m / 12), r = m % 12; return a ? `${a} an${a > 1 ? 's' : ''}${r ? ` et ${r} mois` : ''}` : `${m} mois`; };

  /* ---------- nationalités ---------- */
  R.EEE = ['Française', 'Allemande', 'Autrichienne', 'Belge', 'Bulgare', 'Chypriote', 'Croate', 'Danoise', 'Espagnole', 'Estonienne', 'Finlandaise', 'Grecque', 'Hongroise', 'Irlandaise', 'Italienne', 'Lettone', 'Lituanienne', 'Luxembourgeoise', 'Maltaise', 'Néerlandaise', 'Polonaise', 'Portugaise', 'Roumaine', 'Slovaque', 'Slovène', 'Suédoise', 'Tchèque', 'Islandaise', 'Liechtensteinoise', 'Norvégienne', 'Suisse'];
  R.NATIONALITES = R.EEE.concat(['Afghane', 'Albanaise', 'Algérienne', 'Américaine', 'Andorrane', 'Angolaise', 'Argentine', 'Arménienne', 'Australienne', 'Azerbaïdjanaise', 'Bangladaise', 'Béninoise', 'Biélorusse', 'Bolivienne', 'Bosnienne', 'Brésilienne', 'Britannique', 'Burkinabè', 'Burundaise', 'Cambodgienne', 'Camerounaise', 'Canadienne', 'Cap-verdienne', 'Centrafricaine', 'Chilienne', 'Chinoise', 'Colombienne', 'Comorienne', 'Congolaise', 'Coréenne', 'Costaricienne', 'Cubaine', 'Djiboutienne', 'Dominicaine', 'Égyptienne', 'Équatorienne', 'Érythréenne', 'Éthiopienne', 'Gabonaise', 'Gambienne', 'Géorgienne', 'Ghanéenne', 'Guinéenne', 'Haïtienne', 'Indienne', 'Indonésienne', 'Irakienne', 'Iranienne', 'Israélienne', 'Ivoirienne', 'Japonaise', 'Jordanienne', 'Kazakhstanaise', 'Kényane', 'Kosovare', 'Laotienne', 'Libanaise', 'Libérienne', 'Libyenne', 'Macédonienne', 'Malaisienne', 'Malgache', 'Malienne', 'Marocaine', 'Mauricienne', 'Mauritanienne', 'Mexicaine', 'Moldave', 'Monégasque', 'Mongole', 'Monténégrine', 'Mozambicaine', 'Népalaise', 'Nigériane', 'Nigérienne', 'Ougandaise', 'Ouzbèke', 'Pakistanaise', 'Palestinienne', 'Paraguayenne', 'Péruvienne', 'Philippine', 'Russe', 'Rwandaise', 'Sénégalaise', 'Serbe', 'Sierra-léonaise', 'Singapourienne', 'Somalienne', 'Soudanaise', 'Sri-lankaise', 'Syrienne', 'Tadjike', 'Tanzanienne', 'Tchadienne', 'Thaïlandaise', 'Togolaise', 'Tunisienne', 'Turkmène', 'Turque', 'Ukrainienne', 'Uruguayenne', 'Vénézuélienne', 'Vietnamienne', 'Yéménite', 'Apatride']);
  const norme = R.norme = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const PAYS = { france: 'Française', allemagne: 'Allemande', espagne: 'Espagnole', italie: 'Italienne', portugal: 'Portugaise', belgique: 'Belge', suisse: 'Suisse', maroc: 'Marocaine', algerie: 'Algérienne', tunisie: 'Tunisienne', senegal: 'Sénégalaise', mali: 'Malienne', roumanie: 'Roumaine', pologne: 'Polonaise', turquie: 'Turque', fr: 'Française', fra: 'Française' };
  const masc = x => norme(x).replace(/ienne$/, 'ien').replace(/enne$/, 'en').replace(/onne$/, 'on').replace(/ane$/, 'an').replace(/ine$/, 'in').replace(/que$/, 'c').replace(/(ais|ois|and|ol|ain|an|ard)e$/, '$1');
  R.nationalite = s => { s = s || ''; const n = norme(s); if (!n) return ''; if (PAYS[n]) return PAYS[n]; return R.NATIONALITES.find(x => norme(x) === n) || R.NATIONALITES.find(x => masc(x) === n || masc(x) + 's' === n || norme(x) + 's' === n) || { grec: 'Grecque', turc: 'Turque', letton: 'Lettone', chinois: 'Chinoise', allemand: 'Allemande' }[n] || String(s).trim(); };
  R.besoinTitre = s => { const n = R.nationalite(s); return n ? !R.EEE.includes(n) : false; };

  /* ---------- métiers : emplois proposés, catégories usuelles, types de contrats fréquents ---------- */
  const E = 'employe', M = 'maitrise', X = 'cadre';
  R.METIERS = {
    resto: { l: 'Restaurant, café, hôtel', ape: ['55', '56'], f: ['cdi', 'cdd', 'apprenti', 'interim'], e: [['Serveur', 'Employé', E], ['Serveuse', 'Employée', E], ['Chef de rang', 'Employé qualifié', E], ['Commis de cuisine', 'Employé', E], ['Cuisinier', 'Employé qualifié', E], ['Cuisinière', 'Employée qualifiée', E], ['Chef de cuisine', 'Agent de maîtrise', M], ['Plongeur', 'Employé', E], ['Barman', 'Employé qualifié', E], ['Réceptionniste', 'Employé', E], ['Femme de chambre', 'Employée', E], ['Directeur de restaurant', 'Cadre', X]], note: 'Un extra embauché pour une seule soirée s’inscrit comme les autres, avec la mention « contrat à durée déterminée ».' },
    commerce: { l: 'Commerce, boulangerie, artisanat alimentaire', ape: ['10', '45', '46', '47'], f: ['cdi', 'cdd', 'apprenti', 'stage'], e: [['Vendeur', 'Employé', E], ['Vendeuse', 'Employée', E], ['Boulanger', 'Ouvrier qualifié', E], ['Boulangère', 'Ouvrière qualifiée', E], ['Pâtissier', 'Ouvrier qualifié', E], ['Boucher', 'Ouvrier qualifié', E], ['Hôte de caisse', 'Employé', E], ['Hôtesse de caisse', 'Employée', E], ['Employé de libre-service', 'Employé', E], ['Responsable de magasin', 'Agent de maîtrise', M], ['Livreur', 'Employé', E]], note: 'Les apprentis portent la mention « apprenti », y compris pendant leurs semaines de cours.' },
    btp: { l: 'Bâtiment, travaux, dépannage', ape: ['41', '42', '43'], f: ['cdi', 'cdd', 'apprenti', 'interim', 'detache'], e: [['Maçon', 'Ouvrier qualifié', E], ['Manœuvre', 'Ouvrier', E], ['Plombier', 'Ouvrier qualifié', E], ['Électricien', 'Ouvrier qualifié', E], ['Peintre', 'Ouvrier qualifié', E], ['Couvreur', 'Ouvrier qualifié', E], ['Menuisier', 'Ouvrier qualifié', E], ['Chef d’équipe', 'Ouvrier hautement qualifié', E], ['Conducteur de travaux', 'Agent de maîtrise', M], ['Assistante administrative', 'Employée', E]], note: 'Sur un chantier distinct, la copie des titres de travail des salariés étrangers doit être disponible sur place.' },
    industrie: { l: 'Atelier, industrie, garage', ape: ['01x', '11', '13', '14', '15', '16', '17', '18', '20', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32', '33'], f: ['cdi', 'cdd', 'interim', 'apprenti'], e: [['Opérateur de production', 'Ouvrier', E], ['Soudeur', 'Ouvrier qualifié', E], ['Mécanicien', 'Ouvrier qualifié', E], ['Magasinier', 'Ouvrier', E], ['Cariste', 'Ouvrier qualifié', E], ['Technicien de maintenance', 'Technicien', M], ['Responsable d’atelier', 'Agent de maîtrise', M], ['Ingénieur', 'Cadre', X]], note: 'Pour chaque intérimaire, notez le nom et l’adresse de l’agence, pas seulement son enseigne.' },
    bureau: { l: 'Bureau, conseil, informatique, immobilier', ape: ['58', '59', '60', '61', '62', '63', '64', '65', '66', '68', '69', '70', '71', '72', '73', '74', '77', '78', '80', '82'], f: ['cdi', 'cdd', 'stage', 'apprenti'], e: [['Assistant administratif', 'Employé', E], ['Assistante administrative', 'Employée', E], ['Comptable', 'Technicien', M], ['Développeur', 'Cadre', X], ['Développeuse', 'Cadre', X], ['Commercial', 'Employé', E], ['Chargée de clientèle', 'Employée', E], ['Négociateur immobilier', 'Employé', E], ['Chef de projet', 'Cadre', X], ['Graphiste', 'Employé', E]], note: 'Les stagiaires figurent dans une partie à part, avec le nom de leur tuteur.' },
    asso: { l: 'Association, enseignement, sport, culture', ape: ['85', '90', '91', '93', '94'], f: ['cdi', 'cdd', 'civique', 'stage'], e: [['Animateur', 'Employé', E], ['Animatrice', 'Employée', E], ['Éducateur sportif', 'Technicien', M], ['Coordinatrice', 'Agent de maîtrise', M], ['Chargé de communication', 'Employé', E], ['Agent d’accueil', 'Employé', E], ['Formateur', 'Technicien', M], ['Directrice', 'Cadre', X]], note: 'Une association qui utilise le chèque-emploi associatif est dispensée de registre (article L. 1272-4).' },
    agri: { l: 'Agriculture, vignes, espaces verts', ape: ['01', '02', '03', '81.30'], f: ['cdd', 'cdi', 'groupement', 'apprenti'], e: [['Ouvrier agricole', 'Ouvrier', E], ['Vendangeur', 'Ouvrier', E], ['Vendangeuse', 'Ouvrière', E], ['Tractoriste', 'Ouvrier qualifié', E], ['Jardinier', 'Ouvrier qualifié', E], ['Maraîchère', 'Ouvrière qualifiée', E], ['Chef de culture', 'Agent de maîtrise', M]], note: 'Chaque saisonnier s’inscrit, même pour quelques jours, avec la mention « contrat à durée déterminée ».' },
    beaute: { l: 'Coiffure, esthétique, bien-être', ape: ['96'], f: ['cdi', 'cdd', 'apprenti', 'stage'], e: [['Coiffeur', 'Employé qualifié', E], ['Coiffeuse', 'Employée qualifiée', E], ['Esthéticienne', 'Employée qualifiée', E], ['Assistant coiffeur', 'Employé', E], ['Responsable de salon', 'Agent de maîtrise', M]], note: 'Les élèves en période de formation en entreprise vont dans la partie réservée aux stagiaires.' },
    sante: { l: 'Santé, aide à domicile, crèche', ape: ['75', '86', '87', '88'], f: ['cdi', 'cdd', 'interim', 'stage'], e: [['Aide-soignante', 'Employée qualifiée', E], ['Aide à domicile', 'Employée', E], ['Auxiliaire de vie', 'Employée qualifiée', E], ['Infirmière', 'Technicienne', M], ['Infirmier', 'Technicien', M], ['Secrétaire médicale', 'Employée', E], ['Assistant dentaire', 'Employé qualifié', E], ['Auxiliaire de puériculture', 'Employée qualifiée', E]], note: 'Si vous travaillez de nuit, indiquez-le dans le suivi : la visite médicale a lieu avant la prise de poste.' },
    transport: { l: 'Transport, livraison, nettoyage, sécurité', ape: ['49', '50', '51', '52', '53', '80', '81'], f: ['cdi', 'cdd', 'interim'], e: [['Chauffeur livreur', 'Ouvrier', E], ['Conducteur routier', 'Ouvrier qualifié', E], ['Agent d’entretien', 'Employé', E], ['Agente d’entretien', 'Employée', E], ['Agent de sécurité', 'Employé', E], ['Chef d’équipe', 'Agent de maîtrise', M], ['Exploitant', 'Agent de maîtrise', M]], note: 'Un salarié transféré d’un autre prestataire entre dans votre registre avec sa date d’arrivée chez vous.' },
    autre: { l: 'Autre activité', ape: [], f: ['cdi', 'cdd', 'interim', 'apprenti'], e: [['Employé polyvalent', 'Employé', E], ['Assistant', 'Employé', E], ['Assistante', 'Employée', E], ['Technicien', 'Technicien', M], ['Responsable', 'Agent de maîtrise', M], ['Directeur', 'Cadre', X]], note: '' }
  };
  R.metierApe = ape => { const a = String(ape || '').replace(/\s/g, ''); if (!a) return ''; if (a.startsWith('81.30') || a.startsWith('8130')) return 'agri'; const d = a.slice(0, 2); return Object.keys(R.METIERS).find(k => R.METIERS[k].ape.includes(d)) || 'autre'; };
  R.QUALIFS = ['Ouvrier', 'Ouvrier qualifié', 'Ouvrier hautement qualifié', 'Employé', 'Employée', 'Employé qualifié', 'Employée qualifiée', 'Technicien', 'Technicienne', 'Agent de maîtrise', 'Cadre', 'Apprenti', 'Apprentie'];
  R.TITRES = ['Carte de séjour temporaire « salarié »', 'Carte de séjour temporaire « travailleur temporaire »', 'Carte de séjour pluriannuelle', 'Carte de séjour « vie privée et familiale »', 'Carte de séjour « étudiant »', 'Carte de résident', 'Certificat de résidence algérien', 'Visa de long séjour valant titre de séjour', 'Autorisation provisoire de séjour', 'Autorisation de travail', 'Récépissé de demande de renouvellement', 'Attestation de prolongation d’instruction'];

  /* ---------- CSV et collage depuis un tableur ---------- */
  R.COLS = [['num', 'N°'], ['nom', 'Nom'], ['prenoms', 'Prénoms'], ['sexe', 'Sexe'], ['naissance', 'Date de naissance'], ['nationalite', 'Nationalité'], ['emploi', 'Emploi'], ['qualif', 'Qualification'], ['nature', 'Contrat'], ['partiel', 'Temps partiel'], ['entree', 'Date d’entrée'], ['sortie', 'Date de sortie'], ['etNom', 'Agence ou groupement'], ['etAdresse', 'Adresse agence ou groupement'], ['titreType', 'Type du titre de travail'], ['titreNum', 'Numéro du titre'], ['autoDate', 'Date d’autorisation'], ['tuteur', 'Tuteur'], ['lieu', 'Lieu de présence'], ['obs', 'Observations'], ['finPrevue', 'Fin de contrat prévue'], ['essaiFin', 'Fin de période d’essai'], ['titreFin', 'Fin de validité du titre'], ['visite', 'Dernière visite médicale']];
  const SYN = { nom: ['nom', 'nom de famille', 'nom de naissance', 'nom usuel', 'nom salarie', 'noms', 'last name'], prenoms: ['prenom', 'prenoms', 'first name', 'prenom salarie'], nomprenom: ['nom prenom', 'nom et prenom', 'nom et prenoms', 'nom prenoms', 'nom prenom s', 'salarie', 'collaborateur', 'nom complet', 'identite'], sexe: ['sexe', 'genre', 'civilite', 'h f', 'f h', 'm f'], naissance: ['date de naissance', 'naissance', 'ne le', 'nee le', 'ne e le', 'date naissance', 'ddn'], nationalite: ['nationalite', 'nat', 'pays'], emploi: ['emploi', 'poste', 'fonction', 'metier', 'intitule du poste', 'emploi occupe', 'poste occupe'], qualif: ['qualification', 'qualif', 'classification', 'coefficient', 'niveau', 'statut', 'categorie', 'csp'], nature: ['contrat', 'type de contrat', 'nature du contrat', 'type contrat', 'nature', 'type'], partiel: ['temps partiel', 'temps de travail', 'partiel', 'tp', 'duree du travail'], entree: ['date d entree', 'entree', 'date entree', 'date d embauche', 'date embauche', 'embauche', 'debut', 'date de debut', 'date debut', 'arrivee', 'date d arrivee', 'debut de contrat', 'date debut contrat', 'debut du stage'], sortie: ['date de sortie', 'sortie', 'date sortie', 'depart', 'date de depart', 'fin', 'date de fin', 'fin du stage', 'date fin'], finPrevue: ['fin de contrat prevue', 'fin prevue', 'fin de cdd', 'terme', 'date de fin de contrat', 'fin de contrat', 'date fin contrat', 'fin cdd', 'date de fin prevue'], etNom: ['agence ou groupement', 'agence', 'agence d interim', 'entreprise de travail temporaire', 'ett', 'groupement'], etAdresse: ['adresse agence ou groupement', 'adresse agence', 'adresse ett', 'adresse de l agence'], titreType: ['type du titre de travail', 'type de titre', 'titre de sejour', 'type titre', 'titre'], titreNum: ['numero du titre', 'numero titre', 'n titre', 'n du titre', 'numero de titre', 'n titre de sejour', 'numero titre de sejour'], titreFin: ['fin de validite du titre', 'validite titre', 'expiration titre', 'fin validite', 'date d expiration'], autoDate: ['date d autorisation', 'autorisation'], tuteur: ['tuteur', 'nom du tuteur', 'maitre de stage'], lieu: ['lieu de presence', 'lieu', 'lieu du stage'], obs: ['observations', 'observation', 'remarque', 'remarques', 'commentaire', 'commentaires', 'notes'], essaiFin: ['fin de periode d essai', 'fin periode d essai', 'periode d essai', 'fin essai'], visite: ['derniere visite medicale', 'visite medicale', 'derniere visite', 'date visite'], num: ['n', 'no', 'numero', 'n d ordre', 'ordre', 'num', 'matricule'] };
  R.devinerColonne = h => { const n = norme(h); if (!n) return ''; for (const k in SYN) if (SYN[k].includes(n)) return k; for (const k of ['nomprenom', 'naissance', 'titreFin', 'essaiFin', 'finPrevue', 'visite', 'entree', 'sortie', 'nationalite', 'prenoms', 'qualif', 'emploi', 'tuteur']) if (SYN[k].some(x => x.length > 5 && n.includes(x))) return k; return ''; };
  R.lireTableau = txt => {
    txt = String(txt || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); const l1 = txt.split('\n').find(x => x.trim()) || '', c = [['\t', (l1.match(/\t/g) || []).length], [';', (l1.match(/;/g) || []).length], [',', (l1.match(/,/g) || []).length], ['|', (l1.match(/\|/g) || []).length]].sort((a, b) => b[1] - a[1])[0], sep = c[1] ? c[0] : ';';
    const rows = []; let row = [], cur = '', q = false; for (let i = 0; i < txt.length; i++) { const x = txt[i]; if (q) { if (x === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += x; } else if (x === '"' && !cur) q = true; else if (x === sep) { row.push(cur); cur = ''; } else if (x === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else cur += x; } if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.map(r => r.map(x => x.trim())).filter(r => r.some(Boolean));
  };
  R.lireDate = s => { s = String(s || '').trim(); if (!s) return ''; if (R.estDate(s.slice(0, 10)) && /^\d{4}-/.test(s)) return s.slice(0, 10); let m = s.match(/^(\d{1,2})[\/.\- ](\d{1,2})[\/.\- ](\d{2}|\d{4})\b/); if (m) { let a = +m[3]; if (m[3].length === 2) a += a > (new Date().getFullYear() % 100) + 10 ? 1900 : 2000; const d = `${a}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return R.estDate(d) ? d : null; } m = norme(s).match(/^(\d{1,2})(?:er)? ([a-z]+) (\d{4})$/); if (m) { const i = MOIS.findIndex(x => norme(x) === m[2] || (m[2].length >= 3 && norme(x).startsWith(m[2]))); if (i >= 0) { const d = `${m[3]}-${String(i + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`; return R.estDate(d) ? d : null; } } if (/^\d{5}$/.test(s) && +s > 7000 && +s < 80000) return R.jours('1899-12-30', +s); return null; };
  const lireNature = s => { const n = norme(s); if (!n) return ''; if (/interim|temporaire|mission/.test(n)) return 'interim'; if (/groupement/.test(n)) return 'groupement'; if (/apprenti|alternan/.test(n)) return 'apprenti'; if (/professionnalisation|contrat pro/.test(n)) return 'pro'; if (/stage|stagiaire|pfmp/.test(n)) return 'stage'; if (/civique|volontaire/.test(n)) return 'civique'; if (/\bcdd\b|determinee|saison|extra/.test(n) && !/indeterminee/.test(n)) return 'cdd'; if (/\bcdi\b|indeterminee/.test(n)) return 'cdi'; return null; };
  const lireSexe = s => { const n = norme(s); return /^(f|femme|feminin|mme|madame|mlle|w)$/.test(n) ? 'F' : /^(h|m|homme|masculin|mr|monsieur)$/.test(n) ? 'M' : n ? null : ''; };
  const lireOui = s => { const n = norme(s); return /^(oui|o|x|1|vrai|true|partiel|temps partiel|tp)$/.test(n) || /partiel/.test(n); };
  /* rows : tableau brut, cols : clé choisie pour chaque colonne -> {data, suivi, avert[]} */
  R.interpreter = (rows, cols) => rows.map((r, i) => {
    const o = { data: {}, suivi: {}, avert: [], brut: r }; const v = {}; cols.forEach((k, c) => { if (k && r[c]) v[k] = v[k] ? v[k] + ' ' + r[c] : r[c]; });
    if (v.nomprenom && !v.nom) { const w = v.nomprenom.replace(/^(m\.?|mr|mme|mlle|monsieur|madame)\s+/i, '').split(/\s+/), up = w.filter(x => x.length > 1 && x === x.toLocaleUpperCase('fr-FR') && /[A-ZÀ-Ý]/.test(x)); if (up.length && up.length < w.length) { v.nom = up.join(' '); v.prenoms = v.prenoms || w.filter(x => !up.includes(x)).join(' '); } else { v.nom = w[0]; v.prenoms = v.prenoms || w.slice(1).join(' '); if (w.length !== 2) o.avert.push('Vérifiez la séparation entre nom et prénoms.'); } }
    for (const k of ['nom', 'prenoms', 'emploi', 'qualif', 'etNom', 'etAdresse', 'titreType', 'titreNum', 'tuteur', 'lieu', 'obs']) if (v[k]) o.data[k] = v[k];
    const n = lireNature(v.nature); if (n === null) o.avert.push(`Contrat « ${v.nature} » non reconnu : classé en CDI.`); o.data.nature = n || 'cdi'; if (v.nature && /saison/.test(norme(v.nature))) o.data.saison = true; if (v.nature && /partiel/.test(norme(v.nature))) o.data.partiel = true;
    const x = lireSexe(v.sexe); if (x === null) o.avert.push(`Sexe « ${v.sexe} » non reconnu.`); else if (x) o.data.sexe = x; if (v.partiel && lireOui(v.partiel)) o.data.partiel = true;
    if (v.nationalite) { o.data.nationalite = R.nationalite(v.nationalite); if (o.data.titreNum || R.besoinTitre(o.data.nationalite)) o.data.titreOn = true; }
    for (const k of ['naissance', 'entree', 'sortie', 'autoDate']) if (v[k]) { const d = R.lireDate(v[k]); if (d === null) o.avert.push(`${R.CHAMPS[k].l} illisible : « ${v[k]} ».`); else o.data[k] = d; }
    for (const k of ['finPrevue', 'essaiFin', 'titreFin', 'visite']) if (v[k]) { const d = R.lireDate(v[k]); if (d) o.suivi[k] = d; }
    if (o.data.autoDate) o.data.autoType = 'licenciement'; if (!v.entree && !['civique'].includes(o.data.nature)) o.avert.push('Date d’entrée absente.'); if (o.data.entree && o.data.sortie && o.data.sortie < o.data.entree) o.avert.push('La sortie est avant l’entrée.'); if (!o.data.nom) o.avert.push('Nom absent : ligne ignorée.'); o.ligne = i + 1; return o;
  });
  const cell = v => { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = '\u2019' + v; return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  R.csv = (reg, suivi) => { const cols = R.COLS.filter(c => suivi || !['finPrevue', 'essaiFin', 'titreFin', 'visite'].includes(c[0])), out = [cols.map(c => cell(c[1])).concat('État de la ligne').join(';')]; ['S', 'T', 'V'].forEach(p => R.lignes(reg, p).forEach(l => out.push(cols.map(([k]) => cell(k === 'num' ? R.numero(l) : ['finPrevue', 'essaiFin', 'titreFin', 'visite'].includes(k) ? R.fr((l.s || {})[k]) : R.CHAMPS[k].t === 'bool' ? (l[k] ? 'oui' : '') : R.valeur(k, l[k]))).concat(cell(l.annule ? 'annulée le ' + R.fr(l.annule.date) + ' : ' + l.annule.motif : l.retire ? 'mentions retirées le ' + R.fr(l.retire) : '')).join(';')))); return '\ufeff' + out.join('\r\n') + '\r\n'; };
  R.MODELE_CSV = '\ufeffNom;Prénoms;Sexe;Date de naissance;Nationalité;Emploi;Qualification;Contrat;Temps partiel;Date d’entrée;Date de sortie;Fin de contrat prévue\r\nDUPONT;Camille;F;14/03/1991;Française;Vendeuse;Employée;CDI;oui;02/05/2022;;\r\nMARTIN;Hugo;H;30/09/2003;Française;Vendeur;Employé;CDD;;01/12/2026;;31/01/2027\r\n';

  /* ---------- agenda (.ics) ---------- */
  R.ics = (reg, liste, discret) => { const e = s => String(s).replace(/\\/g, '\\\\').replace(/[,;]/g, '\\$&').replace(/\n/g, '\\n'), pli = s => { const o = []; let c = ''; for (const ch of s) { if (new TextEncoder().encode(c + ch).length > 73) { o.push(c); c = ' ' + ch; } else c += ch; } o.push(c); return o.join('\r\n'); }, st = new Date().toISOString().replace(/[-:]|\.\d+/g, ''); return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Registre du Personnel Express//FR', 'CALSCALE:GREGORIAN', ...liste.flatMap(a => { const qui = discret ? 'ligne ' + a.num : a.nom; return ['BEGIN:VEVENT', `UID:${a.lid}-${a.type}-${a.date}@registre-personnel-express`, 'DTSTAMP:' + st, 'DTSTART;VALUE=DATE:' + a.date.replace(/-/g, ''), 'DTEND;VALUE=DATE:' + R.jours(a.date, 1).replace(/-/g, ''), 'SUMMARY:' + e(`${a.titre} : ${qui}`), 'DESCRIPTION:' + e(a.txt), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(a.titre), 'TRIGGER:-P' + (a.type === 'titre' ? 120 : a.type === 'garde' ? 0 : 15) + 'D', 'END:VALARM', 'END:VEVENT']; }), 'END:VCALENDAR'].map(pli).join('\r\n') + '\r\n'; };

  /* ---------- relecture d'une sauvegarde (contenu non fiable) ---------- */
  R.verifierEtat = d => {
    if (!d || typeof d !== 'object' || !Array.isArray(d.regs)) throw new Error('Ce fichier ne contient pas de registre.'); const txt = (v, n = 200) => String(v == null ? '' : typeof v === 'object' ? '' : v).slice(0, n);
    const regs = d.regs.slice(0, 40).map(r => { if (!r || !Array.isArray(r.lignes) || !Array.isArray(r.journal)) throw new Error('Un registre du fichier est abîmé.'); const o = R.nouveau(); o.id = txt(r.id, 40) || o.id; o.cree = txt(r.cree, 40); o.service = txt(r.service, 40); for (const k in o.ent) o.ent[k] = txt((r.ent || {})[k]); o.resp = txt(r.resp); o.cse = txt(r.cse, 20); o.metier = R.METIERS[r.metier] ? r.metier : 'autre'; o.support = txt(r.support, 20); if (r.avisCse) o.avisCse = R.estDate(r.avisCse) ? r.avisCse : '';
      o.lignes = r.lignes.slice(0, 5000).map((l, i) => { const n = R.NATURES[l.nature] ? l.nature : 'cdi', x = Object.assign({ id: txt(l.id, 40) || uid(), partie: R.PARTIES[l.partie] ? l.partie : R.NATURES[n].p, num: +l.num || i + 1, ins: R.estDate(l.ins) ? l.ins : R.auj(), ordre: +l.ordre || i + 1 }, propre(l), { nature: n }); x.evts = (Array.isArray(l.evts) ? l.evts : []).slice(0, 200).map(e => ({ date: R.estDate(e.date) ? e.date : R.auj(), type: txt(e.type, 20), texte: txt(e.texte, 700) })); if (l.annule) x.annule = { date: R.estDate(l.annule.date) ? l.annule.date : R.auj(), motif: txt(l.annule.motif, 300) }; if (l.retire) x.retire = R.estDate(l.retire) ? l.retire : R.auj(); if (l.reprise) x.reprise = true; x.s = suiviPropre(l.s); return x; });
      o.journal = r.journal.slice(0, 20000).map(e => ({ n: +e.n, ts: txt(e.ts, 40), act: txt(e.act, 20), lid: txt(e.lid, 40), num: txt(e.num, 12), detail: e.detail && typeof e.detail === 'object' ? JSON.parse(JSON.stringify(e.detail)) : undefined, d: txt(e.d, 64), e: txt(e.e, 64), h: txt(e.h, 64) })); return o; });
    return { v: 1, regs, cur: regs.some(r => r.id === d.cur) ? d.cur : regs[0] ? regs[0].id : '', fen: [15, 30, 60, 90].includes(+d.fen) ? +d.fen : 30, sauve: txt(d.sauve, 40), exemple: !!d.exemple };
  };

  /* ---------- sauvegarde chiffrée : AES-GCM 256, clé dérivée par PBKDF2-SHA-256 ---------- */
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return btoa(s); }, u8 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const cle = async (mdp, sel, it) => { const c = root.crypto.subtle, k = await c.importKey('raw', new TextEncoder().encode(mdp.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']); return c.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: it }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); };
  R.chiffrer = async (obj, mdp) => { const sel = root.crypto.getRandomValues(new Uint8Array(16)), iv = root.crypto.getRandomValues(new Uint8Array(12)), it = 600000, k = await cle(mdp, sel, it), c = await root.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(obj))); return JSON.stringify({ format: 'registre-personnel-express-chiffre', v: 1, algo: 'AES-256-GCM, PBKDF2-SHA-256', iterations: it, sel: b64(sel), iv: b64(iv), donnees: b64(new Uint8Array(c)) }); };
  R.estChiffre = t => { try { return JSON.parse(t).format === 'registre-personnel-express-chiffre'; } catch (e) { return false; } };
  R.dechiffrer = async (t, mdp) => { const j = JSON.parse(t), it = Math.min(2e6, +j.iterations || 0); if (it < 1e5) throw new Error('Fichier chiffré illisible.'); const k = await cle(mdp, u8(j.sel), it); let c; try { c = await root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: u8(j.iv) }, k, u8(j.donnees)); } catch (e) { throw new Error('Mot de passe incorrect, ou fichier abîmé.'); } return JSON.parse(new TextDecoder().decode(c)); };

  root.R = R; if (typeof module !== 'undefined') module.exports = R;
})(typeof window !== 'undefined' ? window : globalThis);
