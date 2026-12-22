// Tour Express - Saisie du profil
//
// Carte de l'élément choisi, bande des éléments, « Tous les angles », points posés sur une flèche.

// Nom de chaque type d'élément.
const NOMS_ELEMENTS = {
  r: 'Vers la pointe',
  l: 'Vers le mandrin',
  u: 'Monter',
  d: 'Descendre',
  ur: 'Cône',
  ul: 'Cône',
  dr: 'Cône',
  dl: 'Cône',
  A: 'Arc de cercle',
  C: 'Chanfrein',
  R: 'Rayon',
  T: 'Filetage',
  G: 'Gorge',
  N: 'Piquage',
  P: 'Point',
};

const estGorgeSurFace = i => {
  const e = piece.el[i],
    d = e.sur === 'last' ? -1 : 1;
  for (let k = i + d; piece.el[k]; k += d)
    if (estGeometrique(piece.el[k])) return piece.el[k].t === 'u' || piece.el[k].t === 'd';
  return false;
};

// Segment calculé de l'élément i (undefined s'il n'est pas encore résolu).
const segmentDe = i => contour.raw.find(s => s.i === i);

// point pose sur une fleche
const flecheDuPoint = i => {
  for (let k = i - 1; k >= 0; k--) if (estGeometrique(piece.el[k])) return k;
  return -1;
};
const pointSurVerticale = i => {
  const k = flecheDuPoint(i);
  return k >= 0 && 'ud'.includes(piece.el[k].t);
};
const placeDuPoint = (i, inc) => {
  const q = contour.pts.find(q => q.i === i);
  if (!q) return '';
  return nombreTexte(inc ? Math.abs(q.p.z - contour.S.segs[q.k].p0.z) : -q.p.z) || '0';
};

// Pose un point ◆ sur une flèche, arrondi à une valeur simple.
function poserPoint(i, k, p) {
  const s = contour.raw.find(s => s.i === k),
    e = piece.el[i];
  if (!s || s.t !== 'l') return;
  const d = soustraire(s.p1, s.p0),
    L = longueur(d),
    t = Math.max(
      Math.min(0.5, 0.05 + 0.2 / L),
      Math.min(1 - Math.min(0.5, 0.05 + 0.2 / L), produitScalaire(soustraire(p, s.p0), d) / (L * L)),
    ),
    q = ajouter(s.p0, d, t);
  e.x = e.z = e.lg = null;
  if (Math.abs(d.z) < 1e-9) {
    const v = Math.round(4 * q.x) / 2,
      a = 2 * Math.min(s.p0.x, s.p1.x),
      b = 2 * Math.max(s.p0.x, s.p1.x);
    e.x = v > a && v < b ? v : Math.round(200 * q.x) / 100;
  } else {
    const l = Math.abs(q.z - s.p0.z),
      v = Math.round(2 * l) / 2;
    e.lg = v > 0 && v < Math.abs(d.z) ? v : Math.round(100 * l) / 100;
  }
}

// ----- tous les angles d'un coup
let tousAngles = null;
let memoireAngles = { k: '', v: null };

// Angles du profil qui n'ont encore ni chanfrein ni rayon.
function anglesLibres() {
  const g = piece.el.map((e, i) => i).filter(i => estGeometrique(piece.el[i])),
    o = [];
  for (let j = 1; j < g.length; j++) {
    const a = g[j - 1],
      b = g[j],
      A = segmentDe(a),
      B = segmentDe(b);
    if (!A || !B || piece.el.slice(a + 1, b).some(e => 'CRN'.includes(e.t))) continue;
    const tu = produitVectoriel(directionAuBout(A, 1), directionAuBout(B, 0));
    if (Math.abs(tu) < 0.02) continue;
    o.push({ id: piece.el[a].id, a, p: A.p1, creux: tu < 0 });
  }
  return o;
}

