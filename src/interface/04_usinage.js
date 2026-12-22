// Tour Express - Gamme et assistant
//
// Assistant étape par étape d'une opération, points de départ et d'arrivée, opérations manquantes.

// Nom et unité de chaque condition de coupe.
const LIBELLES_CONDITIONS = {
  vc: ['Vitesse de coupe', 'm/min'],
  ap: ['Profondeur de passe', 'mm au rayon'],
  f: ['Avance', 'mm/tr'],
  fx: ['Surépaisseur sur Ø', 'mm'],
  fz: ['Surépaisseur en Z', 'mm'],
  deb: ['Pas de débourrage', 'mm'],
  sf: ['Surépaisseur sur les flancs', 'mm'],
  sb: ['Surépaisseur au fond', 'mm'],
  pas: ['Profondeur par plongée', 'mm au rayon'],
  rec: ['Recul du brise-copeaux', 'mm'],
};

let etapeOuverte = 0;
let ajoutOuvert = false;
const etapesDeBase = o =>
  OPS_AVEC_CURSEUR.includes(o.k)
    ? ['Outil', 'Conditions', 'Points et sens', 'Autre zone']
    : o.k === 'perc'
      ? ['Outil', 'Profondeur', 'Conditions']
      : o.k === 'face'
        ? ['Outil', 'Conditions', 'Dégagement']
        : ['Outil', 'Conditions'];

// Étapes de l'assistant pour une opération.
const etapesOperation = o => {
  const E = etapesDeBase(o);
  return E.includes('Autre zone') ? E : [...E, 'Résultat'];
};
const estDerniereEtape = () => {
  const o = piece.ops.find(o => o.id === opOuverte);
  return !!o && etapeOuverte >= etapesOperation(o).length - 1;
};

// Vrai si l'opération a un problème (outil non monté, erreur, collision).
const operationEnErreur = o =>
  !!(outilParId(o.tool) || {}).nm ||
  (!!parcours && (parcours.E.some(q => q.o === o.id) || parcours.ops.some(x => x.o === o && x.col)));

// Temps d'un usinage (toutes ses OP).
const tempsUsinage = u => {
  const q =
    parcours && controle
      ? parcours.ops.map((x, j) => (u.ops.includes(x.o) ? controle.tm[j][0] + controle.tm[j][1] : 0))
      : [];
  return q.length ? dureeTexte(q.reduce((a, b) => a + b, 0)) : '';
};

// « X.. Z.. → X.. Z.. » du départ à l'arrivée.
const texteDepartArrivee = o => {
  if (!OPS_AVEC_CURSEUR.includes(o.k) || contour.E.length) return '';
  const q = pointsDe(o),
    f = p => 'X' + nombreTexte(2 * p.x) + ' Z' + (p.z < -1e-6 ? nombreTexte(p.z) : '0');
  return q.v.length > 1 ? f(q.v[q.a]) + ' → ' + f(q.v[q.b]) : '';
};

const texteTravailGorge = o => (GORGES[o.k] ? { eb: 'Ébauche', fin: 'Finition' }[o.tr] || '' : '');
// Passes vraiment calculées pour un filetage, ou null.
const passesFiletage = o => {
  const x = parcours && parcours.ops.find(x => x.o.id === o.id);
  return (x && x.passes) || null;
};
const textePasses = o => {
  const p = passesFiletage(o),
    v = q => nombreTexte(Math.round(q * 1000) / 1000);
  return p ? `<p class="hint">${p.n} passes : la première enlève ${v(p.premiere)} mm, la dernière ${v(p.derniere)} mm (au rayon).</p>` : '';
};
// Profondeur de perçage prise quand la case est vide.
const indiceProfondeur = o => {
  const x = parcours && parcours.ops.find(x => x.o.id === o.id);
  if (x && x.profondeur) return nombreTexte(Math.round(x.profondeur * 100) / 100);
  return nombreTexte(Math.max(0, ...contour.raw.filter((q, j) => contour.side(j) === 'int').map(q => -q.p0.z)) || null) || '?';
};
function champsFiletage(o, k) {
  const q = contour.T.filter(q => (q.sd === 'int') === (o.k === 'tint')).map(q =>
      filetageParDefaut(contour, q),
    ),
    u = a =>
      q.length && q.every(v => Math.abs(v[a] - q[0][a]) < 1e-6)
        ? nombreTexte(Math.round(q[0][a] * 1e3) / 1e3)
        : 'automatique';
  const ps = passesFiletage(o);
  return (
    champNombre(k + '.c.np', 'Nombre de passes', '', ps ? String(ps.n) : 'automatique') +
    champNombre(k + '.c.app', 'Approche', 'mm', u('app')) +
    champNombre(k + '.c.ral', 'Rallonge de filetage', 'mm', u('ral'))
  );
}

