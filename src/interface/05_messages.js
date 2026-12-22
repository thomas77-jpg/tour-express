// Tour Express - Messages et calculs
//
// Bandeau de messages, « montre-moi où » (zone rouge), et déclenchement des calculs :
// léger à chaque frappe, complet un instant plus tard.

// « OP20 » dans les messages du moteur : « zone 2 » à l'écran.
const enClair = m => m.replace(/ OP(\d+)0\b/g, ' (zone $1)');

// Ce que le contrôle garantit, et ce qu'il ne regarde pas.
const texteControle = () =>
  '<b>Trajets de la plaquette vérifiés.</b>' +
  (onglet === 'sim' || opOuverte ? '' : " Le corps du porte-outil ne l'est pas : regarde s'il passe.");

// Brut sans Ø : inutile de dire aussi que le perçage est plus grand que lui.
const utile = q => piece.brut.d > 0 || !/perçage est plus grand/.test(q.m);

// Bandeau d'état : profil correct, erreurs, alertes.
function afficherMessages() {
  const m = $('#msg');
  let e = [],
    w = [],
    n = '';
  const pend =
    contour.E.length &&
    contour.E.every(
      q =>
        q.miss ||
        (q.i === piece.el.length - 1 && !piece.el[q.i]?.x && !piece.el[q.i]?.z && !piece.el[q.i]?.lg),
    );
  const al = contour.E.find(
    q => q.i >= 0 && piece.el[q.i] && !(onglet === 'profil' && elementChoisi === q.i + 1),
  );
  if (!piece.el.length) n = onglet === 'profil' ? 'Départ placé. Appuie sur une flèche.' : ' ';
  else if (contour.E.length) {
    e = contour.E.map(q => (q.i >= 0 ? `${NOMS_ELEMENTS[piece.el[q.i].t]} : ` : '') + q.m);
  }
  const tx = q =>
      (q.i != null && q.i >= 0 && piece.el[q.i] ? `${NOMS_ELEMENTS[piece.el[q.i].t]} : ` : '') + q.m,
    us = ['ops', 'sim', 'code'].includes(onglet),
    sv = 'Enregistrement impossible ici : utilise Exporter dans le menu ⋮.';
  if (n || contour.E.length) {
  } else if (!us) e = parcours ? parcours.E.filter(q => !q.op && utile(q)).map(tx) : [];
  else if (parcours && !piece.ops.length && !parcours.E.length) n = ' '; // la page le dit déjà
  else if (parcours && (parcours.E.length || controle)) {
    listeMessages = [];
    const put = (m, x) => {
      if (!listeMessages.some(q => q.m === m)) listeMessages.push({ m, ...x });
    };
    parcours.E.filter(utile).forEach(q => put(tx(q), { er: 1, op: q.op, brut: !q.op }));
    if (controle && !parcours.E.length) controle.E.forEach(x => put(x, { er: 1, ...controle.inf[x] }));
    alertesNonMontes().forEach(q => put(q.m, { er: 1, nm: q.id }));
    if (controle && !parcours.E.length) controle.restes.forEach(q => put(q.m, { rs: 1 }));
    parcours.W.filter(x => !limiteDejaReprise(x)).forEach(x => put(x, { ...parcours.inf[x] }));
    if (!sauvegardeOk) put(sv, { fixe: 1 });
    m.className = !listeMessages.length ? '' : listeMessages[0].er ? 'e' : 'w';
    m.innerHTML = !listeMessages.length
      ? texteControle()
      : `<button class="mb" data-a="mbx" aria-expanded="${messagesOuverts}"><span>${echapper(enClair(listeMessages[0].m))}</span>${listeMessages.length > 1 ? `<b>+${listeMessages.length - 1}</b>` : ''}<b>${messagesOuverts ? '▼' : '▶'}</b></button>` +
        (messagesOuverts
          ? `<div class="ml">${listeMessages.map((q, k) => (q.fixe ? `<p>${echapper(enClair(q.m))}</p>` : `<button class="${q.er ? 'er' : ''}" data-a="mz" data-k="${k}">${echapper(enClair(q.m))} ▶</button>`)).join('')}</div>`
          : '');
    return;
  } else n = 'Calcul du parcours…';
  if (!sauvegardeOk) w.push(sv);
  m.className = n ? 'n' : e.length ? (pend ? 'w' : 'e') : w.length ? 'w' : '';
  const L = e.length ? e : w;
  m.innerHTML = n
    ? n
    : L.length
      ? '<ul>' +
        [...new Set(L)]
          .slice(0, 3)
          .map(x => '<li>' + echapper(enClair(x)) + '</li>')
          .join('') +
        (L.length > 3 ? `<li>et ${L.length - 3} autre(s)</li>` : '') +
        '</ul>' +
        (al && piece.el.length
          ? `<button data-a="aller" data-i="${al.i}" data-f="${al.f || ''}" style="margin-top:6px;width:100%">Aller à la case ${al.i + 1} ${SYMBOLES[piece.el[al.i].t]}</button>`
          : '')
      : onglet === 'profil'
        ? 'Profil correct'
        : '';
  if (n === ' ') m.innerHTML = '';
}