// Essaie de poser le chanfrein ou le rayon sur chaque angle, et note ceux où il ne rentre pas.
function calculerAngles() {
  const o = donnees.ta,
    k = JSON.stringify([piece.dep, piece.el, piece.brut, o, [...tousAngles.ex]]);
  if (memoireAngles.k === k) return memoireAngles.v;
  const all = anglesLibres().filter(q => o.ou === '2' || (o.ou === 'c') === q.creux);
  let el = piece.el.slice();
  const L = all.map(q => ({ ...q, off: tousAngles.ex.has(q.id) }));
  if (o.v > 0 && !contour.E.length)
    for (const q of L) {
      if (q.off) continue;
      let j = el.findIndex(e => e.id === q.id) + 1;
      while (el[j] && el[j].t === 'P') j++;
      const t = el.slice();
      t.splice(j, 0, { t: o.t, v: o.v, id: nouvelIdElement() });
      if (construireContour({ ...piece, el: t }).E.length) q.ko = true;
      else {
        el = t;
        q.ok = true;
      }
    }
  memoireAngles = { k, v: { L, el, n: L.filter(q => q.ok).length } };
  return memoireAngles.v;
}

function htmlTousAngles() {
  const o = donnees.ta,
    b = (a, k, v, l) =>
      `<button data-a="${a}" data-v="${v}" aria-pressed="${o[k] === v}" style="flex:1;padding:8px 4px">${l}</button>`;
  return `<div class="el sel"><div class="top"><span>Tous les angles</span></div><div class="dirs" style="grid-template-columns:1fr 1fr;margin-bottom:12px">${b('tat', 't', 'C', 'Chanfrein')}${b('tat', 't', 'R', 'Rayon')}</div><div class="g" style="margin-bottom:12px">${champNombre('@ta.v', o.t === 'C' ? 'Chanfrein' : 'Rayon')}</div><div class="dirs" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">${b('tao', 'ou', 'a', 'Arêtes')}${b('tao', 'ou', 'c', 'Creux')}${b('tao', 'ou', '2', 'Les deux')}</div><div id="ta">${htmlBasAngles()}</div></div>`;
}

function htmlBasAngles() {
  if (contour.E.length)
    return '<p style="color:var(--bad);font-weight:600">Termine d\'abord le profil.</p><div class="row"><button data-a="taf">Fermer</button></div>';
  const q = calculerAngles(),
    ko = q.L.filter(a => a.ko);
  return `${ko.length ? `<p style="color:var(--bad);font-weight:600">Pas la place : ${ko.map(a => 'X' + nombreTexte(2 * a.p.x) + ' ' + texteZ(-a.p.z)).join(', ')}</p>` : ''}<div class="row"><button class="pri" data-a="tav" ${q.n ? '' : 'disabled'}>Valider (${q.n})</button><button data-a="taf">Fermer</button></div>`;
}

const texteZ = z => 'Z' + (z > 1e-6 ? '-' + nombreTexte(z) : '0');
const avecZIncremental = e => e.t in DIRECTIONS && DIRECTIONS[e.t][1] !== 0;
const texteArrivee = i => {
  const s = segmentDe(i);
  return s && estGeometrique(piece.el[i]) && !(contour.prov && contour.prov.has(i))
    ? `Arrivée : X${nombreTexte(2 * s.p1.x)} Z${s.p1.z ? nombreTexte(s.p1.z) : '0'}${s.t === 'a' ? ' · R' + nombreTexte(s.R) : ''}`
    : '';
};

const htmlZProvisoire = i =>
  contour.prov && contour.prov.has(i)
    ? `<p style="color:var(--warn);font-weight:600;margin:10px 0 6px">Z provisoire : ${texteZ(contour.prov.get(i))}</p><button class="pri" data-a="garder" style="width:100%">Garder ${texteZ(contour.prov.get(i))}</button>`
    : '';

// case grisee : ce que l'autre case donne
const indiceZ = i => {
  const s = segmentDe(i);
  return estNombre(piece.el[i].lg) && s ? nombreTexte(-s.p1.z) || '0' : 'à calculer';
};
const indiceLongueur = i => {
  const s = segmentDe(i);
  return s && !(contour.prov && contour.prov.has(i)) ? nombreTexte(Math.abs(s.p1.z - s.p0.z)) : 'à calculer';
};
let coteAvant = null;