// Assistant d'une opération : onglets OP10, OP20..., étapes, champs.
function htmlAssistant(o, i) {
  const U = regrouperEnUnites(piece.ops),
    nu = numeroOperation(piece.ops, o),
    ops = U[nu.n - 1].ops,
    cur_ = OPS_AVEC_CURSEUR.includes(o.k),
    E = etapesOperation(o),
    n = Math.min(etapeOuverte, E.length - 1),
    k = 'ops.' + i,
    t = outilParId(o.tool),
    d = conditionsParDefaut(piece, o, t),
    s = E[n];
  let h = '';
  const cg = (a, l, ph) => champNombre(k + '.c.' + a, l, 'mm', ph || '0,2');
  if (s === 'Outil')
    h = `${
      (() => {
        const li = x =>
            ligneOutil(x, 'tool', 0, x.id === o.tool) +
            (montage && montage.id === x.id && x.id === o.tool
              ? htmlMontage()
              : x.nm && x.id === o.tool
                ? `<div class="row"><button class="pri" data-a="mon" data-id="${x.id}">Monter</button></div>`
                : ''),
          A = outilsMontes().map(x => outilParId(x.id)).filter(x => outilCompatible(o, x)),
          B = outilsNonMontes().map(x => outilParId(x.id)).filter(x => outilCompatible(o, x));
        return (
          (A.length ? '<h3>Sur la tourelle</h3>' + A.map(li).join('') : '') +
          (B.length ? '<h3>Non montés</h3>' + B.map(li).join('') : '')
        );
      })() ||
      '<p style="color:var(--bad);font-weight:600">Aucun outil de ce type. Ajoute-le dans l\'onglet Outils.</p>'
    }`;
  else if (s === 'Conditions')
    h = `<div class="g">${
      GORGES[o.k]
        ? '<div style="grid-column:1/-1">' +
          champListe(k + '.tr', 'Travail', [
            ['', 'Ébauche + finition'],
            ['eb', 'Ébauche seule'],
            ['fin', 'Finition seule'],
          ]) +
          '</div>'
        : ''
    }${Object.keys(d)
      .filter(c => !(o.tr === 'fin' && (c === 'pas' || c === 'rec')))
      .map(c =>
        champNombre(
          k + '.c.' + c,
          c === 'ap' && (o.k === 'text' || o.k === 'tint') ? 'Première passe visée' : LIBELLES_CONDITIONS[c][0],
          LIBELLES_CONDITIONS[c][1],
          nombreTexte(d[c]),
        ),
      )
      .join('')}${
      GORGES[o.k] || o.k === 'tronc' || o.k === 'dext'
        ? (o.tr === 'fin'
            ? ''
            : champListe(k + '.cy', 'Plongée', [
                ['', 'automatique'],
                ['direct', 'directe'],
                ['brise', 'brise-copeaux'],
                ['debour', 'débourrage complet'],
              ])) +
          (o.k === 'tronc' ? champNombre(k + '.c.nf', 'Broche quand la pièce se détache', 'tr/min', String(CHUTE.broche)) + champNombre(k + '.c.ff', 'Avance à ce moment', 'mm/tr', nombreTexte(Math.max(0.03, Math.round(conditionsOperation(piece, o, t).f * 60) / 100))) : '') +
          (o.k === 'tronc' || o.k === 'dext' ? '' : champNombre(k + '.c.tmp', 'Temporisation au fond', 'tours', 'aucune'))
        : ''
    }${o.k === 'text' || o.k === 'tint' ? champsFiletage(o, k) : ''}${
      o.k === 'rext' || o.k === 'rint'
        ? champListe(k + '.lis', "Lissage en fin d'ébauche", [
            ['', 'Oui'],
            ['non', 'Non'],
          ]) +
          (o.lis === 'non'
            ? ''
            : champNombre(
                k + '.c.fl',
                'Avance du lissage',
                'mm/tr',
                nombreTexte(conditionsOperation(piece, o, t).f),
              ))
        : ''
    }</div>`;
  else if (s === 'Profondeur')
    h = `<div class="g">${champNombre(k + '.prof', 'Profondeur', 'mm', indiceProfondeur(o))}${
      t && t.ft === 'tar'
        ? ''
        : champListe(
            k + '.mode',
            'Profondeur mesurée',
            [
              ['plein', 'au Ø plein'],
              ['pointe', 'à la pointe'],
              ['deb', 'débouchant'],
            ],
            o.mode || 'plein',
          ) +
          champListe(k + '.cy', 'Cycle', [
            ['', 'automatique'],
            ['direct', 'direct'],
            ['brise', 'brise-copeaux'],
            ['debour', 'débourrage'],
          ])
    }</div>`;
  else if (s === 'Dégagement') h = `<div class="g">${cg('rp', 'Dégagement entre les passes')}</div>`;
  else if (s === 'Points et sens') h = htmlPoints(o, i);
  else {
    const ko = !t || !!contour.E.length || (parcours && !parcours.ops.some(q => q.o === o));
    h = ko
      ? '<p style="color:var(--bad);font-weight:600">Opération non calculée : regarde le message au-dessus.</p>'
      : '';
    if (s === 'Autre zone')
      h += `<div class="row"><button data-a="etape" data-v="${etapesOperation(o).indexOf('Points et sens')}">Approche et sens</button></div>`;
    if (s === 'Autre zone')
      h +=
        nu.k < nu.m - 1
          ? `<div class="row"><button class="pri" data-a="ong" data-id="${ops[nu.k + 1].id}">Zone ${nu.k + 2} ▶</button><button data-a="fin">Terminé</button></div>`
          : `<p style="color:var(--ink);font-size:18px;font-weight:600">Usiner une autre zone avec cette opération ?</p><div class="row"><button class="pri" data-a="zone" data-id="${o.id}">Oui</button><button data-a="fin">Non, terminé</button></div>`;
  }
  return `<div class="el op sel" id="wiz"><div class="top"><span>${nu.n}. ${nomUsinage(o)}</span></div>${cur_ || nu.m > 1 ? `<div class="optabs" role="tablist">${ops.map((q, j) => `<button data-a="ong" data-id="${q.id}" aria-pressed="${q === o}" class="${operationEnErreur(q) ? 'bad' : ''}">Zone ${j + 1}</button>`).join('')}<button data-a="zone" data-id="${o.id}" aria-label="Ajouter une zone" style="min-width:48px">+</button></div>` : ''}<div class="steps" role="tablist">${E.map((q, j) => `<button data-a="etape" data-v="${j}" aria-pressed="${j === n}">${{ 'Points et sens': 'Points', 'Autre zone': 'Résultat' }[q] || q}</button>`).join('')}</div>${h}
  <div class="row">${n ? '<button data-a="prec">◀ Précédent</button>' : ''}${s === 'Autre zone' ? '' : `<button class="pri" data-a="suiv">${n < E.length - 1 ? 'Suivant ▶' : 'Terminer'}</button>`}</div>${n === 0 ? `<div class="row"><button class="del" data-a="rmop" data-i="${i}">${nu.m > 1 ? 'Enlever la zone ' + (nu.k + 1) : 'Enlever cette opération'}</button>${nu.m > 1 ? `<button class="del" data-a="rmu">Enlever les ${nu.m} zones</button>` : ''}</div>` : ''}</div>`;
}

