/* site.js — animations et petits comportements des pages (l'accueil surtout) */
(function () {
  'use strict';
  const K = window.K, $ = K.$, $$ = K.$$, calm = K.calm;

  /* le livre de l'accueil : un vrai document du service, dont les lignes s'écrivent */
  const scene = $('#scene');
  if (scene && window.RDoc) {
    const petit = innerWidth < 560, a = +R.auj().slice(0, 4), reg = R.nouveau({ nom: petit ? '' : 'Domaine des Tilleuls (fictif)' });
    [['cdi', 'Traoré', 'Awa', 'Cheffe de cuisine', `${a - 4}-03-01`], ['cdi', 'Lemoine', 'Paul', 'Serveur', `${a - 2}-04-11`, { partiel: true }], ['apprenti', 'Garnier', 'Lola', 'Menuisière', `${a - 1}-09-01`], ['interim', 'Haddad', 'Karim', 'Maçon', `${a}-06-15`], ['cdd', 'Silva', 'Mia', 'Vendangeuse', `${a}-09-07`], ['stage', 'Roussel', 'Tom', '', `${a}-11-16`, { lieu: 'Bureau d’accueil' }]].forEach(([nature, nom, prenoms, emploi, entree, x]) => R.ajouter(reg, Object.assign({ nature, nom, prenoms, emploi, entree }, x)));
    const d = RDoc.hero(reg, petit), svg = d.svg(0), g = $('.page.g', scene), dr = $('.page.d', scene), leg = $('#legende'); g.innerHTML = svg; dr.innerHTML = svg;
    const caches = d.lignesY.map(([y0, y1]) => [g, dr].map(p => { const c = K.h('div.cache', { style: `top:${y0 * 100}%;height:${(y1 - y0) * 100}%` }); if (!calm) p.append(c); return c; })), surl = d.lignesY.map(([y0, y1]) => [g, dr].map(p => { const c = K.h('div.surligne', { style: `top:${y0 * 100}%;height:${(y1 - y0) * 100}%` }); p.append(c); return c; }));
    const T = new Doc({ footer: () => {}, theme: { ink: '#5a0f24' } }); T.pages.length = 0; T.addPage({ size: [150, 66], landscape: false, bare: true }); RDoc.tampon(T, 75, 33, 'À JOUR LE', RDoc.dateTampon(R.auj()), { a: 0 }); const marque = K.h('div.marque-tampon', { html: T.svg(0).replace('<rect width="100%" height="100%" fill="#fff"/>', '') }); dr.append(marque);
    const gens = $$('.equipe button', scene); let choisi = -1; const choisir = i => { surl.forEach((p, k) => p.forEach(e => e.classList.toggle('on', k === i && choisi !== i))); choisi = choisi === i ? -1 : i; gens.forEach((b, k) => b.setAttribute('aria-pressed', k === choisi)); leg.textContent = choisi < 0 ? 'Touchez une personne pour voir ce qu’il faut écrire.' : gens[i].dataset.texte; };
    gens.forEach((b, i) => b.addEventListener('click', () => choisir(i)));
    if (!calm) {
      scene.classList.add('anim'); const ease = 'cubic-bezier(.4,0,.2,1)', dodo = t => new Promise(r => setTimeout(r, t)); marque.style.opacity = 0;
      (async () => { await dodo(2100); for (let i = 0; i < caches.length; i++) { $('svg', gens[i]).animate([{ transform: 'none' }, { transform: 'translateY(-13%)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.3,.7,.4,1)' }); caches[i][0].animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 330, easing: 'linear', fill: 'forwards' }); caches[i][1].animate([{ transform: 'none' }, { transform: 'scaleX(0)' }], { duration: 330, delay: 330, easing: ease, fill: 'forwards' }); await dodo(520); }
        const t = $('.tampon-vol', scene); t.animate([{ opacity: 0, transform: 'translate(20%,-120%) rotate(14deg)' }, { opacity: 1, transform: 'translate(0,-46%) rotate(-7deg)', offset: .45 }, { opacity: 1, transform: 'translate(0,0) rotate(-7deg)', offset: .6 }, { opacity: 1, transform: 'translate(0,0) rotate(-7deg)', offset: .72 }, { opacity: 0, transform: 'translate(30%,-130%) rotate(16deg)' }], { duration: 1500, easing: 'ease-in-out' }); await dodo(920); marque.style.opacity = ''; $('.livre-in', scene).animate([{ translate: '0 0' }, { translate: '0 4px' }, { translate: '0 0' }], { duration: 180 }); })();
      if ('IntersectionObserver' in window) new IntersectionObserver(e => scene.style.setProperty('animation-play-state', e[0].isIntersecting ? 'running' : 'paused')).observe(scene);
    }
  }

  /* onglets : sans JavaScript, toutes les fiches restent visibles */
  $$('[data-onglets]').forEach(z => {
    const t = $$('[role=tab]', z), f = t.map(b => document.getElementById(b.getAttribute('aria-controls')));
    const aller = (i, focus) => { t.forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; f[k].hidden = k !== i; f[k].classList.remove('entre'); }); void f[i].offsetWidth; f[i].classList.add('entre'); if (focus) t[i].focus(); const l = t[i].closest('.onglets'); if (l.scrollWidth > l.clientWidth) l.scrollTo({ left: t[i].offsetLeft - 20, behavior: calm ? 'auto' : 'smooth' }); };
    t.forEach((b, i) => { b.addEventListener('click', () => aller(i)); b.addEventListener('keydown', e => { const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (k) { e.preventDefault(); aller((i + k + t.length) % t.length, true); } if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); aller(e.key === 'Home' ? 0 : t.length - 1, true); } }); }); aller(0);
  });

  /* la vie d'une ligne, liée au défilement */
  $$('[data-vie]').forEach(z => {
    const li = $$('.etapes li', z), el = $$('[data-e]', z), j = $('.jauge', z), prem = $('.premier', z); let tic = 0, avant = -2;
    const poser = n => { if (n === avant) return; avant = n; li.forEach((x, i) => x.classList.toggle('ici', i === n)); el.forEach(x => x.classList.toggle('vu', +x.dataset.e <= n)); $$('.faute,[data-e="2"]', z).forEach(x => x.hidden = n < 2); prem.hidden = n >= 2; };
    if (calm) { poser(4); li.forEach(x => x.classList.add('ici')); return; }
    const calc = () => { tic = 0; const q = z.getBoundingClientRect(), v = innerHeight * (innerWidth < 821 ? .72 : .55); j.style.setProperty('--p', Math.max(0, Math.min(1, (v - q.top) / (q.height * .92))).toFixed(3)); let n = -1; li.forEach((x, i) => { if (x.getBoundingClientRect().top + 40 < v) n = i; }); poser(Math.max(0, n)); };
    addEventListener('scroll', () => { if (!tic) tic = requestAnimationFrame(calc); }, { passive: true }); addEventListener('resize', calc); calc();
  });

  /* contournement du kit : un double clic ouvrait une fenêtre puis la refermait aussitôt (second clic sur le fond) */
  document.addEventListener('click', e => { if (e.detail > 1 && e.target.tagName === 'DIALOG') e.stopPropagation(); }, true);

  /* contournement du kit : un élément entièrement masqué par clip-path n'est jamais « vu » par IntersectionObserver ; on observe son parent */
  $$('[data-reveal=clip]').forEach(e => { if (calm || !('IntersectionObserver' in window)) { e.classList.add('in'); return; } const io = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting && e.getBoundingClientRect().top < innerHeight * .85) { e.classList.add('in'); io.disconnect(); } }), { threshold: [0, .1, .2, .3, .4, .5, .6, .7, .8] }); io.observe(e.parentElement); });

  /* accordéons animés */
  if (!calm) $$('details').forEach(d => { const s = $('summary', d), c = s.nextElementSibling; s.addEventListener('click', e => { if (d._a) { e.preventDefault(); return; } if (d.open) { e.preventDefault(); d._a = c.animate([{ opacity: 1, clipPath: 'inset(0 0 0 0)' }, { opacity: 0, clipPath: 'inset(0 0 100% 0)' }], { duration: 170, easing: 'ease-in' }); d._a.onfinish = () => { d.open = false; d._a = 0; }; } else requestAnimationFrame(() => c.animate([{ opacity: 0, clipPath: 'inset(0 0 100% 0)', transform: 'translateY(-8px)' }, { opacity: 1, clipPath: 'inset(0 0 0 0)', transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' })); }); });

  /* typographie française dans les textes ajoutés par les scripts : pas de « ? » seul en début de ligne */
  const nb = t => t.replace(/ ([:;?!»%€])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), traiter = n => { if (n.nodeType === 3) { if (/ [:;?!»%€]|« /.test(n.data)) n.data = nb(n.data); return; } if (n.nodeType !== 1 || /^(svg|SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(n.nodeName)) return; const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT, x => x.parentElement.closest('svg,textarea') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT); let x; while (x = w.nextNode()) if (/ [:;?!»%€]|« /.test(x.data)) x.data = nb(x.data); };
  const main = $('main'); if (main) { traiter(main); new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(traiter))).observe(document.body, { childList: true, subtree: true }); }
})();