// Retient la cote avant modification, pour pouvoir décaler la suite.
const retenirCote = i => {
  const e = piece.el[i],
    s = segmentDe(i);
  coteAvant = {
    i,
    z0: s ? -s.p0.z : null,
    z1: s && !(contour.prov && contour.prov.has(i)) ? -s.p1.z : null,
    oz: e.z,
    ol: e.lg,
    suite: piece.el
      .slice(i + 1)
      .map((q, j, A) => (q.t === 'P' && !A.slice(0, j).some(estGeometrique) ? [null, null] : [q.z, q.cz])),
  };
};

const htmlErreursElement = i =>
  contour.E.filter(q => q.i === i && q.prov === undefined)
    .map(q => `<p style="color:var(--bad);margin:8px 0 0;font-weight:600">${echapper(q.m)}</p>`)
    .join('');

// Profil parti de la face d'une pièce percée : propose de le faire partir du fond du trou.
function htmlTrouOublie() {
  const q = trouOublie(piece, contour);
  if (!q) return '';
  return `<div class="alerte trou"><b>Ta pièce est percée à Ø${nombreTexte(q.diametre)} ?</b><p>Le profil part de la face, alors le trou n'est pas compté. Il faut partir du fond du trou (X${nombreTexte(q.dep.x)} ${texteZ(q.dep.z)}) et revenir vers la face. Je peux le remettre dans cet ordre, les cotes ne changent pas.</p><button data-a="trou">Compter le trou</button></div>`;
}

// Sous un filetage extérieur : bouton qui pose la gorge de dégagement normée au bout du filet.
function htmlGorgeDin76(i) {
  const filet = contour.T.find(t => t.i === i),
    cote = filet && filet.sd !== 'int' && coteGorgeDin76(2 * filet.x, filet.p / filet.nt);
  if (!cote) return '';
  const g = gorgeAuBoutDuFilet(contour, filet),
    posee = g && Math.abs(2 * (filet.x - g.d) - cote.fond) < 0.01 && Math.abs(g.w - cote.w) < 0.01;
  return `<h3>Gorge au bout du filetage</h3><p class="hint">DIN 76, forme A, pour M${nombreTexte(cote.nominal)} × ${nombreTexte(cote.pas)} : Ø du fond ${nombreTexte(cote.fond)}, fond large de ${nombreTexte(cote.w)}, entrée à 45°, rayon ${nombreTexte(cote.r)}.</p>
${posee ? '<p class="cal">Gorge posée.</p>' : `<button data-a="din76">${g ? 'Remplacer par la gorge DIN 76' : 'Ajouter la gorge DIN 76'}</button>`}`;
}

// Une cote principale à donner : [champ, ce qu'on demande].
const COTE_UNIQUE = {
  u: ['x', 'Diamètre à atteindre (mm)'],
  d: ['x', 'Diamètre à atteindre (mm)'],
  C: ['v', 'Largeur à 45° (mm)'],
  R: ['v', 'Rayon (mm)'],
  l: ['lg', 'Longueur (mm)'],
  r: ['lg', 'Longueur (mm)'],
};
const boutonSupprimer = () =>
  '<button class="del carre" data-a="rm" aria-label="Supprimer ce trait">' + icone('poubelle') + '</button>';