// matiere oubliee : on touche le message, on arrive au bon endroit avec une ligne rouge
let zoneRouge = null;
let messagesOuverts = false;
let listeMessages = [];
let dernierVu = {};

// Zones que la plaquette n'atteint pas, pour les montrer en rouge.
function bandesLimite(o, z) {
  const L = [];
  let c = null;
  for (const q of zonesInaccessibles(piece, contour, o, outilParId(o.tool))) {
    const p = { x: q.a, z: q.z };
    if (c && c.z - q.z < 0.15) c.p.push({ a: c.f, b: p, n: { x: 0, z: 0 } });
    else L.push((c = { p: [], h: 0 }));
    c.f = p;
    c.z = q.z;
    c.h = Math.max(c.h, Math.abs(q.b - q.a));
  }
  const B = L.filter(c => c.p.length)
    .map(c => ({ p: c.p, d: Math.min(...c.p.map(q => Math.min(Math.abs(q.a.z - z), Math.abs(q.b.z - z)))) }))
    .sort((a, b) => a.d - b.d);
  if (B.length) return B;
  const t = polyligne(contour.turn),
    k = t.reduce((a, q, i) => (Math.abs(q.z - z) < Math.abs(t[a].z - z) ? i : a), 0);
  return [{ pt: { x: t[k].x, z }, r: 1 }];
}

// Où se trouve le problème dont parle un message.
function zoneDuMessage(q) {
  if (q.rs) return controle.restes.find(x => x.m === q.m).b;
  const o = piece.ops.find(o => o.id === q.op);
  if (q.lim && o) return bandesLimite(o, q.z);
  if (q.pt) return [{ pt: q.pt, r: q.r || 1 }];
  if (q.li) {
    const [a, b] = q.li,
      R = piece.brut.d / 2 + 4,
      t = (piece.brut.sur || 0) + 6,
      k = [];
    for (let i = 0; i <= 200; i++) {
      const u = { x: a.x + ((b.x - a.x) * i) / 200, z: a.z + ((b.z - a.z) * i) / 200 };
      if (u.x <= R && u.z <= t) k.push(u);
    }
    const c = k[0] || a,
      d = k[k.length - 1] || b;
    return longueur(soustraire(c, d)) < 0.05
      ? [{ pt: c, r: 1 }]
      : [{ p: [{ a: c, b: d, n: { x: 0, z: 0 } }] }];
  }
  return null;
}

// Quand on touche un message : ouvre le bon écran et zoome sur l'endroit.
function montrerMessage(q) {
  messagesOuverts = false;
  opFiche = null;
  tousAngles = null;
  if (q.nm) {
    montage = { id: q.nm, v: String(posteLibre()) };
    onglet = 'outils';
    outilOuvert = true;
    enLecture = false;
    zoneRouge = null;
    zoom.z = 1;
    zoom.x = zoom.y = 0;
    outilChoisi = donnees.t.findIndex(t => t.id === q.nm);
    afficherEntete();
    afficherMessages();
    afficherPage();
    remonter();
    return;
  }
  const B = zoneDuMessage(q),
    op = q.rs ? parcours.ops[controle.restes.find(x => x.m === q.m).op].o.id : q.op,
    o = piece.ops.find(o => o.id === op);
  zoneRouge = null;
  zoom.z = 1;
  zoom.x = zoom.y = 0;
  enLecture = false;
  ajoutOuvert = false;
  if (!o && !B) {
    onglet = /^Poste/.test(q.m) ? 'outils' : /brut|mandrin/i.test(q.m) ? 'brut' : 'profil';
    afficherEntete();
    afficherMessages();
    afficherPage();
    remonter();
    return;
  }
  onglet = 'ops';
  opOuverte = o ? o.id : null;
  if (o) {
    const E = etapesOperation(o),
      f = x =>
        Math.max(
          0,
          E.findIndex(e => x.test(e)),
        );
    etapeOuverte = B
      ? E.length - 1
      : /vitesse|avance|approche|surépaisseur|à 0/.test(q.m)
        ? f(/Condition/)
        : /point|départ|arrivée|approcher|dégager|place/.test(q.m)
          ? f(/Points/)
          : 0;
  }
  if (!B) {
    afficherEntete();
    afficherMessages();
    afficherPage();
    remonter();
    return;
  }
  const n = (dernierVu[q.m] ?? -1) + 1;
  dernierVu[q.m] = n % B.length;
  zoneRouge = { m: q.m, n: n % B.length, b: B };
  habiller();
  afficherEntete();
  afficherMessages();
  afficherPage();
  remonter();
  const b = B[zoneRouge.n],
    ps = b.pt
      ? [
          { x: b.pt.x - b.r, z: b.pt.z - b.r },
          { x: b.pt.x + b.r, z: b.pt.z + b.r },
        ]
      : b.p.flatMap(p => [p.a, p.b]),
    xs = ps.map(p => p.x),
    zs = ps.map(p => p.z),
    v = zoom.v,
    k = v.k / zoom.z,
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs);
  zoomerSur(
    { x: (x0 + x1) / 2, z: (z0 + z1) / 2 },
    Math.max(
      1.5,
      Math.min(
        10,
        (0.55 * v.r.width) / (Math.max(0.1, z1 - z0) * k),
        (0.5 * v.r.height) / (Math.max(0.1, x1 - x0) * k),
      ),
    ),
  );
  dessiner();
}