const FLECHES_8 = ['→', '↗', '↑', '↖', '←', '↙', '↓', '↘'];
const flecheDuVecteur = (v, inv) => {
  const a = Math.atan2(inv ? -v.x : v.x, inv ? -v.z : v.z);
  return FLECHES_8[(Math.round(a / (Math.PI / 4)) + 8) % 8];
};
const nomDuSens = (o, c) =>
  c === 'h'
    ? OPERATIONS[o.k][2] === 'int'
      ? "Par l'axe"
      : OPERATIONS[o.k][2] === 'face'
        ? 'Par la face'
        : 'Par le haut'
    : c === 'c' || c === 'd'
      ? 'Par le côté'
      : 'En biais';

let curseurActif = 'a';
const memoireResiduel = {};
const opAGauche = o => OPS_AVEC_POINTS.includes(o.k) && estOutilAGauche(outilParId(o.tool));

// Zones de matière restante connues pour cette opération.
const residuelDe = o => {
  if (parcours && parcours.resi && parcours.resi[o.id]) memoireResiduel[o.id] = parcours.resi[o.id];
  return (OPS_AVEC_POINTS.includes(o.k) && memoireResiduel[o.id]) || [];
};

// Points possibles d'une opération, avec le départ (a) et l'arrivée (b) choisis.
const pointsDe = o => {
  const gl = opAGauche(o),
    Z = residuelDe(o),
    v = sommets(piece, contour, o, outilParId(o.tool), Z),
    f = (k, d) => {
      let i = -1;
      if (estCleResiduel(k)) {
        const z = zoneDeCle(k, Z);
        if (z) i = v.findIndex(q => presDe(q, k[2] === 'a' ? z.a : z.b));
      } else if (k) i = v.findIndex(q => q.k === k);
      return i < 0 ? d : i;
    };
  let a = f(o.pa, gl ? v.length - 1 : 0),
    b = f(o.pb, gl ? 0 : v.length - 1);
  if (gl && a < b) [a, b] = [b, a];
  return { v, a, b, gl, Z };
};