// Carte de saisie de l'élément choisi.
function htmlElement() {
  const i = elementChoisi - 1;
  if (i < 0)
    return `<div class="el sel"><div class="top"><span>Point de départ</span></div><div class="g">${champNombre('dep.x', 'X (Ø)')}${champNombre('dep.z', 'Z', 'mm', '', 'Z-')}</div>${piece.el.length ? '' : '<p class="hint" style="margin:10px 0 0">Sans alésage, laisse X0 Z0. Pour un alésage, pars du fond : X du trou et Z de la profondeur, puis touche « Pointe ».</p>'}</div>`;
  const e = piece.el[i],
    k = 'el.' + i,
    s = segmentDe(i),
    er = contour.E.filter(q => q.i === i);
  let h = '';
  const X = l => champNombre(k + '.x', l || "X d'arrivée (Ø)", 'mm', 'à calculer'),
    Z = () =>
      champNombre(k + '.z', "Z d'arrivée", 'mm', avecZIncremental(e) ? indiceZ(i) : 'à calculer', 'Z-'),
    LG = l => champNombre(k + '.lg', l, 'mm', indiceLongueur(i)),
    unique = COTE_UNIQUE[e.t],
    droite = e.t === 'l' || e.t === 'r',
    cal = estGeometrique(e)
      ? unique
        ? `<div id="prov">${htmlZProvisoire(i)}</div>` // l'arrivée est déjà écrite sous le dessin
        : `<span class="cal">${texteArrivee(i)}</span><div id="prov">${htmlZProvisoire(i)}</div>`
      : '';
  if (droite) h = `<div class="ou-z">${champNombre(k + '.z', "Ou Z d'arrivée", '', indiceZ(i), 'Z-')}</div>`;
  else if (unique) h = '';
  else if (e.t in DIRECTIONS)
    h = `<div class="g">${X()}${Z()}${LG('Longueur en Z')}${champNombre(k + '.a', "Angle avec l'axe", '°', 'facultatif')}</div>`;
  else if (e.t === 'A')
    h = `<div class="g">${champListe(
      k + '.s',
      'Sens',
      [
        ['a', '↶ anti-horaire (G3)'],
        ['h', '↷ horaire (G2)'],
      ],
      e.s || 'a',
    )}${champNombre(k + '.r', 'Rayon', 'mm', 'à calculer')}${X()}${Z()}${champNombre(k + '.cx', 'Centre X (Ø)', 'mm', 'facultatif')}${champNombre(k + '.cz', 'Centre Z', 'mm', 'facultatif', 'Z-')}</div>${champCase(k + '.tl', "Tangent à l'élément d'avant")}${champCase(k + '.tn', "Tangent à l'élément d'après")}`;
  else if (e.t === 'N')
    h = `<div class="g"><div style="grid-column:1/-1">${champListe(k + '.fo', 'Forme', [
      ['', '45°'],
      ['E', 'E (sur le Ø)'],
    ])}</div>${e.fo === 'E' ? champNombre(k + '.r', 'Rayon') + champNombre(k + '.d', 'Profondeur') : ''}${champNombre(k + '.w', 'Largeur')}${e.fo === 'E' ? champNombre(k + '.a', 'Angle de sortie', '°', '15') : champNombre(k + '.d', 'Profondeur')}</div>`;
  else if (e.t === 'P') {
    const v = pointSurVerticale(i),
      q = contour.pts.find(q => q.i === i);
    h = `<div class="g">${v ? X('X du point (Ø)') : champNombre(k + '.z', 'Z du point', 'mm', placeDuPoint(i, 0), 'Z-') + champNombre(k + '.lg', 'Longueur', 'mm', placeDuPoint(i, 1))}</div>${q ? `<span class="cal">Point : X${nombreTexte(2 * q.p.x)} ${texteZ(-q.p.z)}</span>` : ''}`;
  } else if (e.t === 'T')
    h = `<div class="g">${champListe(k + '.sur', 'Sur la flèche', [
      ['next', "d'après"],
      ['last', "d'avant"],
    ])}${champNombre(k + '.p', 'Pas')}${champNombre(k + '.l', 'Longueur filetée', 'mm', 'toute la flèche')}</div><details data-d="t" ${e.nt > 1 || e.h > 0 ? 'open' : ''}><summary>Plus d'options</summary><div class="g">${champNombre(k + '.nt', "Nombre d'entrées", '', '1')}${champNombre(k + '.h', 'Profondeur au rayon', 'mm', 'calculée')}</div><p class="hint" style="margin:10px 0 0">1 entrée = filetage normal. Avec 2 ou 3 entrées, mets dans « Pas » l'avance par tour.</p></details>` + htmlGorgeDin76(i);
  else if (e.t === 'G') {
    const g = contour.GV.find(q => q.i === i),
      v = e['k' + angleGorge] || '-';
    h = `<div class="g">${champListe(k + '.sur', 'Sur la flèche', [
      ['next', "d'après"],
      ['last', "d'avant"],
    ])}${champNombre(k + '.w', 'Largeur')}${estGorgeSurFace(i) ? champNombre(k + '.df', 'Z du fond', 'mm', '', 'Z-') : champNombre(k + '.df', 'Ø du fond')}</div>${g ? `<span class="cal">Profondeur : ${nombreTexte(g.d)} mm ${g.sd === 'face' ? '' : 'au rayon'}</span>` : ''}<h3>Chanfreins et rayons</h3><p class="hint">${g ? 'Touche un angle de la gorge sur le dessin, puis choisis.' : "Remplis d'abord la largeur et le fond de la gorge."}</p>
   <div class="step"><button data-a="coin" data-v="-1" aria-label="Angle précédent">◀</button><b style="font-size:18px">${nomDuCoin(g, angleGorge)}</b><button data-a="coin" data-v="1" aria-label="Angle suivant">▶</button></div><div class="dirs" style="grid-template-columns:repeat(3,1fr);margin-bottom:12px">${[
     ['-', 'Vif', '∟'],
     ['C', 'Chanfrein', 'C'],
     ['R', 'Rayon', 'R'],
   ]
     .map(
       ([a, l, f]) => `<button data-a="kc" data-v="${a}" aria-pressed="${v === a}"><b>${f}</b>${l}</button>`,
     )
     .join(
       '',
     )}</div>${v !== '-' ? `<div class="g">${champNombre(k + '.v' + angleGorge, v === 'C' ? 'Chanfrein' : 'Rayon')}</div>` : ''}${v !== '-' && e['v' + angleGorge] > 0 ? `<div class="row"><button data-a="kpaire">Pareil sur ${angleGorge === 1 || angleGorge === 4 ? "l'autre bord" : "l'autre angle du fond"}</button></div>` : ''}`;
  }
  const later =
    estGeometrique(e) &&
    s &&
    contour.side(contour.raw.indexOf(s)) === 'ext' &&
    (estNombre(e.z) || estNombre(e.lg)) &&
    piece.el.slice(i + 1).some(q => estNombre(q.z));
  const tete = unique
    ? `<div class="top">${champGrand(k + '.' + unique[0], NOMS_ELEMENTS[e.t], unique[1], unique[0] === 'x' ? 'à calculer' : droite ? indiceLongueur(i) : '')}${boutonSupprimer()}</div>`
    : `<div class="top"><span>${NOMS_ELEMENTS[e.t]}</span>${boutonSupprimer()}</div>`;
  return `<div class="el sel">${tete}${h}${cal}<div id="erc">${htmlErreursElement(i)}</div>${contour.alts[i] ? `<button data-a="alt" style="margin-top:8px">Autre solution possible</button>` : ''}${later ? `<label class="ck"><input type="checkbox" id="shift" ${decalerSuite ? 'checked' : ''}>Changer ce Z décale toute la suite</label>` : ''}</div>`;
}