// À chaque modification : recalcule le contour tout de suite, le reste un peu plus tard.
function recalculerLeger() {
  zoneRouge = null;
  messagesOuverts = false;
  dernierVu = {};
  contour = construireContour(piece);
  if (ajusterPiquagesE()) contour = construireContour(piece);
  parcours = null;
  programme = null;
  controle = null;
  clearTimeout(minuteur);
  const n = ++numeroCalcul;
  minuteur = setTimeout(
    () => {
      if (n === numeroCalcul) recalculerTout();
    },
    onglet === 'profil' || onglet === 'brut' ? 450 : 60,
  );
  sauvegarder();
}

// Parcours, programme et simulation.
function recalculerTout() {
  clearTimeout(minuteur);
  numeroCalcul++;
  numeroterPieces();
  Object.assign(MACHINE, donnees.machine);
  contour = construireContour(piece);
  try {
    ({ parcours, programme, controle } = calculerProgramme(piece, outilsDeLaPiece(), donnees.post));
    if (controle) preparerSimulation();
    copierOutils();
  } catch (x) {
    parcours = {
      E: [{ i: null, m: "Ce profil n'a pas pu être calculé (" + x.message + ')' }],
      W: [],
      ops: [],
    };
    controle = null;
  }
  rangMouvement = controle
    ? Math.min(
        onglet === 'sim' ? rangMouvement || controle.mv.length : controle.mv.length,
        controle.mv.length,
      )
    : 0;
  afficherMessages();
  sauvegarder();
  const ae = document.activeElement;
  if (ae && ae.matches('main input[type=text], main input[type=search]')) {
    habiller();
    dessiner();
    afficherAvancement();
  } else afficherPage();
}

// Réaffiche l'onglet en gardant le champ actif et la position des listes.
function afficherPage() {
  habiller();
  const st = $('#strip'),
    sc = st ? st.scrollLeft : 0,
    f = document.activeElement,
    fk = f && f.dataset ? f.dataset.n || f.dataset.x : null;
  $('#main').innerHTML = PAGES[onglet]();
  const s = $('#strip');
  if (s) {
    s.scrollLeft = sc;
    const b = s.querySelector('[aria-pressed=true]');
    if (b) {
      const l = b.offsetLeft - s.offsetLeft;
      if (l < s.scrollLeft || l > s.scrollLeft + s.clientWidth - 50) s.scrollLeft = l - s.clientWidth / 2;
    }
  }
  if (fk) {
    const n = [...document.querySelectorAll('[data-n],[data-x]')].find(
      q => (q.dataset.n || q.dataset.x) === fk,
    );
    if (n) {
      const b9 = coteAvant;
      n.focus();
      if (b9) coteAvant = b9;
      const v = n.value.length;
      try {
        n.setSelectionRange(v, v);
      } catch (e) {}
    }
  }
  dessiner();
  if (onglet === 'profil') {
    const z0 = zoom.z,
      a0 = zoom.auto;
    zoomerGorge();
    if (zoom.z !== z0 || zoom.auto !== a0) dessiner();
  }
  afficherAvancement();
}

// Fait glisser la page : vers la gauche quand on avance dans les onglets, vers la droite quand on recule.
function animerPage(sens) {
  const m = $('#main');
  m.classList.remove('avance', 'recule');
  void m.offsetWidth; // sans cette lecture, le navigateur ne relance pas l'animation
  m.classList.add(sens < 0 ? 'recule' : 'avance');
}
$('#main').addEventListener('animationend', e => {
  if (e.target.id === 'main') e.target.classList.remove('avance', 'recule');
});

// Recalcule et réaffiche tout.
function toutAfficher() {
  recalculerLeger();
  afficherEntete();
  afficherMessages();
  afficherPage();
}