// Quand on change le sens d'un outil, départ et arrivée s'échangent.
const echangerDepartArrivee = o => {
  [o.pa, o.pb] = [o.pb || null, o.pa || null];
  o.da = o.db = null;
};
let zonesRouges = [];
let cleZonesRouges = '';

// Opération dont on règle les points sur le dessin (null sinon).
const operationAuCurseur = () => {
  const o =
    onglet === 'ops' && !contour.E.length
      ? piece.ops.find(o => o.id === opOuverte && OPS_AVEC_CURSEUR.includes(o.k))
      : null;
  if (!o || etapesOperation(o)[etapeOuverte] !== 'Points et sens') return null;
  const k = JSON.stringify([piece.dep, piece.el, piece.brut, o.k, outilParId(o.tool)]);
  if (k !== cleZonesRouges) {
    cleZonesRouges = k;
    zonesRouges = zonesInaccessibles(piece, contour, o, outilParId(o.tool));
  }
  return o;
};

// Écran « Points » : départ, arrivée, sens d'approche.
function htmlPoints(o, i) {
  if (contour.E.length) return "<p>Termine d'abord le profil.</p>";
  operationAuCurseur();
  const q = pointsDe(o);
  if (q.v.length < 2)
    return GORGES[o.k]
      ? "<p>Il n'y a pas de gorge de ce type sur le profil.</p>"
      : "<p>Le profil n'a pas de partie " +
          (OPERATIONS[o.k][2] === 'int' ? 'intérieure' : 'extérieure') +
          '.</p>';
  const ga = parcours && parcours.ops.find(x => x.o === o),
    D0 = curseurActif === 'a',
    cur = D0 ? 'da' : 'db',
    rv = q.b < q.a,
    p = q.v[D0 ? q.a : q.b],
    L = sensPossibles(o, p, curseurActif, rv, q.gl),
    now_ = L.includes(o[cur]) ? o[cur] : ga && ga.pts ? ga.pts[cur] : null,
    gor = GORGES[o.k],
    zR = q.Z.findIndex(z => presDe(z.a, q.v[q.gl ? q.b : q.a]) && presDe(z.b, q.v[q.gl ? q.a : q.b]));
  return `${
    o.k === 'rext' && !q.gl
      ? `<div class="g" style="margin-bottom:12px">${champListe(
          'ops.' + i + '.dir',
          'Sens de coupe',
          [
            ['l', '← vers le mandrin'],
            ['d', "↓ vers l'axe"],
          ],
          o.dir || 'l',
        )}</div>`
      : ''
  }${zonesRouges.length ? '<p style="color:var(--bad);font-weight:600">En rouge : la plaquette ne peut pas y aller.</p>' : ''}${q.Z.length ? `<div class="row" style="margin:0 0 10px"><button data-a="resid" aria-pressed="${zR >= 0}"><i class="dot" style="background:#ffe600;box-shadow:0 0 0 1.5px #10222a"></i>Usiner le résiduel${q.Z.length > 1 ? ` (${zR >= 0 ? zR + 1 + ' sur ' : ''}${q.Z.length})` : ''}</button></div>` : ''}<div class="seg"><button data-a="which" data-w="a" aria-pressed="${D0}"><i class="dot" style="background:#35c46a"></i>Départ</button><button data-a="which" data-w="b" aria-pressed="${!D0}"><i class="dot" style="background:#ff5a36"></i>Arrivée</button></div>
  <div class="step"><button data-a="pt" data-v="-1" aria-label="Point précédent">◀</button><b>X${nombreTexte(2 * p.x)} &nbsp; Z${p.z < -1e-6 ? nombreTexte(p.z) : '0'}</b><button data-a="pt" data-v="1" aria-label="Point suivant">▶</button></div>${D0 && ga && ga.pts && ga.pts.a && ga.pts.a.dep ? `<p style="margin:0 0 8px;text-align:center;font-weight:600">Entrée : X${nombreTexte(Math.round(200 * ga.pts.a.x) / 100)} &nbsp; Z${nombreTexte(Math.round(100 * ga.pts.a.z) / 100)}</p>` : ''}
  <p class="hint" style="margin-bottom:6px">${D0 ? "L'outil approche :" : "L'outil se dégage :"}</p><div class="dirs">${L.map(k => `<button data-a="dir" data-k="${cur}" data-v="${k}" aria-pressed="${now_ === k}"><b>${flecheDuVecteur(vecteurSens(o, p, curseurActif, k, q.gl), D0)}</b>${nomDuSens(o, k)}</button>`).join('')}</div>
  <div class="g" style="margin-top:12px">${D0 ? champNombre('ops.' + i + '.c.g', "Garde d'approche", 'mm', gor ? '0,5' : '2') : champNombre('ops.' + i + '.c.rs', "Dégagement à l'arrivée", 'mm', '0,2')}${o.k[0] === 'r' ? champNombre('ops.' + i + '.c.rp', 'Dégagement entre les passes', 'mm', '0,2') : ''}${estCleResiduel(o.pa) || estCleResiduel(o.pb) ? champNombre('ops.' + i + '.c.rcv', 'Recouvrement', 'mm', '0,5') : ''}</div>${o.pa || o.pb || o.da || o.db ? `<div class="row"><button data-a="ptraz">${gor ? 'Remettre toute la gorge' : 'Remettre tout le profil'}</button></div>` : ''}`;
}

// Opérations que le profil demande et qui ne sont pas dans la gamme.
const operationsManquantes = () =>
  contour.E.length || !contour.turn.length
    ? []
    : gammeAutomatique({ ...piece, ops: piece.ops.map(o => ({ ...o })) }, contour, outilsParPreference()).filter(o => !piece.ops.some(q => q.k === o.k));

const nomsManquants = () => operationsManquantes().map(o => OPERATIONS[o.k][0]);

// Programme que l'utilisateur a demandé à voir malgré une erreur de contrôle.
let codeForce = null;
const cleProgramme = () => (programme ? donnees.cur + '|' + programme.L.join('\n') : '');

// Vrai tant que le code ne doit pas être montré.
const codeBloque = () =>
  !controle || (controle.E.length > 0 && codeForce !== cleProgramme()) || alertesNonMontes().length > 0;