// Vrai si cette gorge est la gorge normée posée au bout d'un filetage.
const estGorgeDin76 = g =>
  contour.T.some(t => {
    const bout = t.sd !== 'int' && gorgeAuBoutDuFilet(contour, t),
      c = bout && bout.i === g.i && coteGorgeDin76(2 * t.x, t.p / t.nt);
    return c && Math.abs(2 * (t.x - g.d) - c.fond) < 0.01 && Math.abs(g.w - c.w) < 0.01;
  });

// Ce que montre un élément dans la bande : sa cote principale. « ? » s'il manque quelque chose.
function valeurCourte(e, i) {
  const n = v => nombreTexte(Math.round(v * 100) / 100),
    s = segmentDe(i),
    diametre = s ? 'Ø' + n(2 * s.p1.x) : estNombre(e.x) ? 'Ø' + n(e.x) : 'Ø ?';
  switch (e.t) {
    case 'l':
    case 'r':
      return s && !(contour.prov && contour.prov.has(i)) ? n(Math.abs(s.p1.z - s.p0.z)) : estNombre(e.lg) ? n(e.lg) : '?';
    case 'A':
      return s && s.R ? 'R' + n(s.R) : estNombre(e.r) ? 'R' + n(e.r) : 'R ?';
    case 'C':
      return estNombre(e.v) ? n(e.v) : '?';
    case 'R':
      return estNombre(e.v) ? 'R' + n(e.v) : 'R ?';
    case 'T': {
      const t = contour.T.find(t => t.i === i);
      if (!t) return 'Filet ?';
      const c = t.sd !== 'int' && coteGorgeDin76(2 * t.x, t.p / t.nt);
      return t.sd === 'int' ? 'Pas ' + n(t.p) : 'M' + n(c && c.nominal - 2 * t.x < 0.5 ? c.nominal : 2 * t.x);
    }
    case 'G': {
      const g = contour.GV.find(g => g.i === i);
      return !g ? 'Gorge ?' : estGorgeDin76(g) ? 'DIN 76' : 'Gorge ' + n(g.w);
    }
    case 'N':
      return e.fo === 'E' ? 'Forme E' : '45°';
    case 'P':
      return 'Point';
  }
  return diametre;
}
const iconeElement = t => (t in SENS_TOUCHE ? icone('fleche', SENS_TOUCHE[t]) : icone(t));

