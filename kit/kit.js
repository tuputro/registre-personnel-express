/* kit.js — briques communes : état sauvegardé, questionnaire, aperçu en direct, paiement, animations. Sans dépendance. */
(function () {
  'use strict';
  const C = window.CONFIG || {}, K = window.K = {}, root = document.documentElement;
  root.classList.add('js');
  const calm = K.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = K.$ = (s, r = document) => r.querySelector(s), $$ = K.$$ = (s, r = document) => [...r.querySelectorAll(s)];
  /* h('div.classe#id', {attrs, onclick}, enfants…) — les textes sont toujours échappés */
  const h = K.h = (tag, at, ...kids) => {
    const [, t, rest] = tag.match(/^([a-z0-9-]*)(.*)$/i), e = document.createElement(t || 'div');
    (rest.match(/[.#][\w-]+/g) || []).forEach(x => x[0] === '.' ? e.classList.add(x.slice(1)) : e.id = x.slice(1));
    if (at && (at.nodeType || typeof at !== 'object' || Array.isArray(at))) { kids.unshift(at); at = null; }
    for (const k in at || {}) { const v = at[k]; if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (k in e && !/^(list|form|type|role|width|height|style)$/.test(k) && typeof v !== 'string') e[k] = v; else e.setAttribute(k === 'className' ? 'class' : k, v === true ? '' : v); }
    kids.flat(9).forEach(c => c != null && c !== false && e.append(c.nodeType ? c : String(c))); return e;
  };
  const get = K.get = (o, p) => p.split('.').reduce((a, k) => a == null ? a : a[k], o);
  const set = K.set = (o, p, v) => { const ks = p.split('.'), l = ks.pop(); let a = o; for (const k of ks) a = a[k] == null || typeof a[k] !== 'object' ? (a[k] = {}) : a[k]; a[l] = v; };
  K.money = n => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n);
  K.date = d => { if (!d) return ''; const x = d instanceof Date ? d : new Date(/^\d{4}-\d\d-\d\d$/.test(d) ? d + 'T12:00' : d); return isNaN(x) ? '' : x.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };
  K.today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  K.siret = s => { s = String(s || '').replace(/\s/g, ''); if (!/^\d{14}$/.test(s)) return false; if (s.startsWith('356000000')) return [...s].reduce((a, c) => a + +c, 0) % 5 === 0; return [...s].reduce((a, c, i) => { let n = +c * (i % 2 ? 1 : 2); return a + (n > 9 ? n - 9 : n); }, 0) % 10 === 0; };
  const deb = K.debounce = (f, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) {} } };
  K.ls = ls;

  /* ---------- état ---------- */
  K.store = (key, initial = {}) => {
    const subs = new Set(), base = JSON.stringify(initial); let s = Object.assign(JSON.parse(base), ls.get(key) || {});
    const save = deb(() => ls.set(key, s), 200), fire = p => { save(); subs.forEach(f => f(s, p)); };
    return { key, get s() { return s; }, get: p => get(s, p), set(p, v) { set(s, p, v); fire(p); }, on(f) { subs.add(f); return () => subs.delete(f); }, touch: () => fire(), replace(n) { s = Object.assign(JSON.parse(base), n); fire(); }, reset() { ls.del(key); s = JSON.parse(base); fire(); }, saved: () => !!ls.get(key),
      exportFile(name) { return K.download(new Blob([JSON.stringify({ kit: key, date: new Date().toISOString(), data: s })], { type: 'application/json' }), name); },
      async importFile(file) { const j = JSON.parse(await file.text()); if (j.kit !== key) throw new Error('Ce fichier ne vient pas de ce service.'); this.replace(j.data); } };
  };
  K.download = async (blob, name) => {
    if (window.claude && window.claude.use) { try { const d = await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: blob }); return true; } } catch (e) { return false; } }
    const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); return true;
  };
  /* recherche d'entreprise (API publique de l'État, sans clé) ; échoue en silence hors ligne */
  K.companies = async q => { const r = await fetch('https://recherche-entreprises.api.gouv.fr/search?per_page=5&etat_administratif=A&q=' + encodeURIComponent(q)); if (!r.ok) throw new Error('indisponible'); return ((await r.json()).results || []).map(e => { const g = e.siege || {}, d = (e.dirigeants || []).find(x => x.nom) || {}; return { nom: e.nom_complet || e.nom_raison_sociale || '', siren: e.siren, siret: g.siret || '', adresse: (g.adresse || '').replace(/\s+\d{5}\s.*$/, ''), cp: g.code_postal || '', ville: g.libelle_commune || '', ape: e.activite_principale || '', idcc: (g.liste_idcc || (e.complements || {}).liste_idcc || [])[0] || '', dirigeant: [d.prenoms ? d.prenoms.split(/[ ,]/)[0] : '', d.nom || ''].join(' ').trim() }; }); };

  /* ---------- messages et fenêtres ---------- */
  K.toast = (msg, kind = 'ok') => { let b = $('.k-toasts'); if (!b) document.body.append(b = h('div.k-toasts', { role: 'status', 'aria-live': 'polite' })); const t = h('div.k-toast', { 'data-kind': kind }, msg); b.append(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, 3800); };
  K.dialog = (title, body, actions = []) => { const d = h('dialog.k-dialog', { 'aria-label': title }, h('div.k-dialog-in', h('button.k-x', { type: 'button', 'aria-label': 'Fermer', onclick: () => d.close() }, '×'), h('h2', title), h('div.k-dialog-body', body), actions.length ? h('div.k-actions', actions.map(a => h('button', { type: 'button', class: 'k-btn' + (a.ghost ? ' ghost' : ''), onclick: async () => { if ((await (a.do && a.do(d))) !== false) d.close(); } }, a.label))) : null)); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => d.remove()); document.body.append(d); d.showModal(); motionButtons(d); return d; };
  K.confirm = (t, b, yes = 'Confirmer') => new Promise(r => { let ok = false; K.dialog(t, b, [{ label: 'Annuler', ghost: true }, { label: yes, do: () => { ok = true; } }]).addEventListener('close', () => r(ok)); });

  /* ---------- questionnaire ----------
     K.wizard({el, store, steps:[{id,title,intro,when(s),fields:[…]}], onFinish(s), finishLabel, onStep(i,step)})
     champ : {k:'chemin', t, label, help, ph, req, when(s), opts:[{v,label,desc,icon(svg)}]|(s)=>[…], validate(v,s)=>message|'' , def}
     t : text area number date time email tel siret select cards multi yesno chips rows company info custom
     rows : {cols:[champs simples], add:'Ajouter…', max, title(row,i)} ; custom : {render(el, store)} ; info : {body(s)} */
  K.wizard = cfg => {
    const { el, store } = cfg; let i = 0, dir = 1; const uid = 'w' + Math.random().toString(36).slice(2, 7);
    const steps = () => cfg.steps.filter(s => !s.when || s.when(store.s));
    const bar = h('div.k-bar', { role: 'progressbar', 'aria-label': 'Progression', 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i')), nav = h('ol.k-steps'), pane = h('div.k-pane', { tabindex: '-1' }), count = h('p.k-count'), saved = h('span.k-saved', 'Enregistré sur cet appareil'),
      back = h('button.k-btn.ghost', { type: 'button', onclick: () => go(i - 1) }, 'Retour'), next = h('button.k-btn', { type: 'submit' }, 'Continuer');
    const form = h('form.k-wizard', { novalidate: true, onsubmit: e => { e.preventDefault(); const now = Date.now(); if (now - (form._t || 0) < 450 || !check()) return; form._t = now; const n = steps(); if (i < n.length - 1) go(i + 1); else cfg.onFinish && cfg.onFinish(store.s); } }, h('div.k-top', count, saved, bar, nav), pane, h('div.k-foot', back, next));
    el.replaceChildren(form);
    const flash = deb(() => { saved.classList.add('on'); setTimeout(() => saved.classList.remove('on'), 1400); }, 500);
    let live = []; // {f, wrap, err, refresh}
    const val = f => f.path ? store.get(f.path) : undefined;
    const put = (f, v) => { store.set(f.path, v); flash(); if (f._w) { f._err(''); } sync(); };
    const sync = () => live.forEach(x => { if (x.f.when) { const on = !!x.f.when(store.s); if (x.wrap.hidden === on) { x.wrap.hidden = !on; if (on && !calm) x.wrap.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' }); } } if (x.refresh) x.refresh(); });
    const ico = o => o.icon ? h('span.k-ico', { html: o.icon, 'aria-hidden': 'true' }) : null;
    function field(f0, path, mini) {
      const f = Object.assign({}, f0, { path }), id = uid + '-' + (path || Math.random().toString(36).slice(2)).replace(/\W/g, '-'); let body, refresh; const err = h('p.k-err', { id: id + '-e', role: 'alert' });
      f._err = m => { err.textContent = m; wrap.classList.toggle('bad', !!m); const c = $('input,select,textarea', wrap); if (c) m ? c.setAttribute('aria-invalid', 'true') : c.removeAttribute('aria-invalid'); };
      if (path && f.def !== undefined && val(f) === undefined) set(store.s, path, typeof f.def === 'function' ? f.def(store.s) : f.def);
      const O = () => (typeof f.opts === 'function' ? f.opts(store.s) : f.opts || []).map(o => typeof o === 'string' ? { v: o, label: o } : o);
      const base = { id, name: id, 'aria-describedby': (f.help ? id + '-h ' : '') + id + '-e', placeholder: f.ph };
      const t = f.t || 'text';
      if (['text', 'number', 'date', 'time', 'email', 'tel', 'siret', 'url'].includes(t)) {
        body = h('input', Object.assign(base, { type: t === 'siret' ? 'text' : t, inputmode: t === 'siret' || t === 'number' ? 'numeric' : null, min: f.min, max: f.max, step: f.step, maxlength: f.maxlength, autocomplete: f.auto || (t === 'email' ? 'email' : t === 'tel' ? 'tel' : 'off'), oninput: e => put(f, t === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value) })); body.value = val(f) == null ? '' : val(f);
        if (f.list) { const dl = h('datalist', { id: id + '-l' }, f.list.map(x => h('option', { value: x }))); body.setAttribute('list', id + '-l'); body = [body, dl]; } if (f.unit) body = h('div.k-unit', body, h('span', f.unit));
      } else if (t === 'area') { body = h('textarea', Object.assign(base, { rows: f.rows || 3, oninput: e => put(f, e.target.value) })); body.value = val(f) || ''; }
      else if (t === 'select') { body = h('select', Object.assign(base, { onchange: e => put(f, e.target.value) })); let sig; refresh = () => { const o = O(), g = JSON.stringify(o); if (g === sig) return; sig = g; body.replaceChildren(h('option', { value: '' }, f.ph || 'Choisir…'), ...o.map(x => h('option', { value: x.v }, x.label))); body.value = val(f) || ''; }; refresh(); }
      else if (t === 'cards' || t === 'yesno' || t === 'multi' || t === 'chips') {
        const many = t === 'multi' || (t === 'chips' && !f.one); body = h('div', { class: 'k-opts ' + (t === 'yesno' ? 'yesno' : t), role: many ? 'group' : 'radiogroup', 'aria-labelledby': id + '-t' }); let sig;
        refresh = () => { const o = t === 'yesno' ? [{ v: true, label: 'Oui' }, { v: false, label: 'Non' }] : O(), g = JSON.stringify(o.map(x => [x.v, x.label, x.desc])); if (g !== sig) { sig = g; body.replaceChildren(...o.map((x, n) => { const c = h('input', { type: many ? 'checkbox' : 'radio', name: id, id: id + n, onchange: e => { if (many) { const cur = new Set(val(f) || []); e.target.checked ? cur.add(x.v) : cur.delete(x.v); put(f, [...cur]); } else { put(f, x.v); if (cfg.autoNext && f.auto1) setTimeout(() => form.requestSubmit(), 260); } } }); c._v = x.v; return h('label.k-opt', { for: id + n }, c, ico(x), h('span.k-opt-t', h('b', x.label), x.desc ? h('small', x.desc) : null), h('i.k-tick', { 'aria-hidden': 'true' })); })); } const v = val(f); $$('input', body).forEach(c => { c.checked = many ? (v || []).includes(c._v) : v === c._v; }); }; refresh();
      } else if (t === 'rows') {
        body = h('div.k-rows'); const draw = focus => { const rows = val(f) || []; body.replaceChildren(...rows.map((r, n) => { const box = h('fieldset.k-row', h('legend', f.title ? f.title(r, n) : `Ligne ${n + 1}`), h('div.k-row-in', f.cols.map(c => { const x = field(c, `${path}.${n}.${c.k}`, true); return x.wrap; })), h('button.k-del', { type: 'button', 'aria-label': 'Supprimer cette ligne', onclick: () => { const a = [...(val(f) || [])]; a.splice(n, 1); live = live.filter(x => !(x.f.path || '').startsWith(path + '.')); put(f, a); draw(); } }, 'Supprimer')); return box; }), h('button.k-add', { type: 'button', hidden: f.max && rows.length >= f.max, onclick: () => { put(f, [...(val(f) || []), Object.assign({}, typeof f.newRow === 'function' ? f.newRow(store.s) : f.newRow)]); draw(true); } }, '+ ' + (f.add || 'Ajouter'))); if (focus) { const l = $$('.k-row', body).pop(); if (!calm) l.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' }); const c = $('input,select,textarea', l); c && c.focus(); } }; f._draw = draw; queueMicrotask(draw);
      } else if (t === 'company') { // remplit nom, siret, adresse… sous le préfixe f.k
        const list = h('ul.k-found', { hidden: true }), msg = h('p.k-help'); const inp = h('input', Object.assign(base, { type: 'text', autocomplete: 'off', placeholder: f.ph || 'Nom de l’entreprise ou SIRET' }));
        const run = deb(async () => { const q = inp.value.trim(); if (q.length < 3) { list.hidden = true; return; } try { const r = await K.companies(q); msg.textContent = r.length ? '' : 'Aucun résultat : remplissez les champs ci-dessous à la main.'; list.hidden = !r.length; list.replaceChildren(...r.map(c => h('li', h('button', { type: 'button', onclick: () => { store.set(path, Object.assign({}, store.get(path), c)); list.hidden = true; inp.value = ''; flash(); render(); K.toast('Informations de l’entreprise remplies'); } }, h('b', c.nom), h('small', [c.adresse, c.cp, c.ville].filter(Boolean).join(' ') + (c.siret ? ` (SIRET ${c.siret})` : '')))))); } catch (e) { list.hidden = true; msg.textContent = 'Recherche indisponible pour le moment : remplissez les champs ci-dessous.'; } }, 350); inp.addEventListener('input', run); inp.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); }); body = h('div.k-company', inp, msg, list);
      } else if (t === 'info') { body = h('div.k-info'); refresh = () => { const b = typeof f.body === 'function' ? f.body(store.s) : f.body; body.replaceChildren(...[b].flat().map(x => x && x.nodeType ? x : h('p', x || ''))); }; refresh(); }
      else if (t === 'custom') { body = h('div.k-custom'); f.render(body, store, () => { flash(); sync(); }); }
      const group = ['cards', 'yesno', 'multi', 'chips', 'rows', 'info', 'custom'].includes(t);
      const wrap = h('div', { class: `k-field f-${t}${f.half ? ' half' : ''}` }, f.label ? h(group ? 'p' : 'label', { class: 'k-label', id: id + '-t', for: group ? null : id }, f.label, f.req || t === 'info' || mini ? null : h('span.k-optl', ' (facultatif)')) : null, f.help ? h('p.k-help', { id: id + '-h' }, f.help) : null, body, err);
      f._w = wrap; const x = { f, wrap, refresh }; live.push(x); if (f.when) wrap.hidden = !f.when(store.s); return x;
    }
    function check() {
      let first; live.forEach(({ f, wrap }) => { if (!f.path || wrap.hidden || wrap.closest('[hidden]')) return; const v = val(f), empty = v == null || v === '' || (Array.isArray(v) && !v.length); let m = ''; if (f.req && empty) m = f.reqMsg || (['cards', 'yesno', 'select'].includes(f.t) ? 'Choisissez une réponse pour continuer.' : ['multi', 'chips'].includes(f.t) ? 'Choisissez au moins une réponse.' : f.t === 'rows' ? 'Ajoutez au moins une ligne.' : 'Remplissez ce champ pour continuer.'); else if (!empty) { if (f.t === 'email' && !/^\S+@\S+\.\S{2,}$/.test(v)) m = 'Vérifiez l’adresse e-mail : il manque un @ ou un domaine.'; if (f.t === 'siret' && !K.siret(v)) m = 'Ce SIRET n’est pas valide : il compte 14 chiffres.'; if (f.validate) m = f.validate(v, store.s) || m; } f._err(m); if (m && !first) first = wrap; });
      if (first) { first.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); const c = $('input,select,textarea,button', first); c && c.focus({ preventScroll: true }); if (!calm) first.animate([{ transform: 'none' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 340 }); } return !first;
    }
    function render() {
      const n = steps(); i = Math.max(0, Math.min(i, n.length - 1)); const s = n[i]; live = []; count.textContent = `Étape ${i + 1} sur ${n.length}`; const pc = Math.round((i + 1) / n.length * 100); bar.firstChild.style.transform = `scaleX(${pc / 100})`; bar.setAttribute('aria-valuenow', pc);
      nav.replaceChildren(...n.map((x, k) => h('li', { class: k < i ? 'done' : k === i ? 'on' : '' }, h('button', { type: 'button', disabled: k > i, 'aria-current': k === i ? 'step' : null, onclick: () => go(k) }, x.short || x.title))));
      pane.replaceChildren(h('h2', s.title), s.intro ? h('p.k-intro', typeof s.intro === 'function' ? s.intro(store.s) : s.intro) : '', h('div.k-fields', (typeof s.fields === 'function' ? s.fields(store.s) : s.fields).map(f => field(f, f.k).wrap)));
      back.hidden = i === 0; next.textContent = i === n.length - 1 ? (cfg.finishLabel || 'Voir mon document') : 'Continuer'; motionButtons(form); const on = $('.on', nav); if (on) nav.scrollTo({ left: on.offsetLeft - nav.offsetLeft - (nav.clientWidth - on.offsetWidth) / 2, behavior: calm ? 'auto' : 'smooth' }); cfg.onStep && cfg.onStep(i, s);
    }
    function go(k) { dir = k > i ? 1 : -1; i = k; const top = el.getBoundingClientRect().top; if (calm) { render(); } else { const a = pane.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-26 * dir}px)` }], { duration: 130, easing: 'ease-in' }); a.onfinish = () => { render(); pane.animate([{ opacity: 0, transform: `translateX(${34 * dir}px)` }, { opacity: 1, transform: 'none' }], { duration: 330, easing: 'cubic-bezier(.2,.8,.2,1)' }); }; } if (top < 0) window.scrollTo({ top: scrollY + top - 90, behavior: calm ? 'auto' : 'smooth' }); pane.focus({ preventScroll: true }); }
    render(); return { go, render, get index() { return i; }, steps, check };
  };

  /* ---------- aperçu en direct (mêmes tracés que le PDF) ---------- */
  K.preview = ({ el, make, store, onDoc }) => {
    let doc, p = 0; const sheet = h('div.k-sheet'), info = h('span.k-pg', { 'aria-live': 'polite' }), prev = h('button', { type: 'button', 'aria-label': 'Page précédente', onclick: () => turn(-1) }, '‹'), nxt = h('button', { type: 'button', 'aria-label': 'Page suivante', onclick: () => turn(1) }, '›'), zoom = h('button.k-zoom', { type: 'button', onclick: () => { const d = K.dialog('Aperçu du document', h('div.k-zoomed', doc.pages.map((_, n) => h('div.k-sheet', { html: doc.svg(n) })))); d.classList.add('wide'); } }, 'Agrandir');
    el.classList.add('k-preview'); el.replaceChildren(sheet, h('div.k-pager', prev, info, nxt, zoom));
    const show = d => { p = Math.max(0, Math.min(p, doc.pages.length - 1)); sheet.innerHTML = doc.svg(p); info.textContent = `Page ${p + 1} sur ${doc.pages.length}`; prev.disabled = !p; nxt.disabled = p === doc.pages.length - 1; if (d && !calm) sheet.firstChild.animate([{ transform: `perspective(1400px) rotateY(${d * 38}deg)`, opacity: .2, transformOrigin: d > 0 ? '0 50%' : '100% 50%' }, { transform: 'none', opacity: 1, transformOrigin: d > 0 ? '0 50%' : '100% 50%' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); };
    const turn = d => { p += d; show(d); }, draw = () => { try { doc = make(); doc.finish(); show(0); onDoc && onDoc(doc); } catch (e) { console.error(e); } };
    let x0; sheet.addEventListener('pointerdown', e => x0 = e.clientX); sheet.addEventListener('pointerup', e => { const d = e.clientX - x0; if (Math.abs(d) > 45) { const k = d < 0 ? 1 : -1; if (doc.pages[p + k]) turn(k); } });
    draw(); if (store) store.on(deb(draw, 220)); return { draw, goto: n => { p = n; show(0); }, get doc() { return doc; } };
  };

  /* ---------- offres et paiement ----------
     Tant que CONFIG.lancement est faux : aucun paiement, PDF marqué SPÉCIMEN. Ensuite : Stripe via /api/checkout et /api/verify. */
  K.offer = id => (C.offres || []).find(o => o.id === id) || (C.offres || [])[0];
  K.access = id => { const a = (ls.get('acces:' + C.id) || []).find(x => (x.offre === id || (x.inclut || []).includes(id)) && x.expire > Date.now()); return a || null; };
  K.verify = async sid => { const r = await fetch('/api/verify?session_id=' + encodeURIComponent(sid)); const j = await r.json(); if (!r.ok || !j.ok) throw new Error(j.message || 'Paiement introuvable.'); const all = (ls.get('acces:' + C.id) || []).filter(x => x.id !== sid); all.push({ id: sid, offre: j.offre, inclut: j.inclut || [], expire: j.expire }); ls.set('acces:' + C.id, all); return j; };
  K.returning = async () => { const u = new URL(location.href), sid = u.searchParams.get('session_id'); if (!sid) return null; u.searchParams.delete('session_id'); try { history.replaceState(null, '', u); } catch (e) {} try { const j = await K.verify(sid); K.toast('Paiement confirmé, votre document est prêt.'); return j; } catch (e) { K.toast(e.message, 'bad'); return null; } };
  /* make(filigrane|null) -> Doc ; livre le PDF si l'accès est payé, sinon ouvre le paiement */
  K.buy = async ({ offre, make, filename, extra }) => {
    const o = K.offer(offre), file = (filename || 'document') + '.pdf';
    const give = async mark => { const d = make(mark); if (await K.download(await d.blob(), (mark ? 'SPECIMEN-' : '') + file)) K.toast(mark ? 'Spécimen téléchargé' : 'Document téléchargé'); if (!mark && extra) await extra(); };
    if (K.access(o.id)) return give(null);
    if (!C.lancement) return K.dialog('Le paiement ouvre bientôt', [h('p', `Ce service est en aperçu avant lancement. Le document complet sera vendu ${K.money(o.prix)}, en paiement unique.`), h('p', 'Vous pouvez déjà télécharger votre document avec la mention SPÉCIMEN pour juger du résultat.')], [{ label: 'Fermer', ghost: true }, { label: 'Télécharger le spécimen', do: () => give('SPÉCIMEN') }]);
    const cgv = h('input', { type: 'checkbox', id: 'k-cgv' }), er = h('p.k-err', { role: 'alert' });
    return K.dialog(`${o.nom} : ${K.money(o.prix)}`, [h('p', o.description || ''), h('label.k-cgv', { for: 'k-cgv' }, cgv, h('span', 'J’accepte les ', h('a', { href: 'cgv.html', target: '_blank' }, 'conditions générales de vente'), ' et je demande la livraison immédiate de mon document.')), er], [{ label: `Payer ${K.money(o.prix)}`, do: async () => { if (!cgv.checked) { er.textContent = 'Cochez la case pour continuer.'; return false; } try { const r = await fetch('/api/checkout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ offre: o.id, retour: location.pathname }) }), j = await r.json(); if (!r.ok) throw new Error(j.message); location.href = j.url; } catch (e) { er.textContent = 'Le paiement n’a pas pu s’ouvrir. Réessayez dans un instant ; rien n’a été débité.'; return false; } } }]);
  };

  /* ---------- animations ----------
     data-reveal="up|left|right|scale|clip|blur" (data-delay ms), data-stagger="70" sur un parent, data-count="1234", data-tilt, data-parallax=".15", data-draw (tracés svg), data-split (titre mot à mot), .k-btn (onde + aimant) */
  function motionButtons(r = document) { $$('.k-btn,[data-magnet]', r).forEach(b => { if (b._m) return; b._m = 1; b.addEventListener('pointerdown', e => { if (calm) return; const q = b.getBoundingClientRect(), s = Math.max(q.width, q.height) * 2, o = h('i.k-ripple', { 'aria-hidden': 'true' }); o.style.cssText = `width:${s}px;height:${s}px;left:${e.clientX - q.left - s / 2}px;top:${e.clientY - q.top - s / 2}px`; b.append(o); setTimeout(() => o.remove(), 650); }); if (calm || !matchMedia('(hover:hover)').matches) return; b.addEventListener('pointermove', e => { const q = b.getBoundingClientRect(); b.style.setProperty('--mx', ((e.clientX - q.left - q.width / 2) * .16).toFixed(1) + 'px'); b.style.setProperty('--my', ((e.clientY - q.top - q.height / 2) * .24).toFixed(1) + 'px'); }); b.addEventListener('pointerleave', () => { b.style.removeProperty('--mx'); b.style.removeProperty('--my'); }); }); }
  K.motion = (r = document) => {
    motionButtons(r); $$('[data-stagger]', r).forEach(p => [...p.children].forEach((c, n) => { if (!c.dataset.reveal) c.dataset.reveal = p.dataset.kind || 'up'; c.style.setProperty('--d', n * (+p.dataset.stagger || 70) + 'ms'); }));
    $$('[data-delay]', r).forEach(e => e.style.setProperty('--d', e.dataset.delay + 'ms'));
    $$('[data-split]', r).forEach(e => { if (e._s) return; e._s = 1; const w = (n, base) => [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/([ \t\n\r]+)/).forEach(x => f.append(/^[ \t\n\r]*$/.test(x) ? x : h('span.k-w', h('span', x)))); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== 'BR') w(c); }); e.setAttribute('aria-label', e.textContent.replace(/\s+/g, ' ').trim()); if (!/^H\d$/.test(e.tagName)) e.setAttribute('role', 'text'); w(e); $$('.k-w', e).forEach((x, n) => { x.setAttribute('aria-hidden', 'true'); x.style.setProperty('--d', n * 45 + 'ms'); }); });
    $$('[data-draw] path,[data-draw] line,[data-draw] circle,[data-draw] rect,[data-draw] polyline', r).forEach(p => p.setAttribute('pathLength', '1'));
    const run = e => { e.classList.add('in'); if (e.dataset.count) { const n = +e.dataset.count, f = x => x.toLocaleString('fr-FR', { maximumFractionDigits: Number.isInteger(n) ? 0 : 1 }), t0 = performance.now(); if (calm) { e.textContent = f(n); return; } const st = t => { const k = Math.min(1, (t - t0) / 1300), v = n * (1 - Math.pow(1 - k, 4)); e.textContent = f(k < 1 && Number.isInteger(n) ? Math.round(v) : v); if (k < 1) requestAnimationFrame(st); }; requestAnimationFrame(st); } };
    const sel = $$('[data-reveal],[data-count],[data-draw],[data-split]', r).filter(e => !e.classList.contains('in')); if (!('IntersectionObserver' in window)) return sel.forEach(run); const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { (x.target._c || [x.target]).forEach(run); io.unobserve(x.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' }); sel.forEach(e => { const t = e.dataset.reveal === 'clip' && e.parentElement; if (t) { (t._c = t._c || (sel.includes(t) ? [t] : [])).push(e); io.observe(t); } else if (!e._c) io.observe(e); });
    if (calm) return;
    if (matchMedia('(hover:hover)').matches) $$('[data-tilt]', r).forEach(e => { if (e._t) return; e._t = 1; const m = +e.dataset.tilt || 7; e.addEventListener('pointermove', v => { const q = e.getBoundingClientRect(), x = (v.clientX - q.left) / q.width, y = (v.clientY - q.top) / q.height; e.style.setProperty('--rx', ((.5 - y) * m).toFixed(2) + 'deg'); e.style.setProperty('--ry', ((x - .5) * m).toFixed(2) + 'deg'); e.style.setProperty('--gx', x * 100 + '%'); e.style.setProperty('--gy', y * 100 + '%'); }); e.addEventListener('pointerleave', () => ['--rx', '--ry'].forEach(k => e.style.setProperty(k, '0deg'))); });
    const px = $$('[data-parallax]', r); if (px.length) { let tick; const f = () => { tick = 0; px.forEach(e => { const q = e.parentElement.getBoundingClientRect(); if (q.bottom > -200 && q.top < innerHeight + 200) e.style.transform = `translate3d(0,${((q.top + q.height / 2 - innerHeight / 2) * -(+e.dataset.parallax || .12)).toFixed(1)}px,0)`; }); }; addEventListener('scroll', () => { if (!tick) tick = requestAnimationFrame(f); }, { passive: true }); f(); }
  };

  /* ---------- mise en place des pages ---------- */
  K.init = () => {
    $$('[data-cfg]').forEach(e => { const v = get(C, e.dataset.cfg); if (v) { e.textContent = v; if (e.tagName === 'A' && e.dataset.cfg.endsWith('email')) e.href = 'mailto:' + v; } else { e.textContent = 'à compléter avant l’ouverture'; e.classList.add('k-todo'); } });
    $$('[data-prix]').forEach(e => { const o = K.offer(e.dataset.prix); if (o) e.textContent = K.money(o.prix); });
    if (!C.lancement) document.body.prepend(h('aside.k-ribbon', { 'aria-label': 'Information' }, 'Aperçu avant lancement : le paiement n’est pas encore ouvert.'));
    const hd = $('[data-header]'); if (hd) { const b = $('[data-menu]', hd), n = $('[data-nav]', hd); if (b && n) { const tg = o => { n.classList.toggle('open', o); b.setAttribute('aria-expanded', o); root.classList.toggle('k-lock', o); }; b.addEventListener('click', () => tg(!n.classList.contains('open'))); n.addEventListener('click', e => e.target.closest('a') && tg(false)); addEventListener('keydown', e => e.key === 'Escape' && tg(false)); } const f = () => hd.classList.toggle('stuck', scrollY > 12); addEventListener('scroll', f, { passive: true }); f(); }
    const here = location.pathname.split('/').pop() || 'index.html'; $$('[data-nav] a').forEach(a => { if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page'); });
    K.motion();
  };
  /* ponctuation française : jamais de « ? » ou de « : » seul au début d'une ligne */
  K.typo = r => { if (!r) return; const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT); let n = r.nodeType === 3 ? r : w.nextNode(); for (; n; n = w.nextNode()) { if (!/ [?!:;»]|« |e-mail/i.test(n.data)) continue; const p = n.parentElement; if (!p || p.closest('script,style,pre,code,kbd,textarea,svg,[contenteditable],[lang]:not(html):not([lang^="fr"])')) continue; n.data = n.data.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/\b(e-)(mails?)\b/gi, '$1\u2060$2'); } };
  /* tableau trop large pour l'écran : une ligne = un bloc « intitulé, valeur » */
  K.empile = () => $$('main table').forEach(t => { const th = $$('thead th', t); if (!th.length || t.closest('dialog,[data-large]') || $('[colspan],[rowspan]', t)) return; t.classList.remove('k-empile'); if (innerWidth > 640) return; let p = t.parentElement, w = p.clientWidth; while (p && p !== document.body && !/auto|scroll/.test(getComputedStyle(p).overflowX)) p = p.parentElement; if (p && p !== document.body) w = p.clientWidth; if (t.offsetWidth <= w + 1) return;
    if (!t.dataset.pret) { t.dataset.pret = 1; t.setAttribute('role', 'table'); $$('tr', t).forEach(r => { r.setAttribute('role', 'row'); [...r.children].forEach((c, i) => { const h = c.closest('thead'); c.setAttribute('role', h ? 'columnheader' : c.tagName === 'TH' ? 'rowheader' : 'cell'); if (h) return; c.dataset.t = th[i] ? th[i].textContent.trim() : ''; if (i && c.childNodes.length > 1) { const v = document.createElement('span'); v.append(...c.childNodes); c.append(v); } }); }); } t.classList.add('k-empile'); });
  const typo0 = () => { K.typo(document.body); new MutationObserver(ms => ms.forEach(m => m.type === 'characterData' ? K.typo(m.target) : m.addedNodes.forEach(K.typo))).observe(document.body, { childList: true, subtree: true, characterData: true }); };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', typo0) : typo0();
  addEventListener('load', K.empile); let te; addEventListener('resize', () => { clearTimeout(te); te = setTimeout(K.empile, 150); });
  ['pageswap', 'pagereveal'].forEach(n => addEventListener(n, e => { const v = e.viewTransition; if (v) [v.ready, v.finished, v.updateCallbackDone].forEach(q => q && q.catch(() => {})); }));
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', K.init) : K.init();
})();