// Bande des éléments du profil, en haut de l'onglet Profil.
const bandeElements = () =>
  `<div class="strip" id="strip"><button data-a="sel" data-i="0" aria-pressed="${elementChoisi === 0}" aria-label="Départ"><i class="depart"></i>Départ</button>${piece.el.map((e, i) => `<button data-a="sel" data-i="${i + 1}" aria-pressed="${elementChoisi === i + 1}" class="${contour.E.some(q => q.i === i) ? 'bad' : ''}" aria-label="${i + 1} ${NOMS_ELEMENTS[e.t]} ${valeurCourte(e, i)}">${iconeElement(e.t)}<span>${valeurCourte(e, i)}</span></button>`).join('')}</div>`;

// Pendant la frappe : met à jour les valeurs de la bande sans refaire la page.
function majBande() {
  const B = $('#strip');
  if (!B) return;
  piece.el.forEach((e, i) => {
    const b = B.children[i + 1];
    if (!b) return;
    b.lastElementChild.textContent = valeurCourte(e, i);
    b.classList.toggle('bad', contour.E.some(q => q.i === i));
  });
}

// Piquage E proposé selon le Ø : [Ø maxi, rayon, profondeur, largeur].
const TABLE_PIQUAGE_E = [
  [1.6, 0.1, 0.1, 0.5],
  [3, 0.2, 0.1, 1],
  [10, 0.2, 0.2, 2],
  [18, 0.6, 0.2, 2],
  [80, 0.6, 0.3, 2.5],
  [1e9, 1, 0.4, 4],
];

// La cote du tableau suit le Ø tant qu'on n'a rien tapé soi-même.
function ajusterPiquagesE() {
  let c = 0;
  piece.el.forEach((e, i) => {
    if (e.t !== 'N' || e.fo !== 'E' || !e.au) return;
    const k = flecheDuPoint(i),
      s = k >= 0 && contour.S && contour.S.segs[k];
    if (!s || !s.p1 || !estNombre(s.p1.x) || !(s.p1.x > 0) || !segmentDe(k)) return;
    const q = TABLE_PIQUAGE_E.find(q => 2 * s.p1.x <= q[0] + 1e-6);
    if (e.r !== q[1] || e.d !== q[2] || e.w !== q[3]) {
      e.r = q[1];
      e.d = q[2];
      e.w = q[3];
      c = 1;
    }
  });
  return c;
}

// Angle de la gorge en cours de réglage : 1 et 4 = bords, 2 et 3 = fond.
let angleGorge = 1;
const gorgeChoisie = () =>
  !tousAngles && onglet === 'profil' && piece.el[elementChoisi - 1] && piece.el[elementChoisi - 1].t === 'G'
    ? contour.GV.find(g => g.i === elementChoisi - 1) || null
    : null;
const coinDeGorge = (g, n) => ajouter(ajouter(g.o, g.t, n > 2 ? g.w : 0), g.n, n === 2 || n === 3 ? g.d : 0);
function nomDuCoin(g, n) {
  const b = n === 1 || n === 4 ? 'Bord' : 'Fond';
  if (!g) return b + (n < 3 ? ' côté départ' : ' côté arrivée');
  const a = coinDeGorge(g, n),
    c = coinDeGorge(g, n === 1 ? 4 : n === 4 ? 1 : n === 2 ? 3 : 2);
  return (
    b +
    (Math.abs(a.z - c.z) > 1e-6
      ? a.z > c.z
        ? ' droit'
        : ' gauche'
      : a.x > c.x
        ? ' extérieur'
        : ' intérieur')
  );
}
