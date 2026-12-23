// Tour Express - Pages
//
// Le contenu de chaque onglet, l'en-tête, le menu et les icônes.

const ONGLETS = [
  ['brut', 'Brut'],
  ['profil', 'Profil'],
  ['outils', 'Outils'],
  ['ops', 'Usinage'],
  ['sim', 'Simu.'],
  ['code', 'Code'],
];
let outilOuvert = false; // vrai quand la fiche d'un outil est ouverte
let menuOuvert = false;
let brutCreux = false; // « Creux » choisi alors que le Ø n'est pas encore tapé

// Icônes au trait, dessinées dans un carré de 24.
const TRACES = {
  brut: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9',
  profil: 'M3 19V8h6v3h6v3h4l2 2v3zM2 21.5h20',
  outils: 'M14.5 6.5a4 4 0 0 1 5-3.4L17 5.6l1.4 1.4 2.5-2.5a4 4 0 0 1-5.4 5L7 18a2 2 0 0 1-3-3z',
  ops: 'M12 3l9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5',
  sim: 'M7 4l12 8-12 8z',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  plus: 'M12 5v14M5 12h14',
  moins: 'M5 12h14',
  angles: 'M3 20v-7l4-4h5V6l3-3h6M4.5 5.5h3M6 4v3',
  fermer: 'M6 6l12 12M18 6L6 18',
  ordre: 'M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4',
  annuler: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-4',
  retablir: 'M16 5l4 4-4 4M20 9H10a5 5 0 0 0 0 10h4',
  menu: 'M12 5v.01M12 12v.01M12 19v.01',
  retour: 'M19 12H5M11 6l-6 6 6 6',
  chevron: 'M9 5l7 7-7 7',
  haut: 'M12 19V5M6 11l6-6 6 6',
  bas: 'M12 5v14M6 13l6 6 6-6',
  coche: 'M5 12.5l4.5 4.5L19 7.5',
  copier: 'M9 9h11v12H9zM5 15H4V3h11v2',
  exporter: 'M12 3v12M7 10l5 5 5-5M4 20h16',
  importer: 'M12 15V3M7 8l5-5 5 5M4 20h16',
  poubelle: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6',
  debut: 'M19 5L9 12l10 7zM5 5v14',
  finir: 'M5 5l10 7-10 7zM19 5v14',
  pause: 'M8 5v14M16 5v14',
  avant: 'M9 5l8 7-8 7',
  arriere: 'M15 5l-8 7 8 7',
  cotes: 'M3 5v14M21 5v14M3 12h18M7 9l-4 3 4 3M17 9l4 3-4 3',
  baguette: 'M4 20L15 9M13 7l4 4M18 3v4M16 5h4M20 12v3M18.5 13.5h3M9 3v3M7.5 4.5h3',
  maison: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  dossier: 'M3 6h6l2 2h10v11H3z',
  partager: 'M12 15V3M8 7l4-4 4 4M5 11v9h14v-9',
  reglages: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
  etoile: 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z',
  imprimer: 'M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z',
  loupe: 'M10 3a7 7 0 1 0 0 14 7 7 0 1 0 0-14M15.5 15.5 21 21',
  fleche: 'M4 12h15M13 6l6 6-6 6',
  A: 'M4 18A15 15 0 0 1 20 6',
  C: 'M4 20V11l7-7h9',
  R: 'M4 20v-6A10 10 0 0 1 14 4h6',
  T: 'M2 15l3.3-6 3.3 6L12 9l3.4 6 3.3-6 3.3 6',
  G: 'M2 7h6v10h8V7h6',
  N: 'M20 3v11l-3 4-5-4H3',
  P: 'M12 4l8 8-8 8-8-8z',
};
const icone = (nom, tour = 0) =>
  `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"${tour ? ` style="transform:rotate(${tour}deg)"` : ''}><path d="${TRACES[nom]}"/></svg>`;
const ETINCELLE =
  '<svg class="etincelle" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/><path d="M19 2l.9 2.6L22.5 5.5l-2.6.9L19 9l-.9-2.6-2.6-.9 2.6-.9z"/></svg>';

// ---------- en-tête, menu, habillage

function afficherEntete() {
  $('#lib').innerHTML = donnees.p
    .map(p => `<option value="${p.id}" ${p === piece ? 'selected' : ''}>${echapper(p.nom || 'Sans nom')}</option>`)
    .join('');
  $('#tabs').innerHTML = ONGLETS.map(
    ([id, nom]) =>
      `<button role="tab" data-tab="${id}" aria-selected="${id === onglet}">${icone(id)}<span>${nom}</span><i class="fait" hidden>${icone('coche')}</i></button>`,
  ).join('');
}

// Étapes terminées, pour les coches des onglets. Pendant un calcul, on garde la réponse d'avant.
let usinagePret = { id: null, bon: false, code: false };
function etapesFaites() {
  if (usinagePret.id !== piece.id || parcours || !piece.ops.length)
    usinagePret = {
      id: piece.id,
      bon: !!controle && !!piece.ops.length && !controle.E.length && !piece.ops.some(operationEnErreur),
      code: !!piece.ops.length && !codeBloque(),
    };
  return {
    brut: piece.brut.d > 0,
    profil: !contour.E.length && contour.turn.length > 0,
    outils: piece.ops.length ? piece.ops.every(o => outilParId(o.tool) && !outilParId(o.tool).nm) : outilsMontes().length > 0,
    ops: usinagePret.bon,
  };
}

// Où mène le bouton « Suivant » : [onglet, nom], ou null si l'étape n'est pas finie.
function etapeSuivante(faites) {
  switch (onglet) {
    case 'brut':
      return faites.brut ? ['profil', 'Profil'] : null;
    case 'profil':
      return faites.profil && !tousAngles ? ['ops', 'Usinage'] : null;
    case 'outils':
      return outilOuvert || nouvelOutil ? null : ['ops', 'Usinage'];
    case 'ops':
      return opOuverte || opFiche || ajoutOuvert || enRangement || !usinagePret.code ? null : ['sim', 'Simulation'];
    case 'sim':
      return usinagePret.code ? ['code', 'Code'] : null;
  }
  return null;
}

// Coches des onglets, bouton « Suivant », boutons posés sur le dessin.
function majEtapes() {
  const faites = etapesFaites(),
    suite = etapeSuivante(faites),
    S = $('#suite');
  document.querySelectorAll('#tabs [data-tab]').forEach(b => (b.lastElementChild.hidden = !faites[b.dataset.tab]));
  S.hidden = !suite;
  if (suite) {
    const t = `<button data-a="suite" data-v="${suite[0]}">Suivant : ${suite[1]}${icone('fleche')}</button>`;
    if (S.innerHTML !== t) S.innerHTML = t;
  }
  $('#outilsDessin').hidden = onglet !== 'profil';
  $('#undo').disabled = !historique.length;
  $('#redo').disabled = !annulations.length;
}

// Règle ce qui est visible selon l'onglet. Appelé avant chaque affichage de page.
function habiller() {
  document.body.dataset.onglet = onglet;
  document.body.classList.toggle('avec-dessin', dessinVisible());
  $('#ret').hidden = !(onglet === 'ops' && opOuverte);
  document.body.classList.toggle('fiche-ouverte', onglet === 'ops' && !!opFiche);
  majEtapes();
  garderEcranAllume();
  $('#cotes').setAttribute('aria-pressed', donnees.cotes !== false);
  const m = $('#menu');
  m.hidden = !menuOuvert;
  $('#ouvrirMenu').setAttribute('aria-expanded', menuOuvert);
  if (menuOuvert)
    m.innerHTML = `<button data-a="accueil">${icone('maison')}Accueil</button><button data-a="nouvelle">${icone('plus')}Nouvelle pièce</button><button data-a="charger">${icone('dossier')}Charger une pièce</button><hr>
<button data-a="copierPiece" data-id="${piece.id}">${icone('copier')}Copier cette pièce</button><button data-a="partager" data-id="${piece.id}">${icone('partager')}Partager cette pièce</button><hr>
<button data-a="parametres">${icone('reglages')}Paramètres</button>`;
}

// ---------- profil

const SENS_TOUCHE = { r: 0, dr: 45, d: 90, dl: 135, l: 180, ul: 225, u: 270, ur: 315 };
const NOMS_TOUCHES = { l: 'Vers le mandrin', r: 'Vers la pointe', ul: 'Biais haut gauche', ur: 'Biais haut droite', dl: 'Biais bas gauche', dr: 'Biais bas droite' };
const toucheProfil = (t, nom, fonction) =>
  `<button data-a="add" data-t="${t}" ${fonction ? 'class="f"' : ''} aria-label="${NOMS_TOUCHES[t] || nom}">${t in SENS_TOUCHE ? icone('fleche', SENS_TOUCHE[t]) : icone(t)}${fonction ? `<small>${nom}</small>` : ''}</button>`;

// Les quatre directions de tous les jours en grand, les cinq formes en dessous. « Plus » garde le reste ;
// l'appli se souvient s'il était ouvert.
function pageProfil() {
  const T = toucheProfil,
    plus = !!donnees.plusTouches;
  return `${bandeElements()}${htmlTrouOublie()}${tousAngles ? htmlTousAngles() : htmlElement()}
<div class="keys sens">${T('u', 'Monter', 1)}${T('d', 'Descendre', 1)}${T('l', 'Mandrin', 1)}${T('r', 'Pointe', 1)}</div>
<div class="keys">${T('C', 'Chanfrein', 1)}${T('R', 'Rayon', 1)}${T('T', 'Filetage', 1)}${T('G', 'Gorge', 1)}<button class="f" data-a="plusTouches" aria-expanded="${plus}">${icone(plus ? 'moins' : 'plus')}<small>${plus ? 'Moins' : 'Plus'}</small></button></div>
${plus ? `<div class="keys quatre">${T('ul', 'Biais', 1)}${T('ur', 'Biais', 1)}${T('dl', 'Biais', 1)}${T('dr', 'Biais', 1)}${T('A', 'Arc', 1)}${T('N', 'Piquage', 1)}${T('P', 'Point', 1)}<button class="f" data-a="ta" aria-pressed="${!!tousAngles}">${icone('angles')}<small>Angles</small></button></div>` : ''}
<p class="hint">Le trait s'ajoute après celui qui est choisi. Laisse une cote vide si elle n'est pas sur le plan : elle se calcule.</p>`;
}

// ---------- brut

// Réglages effacés par le dernier changement de matière, pour pouvoir revenir en arrière :
// { piece, mat, effacees: [{ id, nom, avant }] }.
let changementMatiere = null;
function htmlMatiereChangee() {
  const q = changementMatiere;
  if (!q || q.piece !== piece.id) return '';
  const noms = [...new Set(q.effacees.map(o => o.nom.toLowerCase()))].join(', ');
  return `<div class="manque"><b>Vitesses remises pour ${MATIERES[piece.brut.mat][0].toLowerCase()}</b><br><small>Les réglages tapés à la main sont effacés : ${noms}.</small>
${MATIERES[q.mat] ? `<button data-a="remettreMatiere">Revenir à ${MATIERES[q.mat][0].toLowerCase()}, avec mes réglages</button>` : ''}</div>`;
}

function pageBrut() {
  const creux = brutCreux || piece.brut.d0 > 0;
  return `<h2>${icone('brut')}Définition du brut</h2><div class="deux"><div class="el" id="schema">${schemaBrut()}</div>
<div class="el lignes"><label>Nom de la pièce<input type="text" id="nom" value="${echapper(piece.nom)}"></label>
${champListe('brut.mat', 'Matière', Object.entries(MATIERES).map(([a, b]) => [a, b[0]]))}
${htmlMatiereChangee()}${champNombre('brut.d', 'Ø du brut')}${champNombre('brut.lg', 'Longueur de barre', 'mm', 'facultatif')}
<div class="ligne"><span>Type</span><div class="seg"><button data-a="plein" aria-pressed="${!creux}">Plein</button><button data-a="creux" aria-pressed="${creux}">Creux</button></div></div>
${creux ? champNombre('brut.d0', 'Ø du trou') : ''}${champNombre('brut.sur', 'Surépaisseur de face')}${champNombre('brut.sortie', 'Sortie du mandrin')}
<div id="infosBrut">${infosBrut()}</div></div></div>
<p class="hint">Z0 est la face finie. La sortie se mesure de Z0 jusqu'aux mors. Les X sont au diamètre.</p>
${champCase('tronc', 'Tronçonner la pièce à la fin')}<div class="el lignes">
${champNombre('brut.rallonge', 'Usiner plus loin que la pièce', 'mm', 'auto')}
<div id="infosBout">${infosBout()}</div></div>`;
}

// ---------- outils

// Contour de la plaquette, pointe en [0, 0], arête de 40 : points [x vers le haut, z vers la droite].
function contourPlaquette(t) {
  const miroir = estOutilAGauche(t) ? -1 : 1;
  const angle = PLAQUETTES[t.plq][0],
    attaque = t.kr || PLAQUETTES[t.plq][1],
    a1 = ((180 - attaque) * Math.PI) / 180,
    a2 = a1 - (angle * Math.PI) / 180,
    forme = t.plq[0],
    dir = (a, l) => [Math.sin(a) * l, Math.cos(a) * l * miroir],
    u = dir(a1, 40),
    v = dir(a2, 40);
  let p;
  if (forme === 'T') p = [[0, 0], u, v];
  else if (forme === 'W') {
    const m = (a1 + a2) / 2,
      o = dir(m, 30);
    p = [0, 1, 2, 3, 4, 5].map(k => {
      const b = m + Math.PI + (k * Math.PI) / 3,
        r = k % 2 ? 19.6 : 30;
      return [o[0] + Math.sin(b) * r, o[1] + Math.cos(b) * r * miroir];
    });
  } else p = [[0, 0], u, [u[0] + v[0], u[1] + v[1]], v];
  return p;
}

// Dessin de l'outil : la vraie forme de la plaquette, orientée comme sur la machine
// (mandrin à gauche, pointe de la pièce à droite). W = taille en pixels.
function dessinOutil(t, W = 52) {
  const interieur = t.cote === 'int';
  const OR = '#d9961a',
    OR_CLAIR = '#f7ca52',
    BORD = '#7a4f00',
    ACIER = '#aeb9c7',
    NOIR = '#334155';
  // les points sont donnés en [x (vers le haut), z (vers la droite)], puis mis à l'échelle
  const cadrer = (formes, marge = 0.08) => {
    const P = formes.flatMap(f => f.p).map(([a, b]) => [b, interieur ? a : -a]);
    const x0 = Math.min(...P.map(p => p[0])),
      x1 = Math.max(...P.map(p => p[0])),
      y0 = Math.min(...P.map(p => p[1])),
      y1 = Math.max(...P.map(p => p[1])),
      k = (W * (1 - 2 * marge)) / Math.max(x1 - x0, y1 - y0),
      X = b => (W / 2 + (b - (x0 + x1) / 2) * k).toFixed(1),
      Y = a => (W / 2 + ((interieur ? a : -a) - (y0 + y1) / 2) * k).toFixed(1);
    return formes
      .map(f =>
        f.rond
          ? `<circle cx="${X(f.p[0][1])}" cy="${Y(f.p[0][0])}" r="${(f.rond * k).toFixed(1)}" fill="${f.c}" stroke="${BORD}" stroke-width="${W / 50}"/>`
          : `<path d="M${f.p.map(([a, b]) => X(b) + ' ' + Y(a)).join('L')}${f.ouvert ? '' : 'Z'}" fill="${f.ouvert ? 'none' : f.c}" stroke="${f.bord || f.c}" stroke-width="${((f.trait || 0) * W) / 50}" stroke-linejoin="round" stroke-linecap="round"/>`,
      )
      .join('');
  };
  const reduire = (p, c, q) => p.map(([a, b]) => [c[0] + (a - c[0]) * q, c[1] + (b - c[1]) * q]);
  let dessin;
  if (t.k === 'tour') {
    const p = contourPlaquette(t),
      forme = t.plq[0],
      angle = PLAQUETTES[t.plq][0];
    const c = [0, 1].map(j => p.reduce((s, q) => s + q[j], 0) / p.length),
      rond = angle < 40 ? 4 : forme === 'T' ? 6 : 8;
    dessin = cadrer([
      { p, c: OR, bord: BORD, trait: 3 },
      { p, c: OR, bord: OR, trait: 1 },
      { p: reduire(p, c, 0.74), c: OR_CLAIR, bord: OR_CLAIR, trait: 1.5 },
      { p: [c], rond, c: '#fff' },
    ]);
  } else if (t.k === 'gorge') {
    const face = t.cote === 'face',
      [ga, dr] = coinsCoupe(t, 14),
      g = [[ga, -7], [dr, 7], [14, 6], [14, 9], [46, 9], [46, -9], [14, -9], [14, -6]],
      tourner = p => (face ? p.map(([a, b]) => [b, a]) : p);
    dessin = cadrer([
      { p: tourner(g), c: OR, bord: BORD, trait: 1.6 },
      { p: tourner([[ga + 2, -4.5], [dr + 2, 4.5], [12, 4], [12, -4]]), c: OR_CLAIR },
      { p: tourner([[32, 0]]), rond: 4, c: '#fff' },
    ]);
  } else if (t.k === 'filet') {
    const p = [[0, 0], [38, 22], [38, -22]];
    dessin = cadrer([
      { p, c: OR, bord: BORD, trait: 3 },
      { p, c: OR, bord: OR, trait: 1 },
      { p: reduire(p, [25, 0], 0.6), c: OR_CLAIR },
      { p: [[27, 0]], rond: 5, c: '#fff' },
    ]);
  } else if (t.k === 'degag') {
    const q = [[0, -5], [0, 5], [16, 5], [16, 10], [44, 10], [44, -10], [16, -10], [16, -5]].map(([a, b]) => [(a + b) * 0.707, (a - b) * 0.707]);
    dessin = cadrer([
      { p: q, c: OR, bord: BORD, trait: 1.6 },
      { p: [[21, 21]], rond: 4, c: '#fff' },
    ]);
  } else {
    const pointe = t.ft === 'plaq' || t.ft === 'ale' || t.ft === 'tar' ? 2 : 11 / Math.tan((Math.max(30, t.pt || 118) * Math.PI) / 360),
      corps = [[0, 0], [11, pointe], [11, 62], [-11, 62], [-11, pointe]],
      formes = [{ p: corps, c: ACIER, bord: NOIR, trait: 1.4 }];
    for (let k = 0; k < (t.ft === 'tar' ? 6 : 3); k++) {
      const z = t.ft === 'tar' ? 7 + k * 6 : 14 + k * 14;
      formes.push({ p: [[-11, z], [11, z + (t.ft === 'tar' ? 2 : 11)]], ouvert: true, bord: NOIR, trait: 1.4 });
    }
    if (t.ft === 'plaq') formes.push({ p: [[1, 1], [10, 1], [10, 9], [1, 9]], c: OR, bord: BORD, trait: 1 });
    dessin = cadrer(formes);
  }
  return `<svg class="ico" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}" aria-hidden="true">${dessin}</svg>`;
}

// Une ligne de la liste d'outils (écran Outils et choix de l'outil d'une opération).
const ligneOutil = (t, action, v, choisi) =>
  `<button class="out" data-a="${action}" data-v="${t.id}" aria-pressed="${choisi}"><b>${t.nm ? '–' : 'T' + t.t}</b>${dessinOutil(t)}<span>${echapper(t.nom)}<small>${echapper(descriptionOutil(t))}</small></span>${icone(action === 'tool' ? (choisi ? 'coche' : 'chevron') : 'chevron')}</button>`;

function pageOutils() {
  outilChoisi = Math.max(0, Math.min(outilChoisi, donnees.t.length - 1));
  const t = donnees.t[outilChoisi];
  if (nouvelOutil) return pageNouvelOutil();
  if (outilOuvert && t) return ficheOutil(t);
  const liste = L => L.map(x => ligneOutil(x, 'selt', 0, false)).join('') || '<p>Aucun outil</p>';
  return `<div class="titre"><h2>${icone('outils')}Outils</h2><button data-a="fiche">${icone('imprimer')}Fiche</button></div>${htmlOutilsChanges()}<h3>Sur la tourelle</h3>${liste(outilsMontes())}<h3>Non montés</h3>${liste(outilsNonMontes())}
<div class="row"><button class="pri" data-a="addt">${icone('plus')}Ajouter un outil</button></div><p class="hint">La liste sert pour toutes tes pièces.</p>`;
}

function ficheOutil(t) {
  const k = '@t.' + outilChoisi,
    plongee = t.k === 'tour' ? Math.max(0, anglePlongee(t) - (t.marge ?? 2)) : 0;
  const montageHtml =
    montage && montage.id === t.id
      ? htmlMontage()
      : `<div class="row">${t.nm ? `<button class="pri" data-a="mon" data-id="${t.id}">Monter</button>` : `<button data-a="mon" data-id="${t.id}">Changer de poste</button><button data-a="dem">Démonter</button>`}</div>`;
  const champs = [
    `<label>Nom<input type="text" data-x="${k}.nom" value="${echapper(t.nom)}"></label>`,
    t.k === 'foret' ? '' : `<label>Plaquette<input type="text" data-x="${k}.ref" ${SAISIE_REF} value="${echapper(t.ref)}" placeholder="DNMG 15 06 08"></label>`,
    `<label>Porte-outil<input type="text" data-x="${k}.porte" ${SAISIE_REF} value="${echapper(t.porte)}" placeholder="${t.k === 'tour' ? 'PDJNR 2525 M15' : 'référence, facultatif'}"></label>`,
    champListe(k + '.k', 'Type', [['tour', 'Plaquette'], ['gorge', 'Gorge, tronçonnage'], ['filet', 'Filetage'], ['foret', 'Perçage'], ['degag', 'Dégagement 45°']]),
    t.k !== 'foret' ? champListe(k + '.cote', 'Travail', [['ext', 'Extérieur'], ['int', 'Intérieur'], ...(t.k === 'gorge' ? [['face', 'Face']] : [])]) : '',
    t.nm ? '' : champNombre(k + '.d', 'Correcteur', ''),
    champListe(k + '.m', 'Sens de broche', [[3, 'M3'], [4, 'M4']]),
  ];
  if (t.k === 'tour')
    champs.push(
      champListe(k + '.plq', 'Forme de plaquette', Object.keys(PLAQUETTES).map(p => [p, p + ' (' + PLAQUETTES[p][0] + '°)'])),
      champNombre(k + '.kr', "Angle d'attaque", '°', nombreTexte(PLAQUETTES[t.plq][1])),
      champNombre(k + '.r', 'Rayon de bec'),
      champNombre(k + '.la', "Longueur d'arête", 'mm', '12'),
      champNombre(k + '.marge', 'Marge de plongée', '°'),
      t.cote === 'int' ? champNombre(k + '.dmin', 'Ø mini de la barre', 'mm', 'pas de contrôle') : '',
    );
  if (t.k === 'gorge' || t.k === 'degag') champs.push(champNombre(k + '.w', 'Largeur'));
  if (t.k === 'gorge') champs.push(champNombre(k + '.prof', 'Profondeur maxi', 'mm', 'pas de contrôle'));
  if (t.k === 'gorge' && t.cote !== 'face') {
    champs.push(champNombre(k + '.ang', 'Angle de coupe', '°', '0 = droit'));
    if (t.ang > 0) champs.push(champListe(k + '.pointe', 'Pointe la plus longue', [['p', 'Côté pièce'], ['b', 'Côté barre']], t.pointe || 'p'));
  }
  if (t.k === 'foret')
    champs.push(
      champListe(k + '.ft', 'Genre', Object.entries(FORETS).map(([a, b]) => [a, b[0]])),
      champNombre(k + '.dia', 'Ø'),
      t.ft === 'tar' ? champNombre(k + '.pas', 'Pas') : champNombre(k + '.pt', 'Angle de pointe', '°'),
    );
  const faits =
    t.k === 'tour'
      ? [['Angle de plaquette', PLAQUETTES[t.plq][0] + '°'], ['Attaque', nombreTexte(t.kr || PLAQUETTES[t.plq][1]) + '°'], ['Plongée maxi', nombreTexte(plongee) + '°'], ['Position de bec', positionBec(t)]]
      : t.k === 'gorge'
        ? [['Point piloté', t.cote === 'face' ? 'bec côté axe' : 'bec côté mandrin']]
        : [];
  return `<button class="retour" data-a="outils-liste">${icone('retour')}Outils</button>
<div class="el"><div class="tete-outil">${dessinOutil(t, 108)}<div><h2>${t.nm ? '' : 'T' + t.t + ' '}${echapper(t.nom)}</h2><dl>${faits.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div></div>${montageHtml}</div>
${t.k === 'tour' ? `<h3>Orientation</h3><div class="seg">${[['d', 180, 'Vers le mandrin'], ['g', 0, 'Vers la pointe']].map(([v, tour, l]) => `<button data-a="sens" data-v="${v}" aria-pressed="${(estOutilAGauche(t) ? 'g' : 'd') === v}">${icone('fleche', tour)}${l}</button>`).join('')}</div>` : ''}
<div id="lectureFiche">${htmlLectureFiche(t)}</div>
<div class="el lignes">${champs.join('')}</div>${t.k === 'foret' && t.ft === 'carb' ? champCase(k + '.arr', 'Arrosage par le centre') : ''}
<div class="row"><button class="del" data-a="rmt">${icone('poubelle')}Supprimer cet outil</button></div>`;
}

// ---------- usinage

// Ce que fait un usinage, en une ligne.
function descriptionUsinage(o) {
  if (contour.E.length || !contour.turn.length) return '';
  const n = nombreTexte,
    b = piece.brut,
    outil = outilParId(o.tool),
    ext = porteesCylindriques(contour, 'ext').map(q => 2 * q.x),
    int = porteesCylindriques(contour, 'int').map(q => 2 * q.x),
    pluriel = (k, mot) => k + ' ' + mot + (k > 1 ? 's' : ''),
    filets = cote => contour.T.filter(t => (t.sd === 'int') === (cote === 'int')).map(t => 'M' + n(2 * t.x) + ' × ' + n(t.p)).join(', ');
  switch (o.k) {
    case 'face':
      return 'Mise à longueur' + (b.sur > 0 ? ' · ' + n(b.sur) + ' mm' : '');
    case 'perc':
      return outil ? FORETS[outil.ft][0] + ' Ø' + n(outil.dia) : '';
    case 'rext':
      return ext.length ? `Ø${n(b.d)} → Ø${n(Math.min(...ext))}` : '';
    case 'rint':
      return int.length ? `Jusqu'à Ø${n(Math.max(...int))}` : '';
    case 'fext':
    case 'fint':
      return 'Profil complet';
    case 'gext':
    case 'gint':
    case 'gface': {
      const G = contour.G.filter(g => g.sd === GORGES[o.k]);
      return G.length ? pluriel(G.length, 'gorge') + ' · largeur ' + [...new Set(G.map(g => n(g.w)))].join(', ') : '';
    }
    case 'neck':
    case 'ninn':
      return pluriel(contour.N.filter(q => (q.sd === 'int') === (o.k === 'ninn')).length, 'dégagement');
    case 'text':
      return filets('ext');
    case 'tint':
      return filets('int');
    case 'dext': {
      const g = parcours && parcours.ops.find(x => x.o === o);
      return g && g.zones ? 'Brut restant ' + g.zones.map(z => 'Z' + n(Math.round(z.droite * 10) / 10) + ' à Z' + n(Math.round(z.gauche * 10) / 10)).join(', ') : 'Brut restant derrière un épaulement';
    }
    case 'tronc':
      return 'Coupe à Z-' + n(Math.max(...contour.raw.flatMap(s => [-s.p0.z, -s.p1.z])));
  }
  return '';
}

// Nom d'une opération à l'écran. Avec un outil à gauche, elle travaille derrière un épaulement.
const nomUsinage = o => OPERATIONS[o.k][0].replace(/ (extérieure|intérieure)$/, (tout, cote) => (opAGauche(o) ? ' arrière' + (cote === 'intérieure' ? ' intérieure' : '') : tout));

// Ce que fait une opération : sa zone si elle est limitée, sinon une description.
const detailUsinage = (o, seule) =>
  [((o.pa || o.pb) && texteDepartArrivee(o)) || (seule ? descriptionUsinage(o) : texteDepartArrivee(o)), texteTravailGorge(o)].filter(Boolean).join(' · ');

// Nom d'une opération du parcours, comme dans Usinage : « Ébauche arrière (zone 2) ».
const nomParcours = x => enClair(x.lib).replace(OPERATIONS[x.o.k][0], nomUsinage(x.o));

const texteOutil = t => (t ? (t.nm ? 'Non monté : ' : 'T' + t.t + ' ') + echapper(t.nom) : 'Aucun outil');

// Une ligne de la gamme : numéro, outil, nom, temps. On la touche pour ouvrir ses réglages.
function ligneUsinage(u, i, U) {
  const o = u.ops[0],
    t = outilParId(o.tool),
    plusieurs = u.ops.length > 1,
    erreur = u.ops.some(operationEnErreur),
    fait = !erreur && controle && u.ops.every(q => parcours.ops.some(x => x.o === q)),
    detail = plusieurs ? u.ops.length + ' zones' : detailUsinage(o, true);
  return `<div class="op ${erreur ? 'faux' : fait ? 'bon' : ''}"><div class="op-ligne"><button class="lig" data-a="opn" data-id="${o.id}"><b class="num">${i + 1}</b>${t && !enRangement ? dessinOutil(t, 38) : ''}<span><b>${nomUsinage(o)}</b><small class="${!t || t.nm ? 'mal' : ''}">${texteOutil(t)}${detail ? ' · ' + detail : ''}</small></span>${
    enRangement ? '' : erreur ? '<i class="etat mauvais" role="img" aria-label="À corriger">!</i>' : `<i class="temps">${fait ? tempsUsinage(u) : '…'}</i>`
  }</button>${enRangement ? `<button class="carre" data-a="up" data-i="${i}" aria-label="Monter" ${i ? '' : 'disabled'}>${icone('haut')}</button><button class="carre" data-a="dn" data-i="${i}" aria-label="Descendre" ${i < U.length - 1 ? '' : 'disabled'}>${icone('bas')}</button>` : ''}</div>
${plusieurs && !enRangement ? `<div class="sops">${u.ops.map((q, j) => `<button data-a="opn" data-id="${q.id}" class="${operationEnErreur(q) ? 'bad' : ''}"><b>Zone ${j + 1}</b><span>${detailUsinage(q)}</span></button>`).join('')}</div>` : ''}</div>`;
}

// Fiche rapide d'une opération : elle monte du bas, avec l'outil et les deux ou trois réglages
// qu'on change le plus souvent. « Plus de réglages » ouvre l'assistant complet.
const REGLAGES_RAPIDES = ['vc', 'f', 'ap', 'pas'];
function htmlFicheOperation(o, i) {
  const nu = numeroOperation(piece.ops, o),
    t = outilParId(o.tool),
    d = conditionsParDefaut(piece, o, t),
    k = 'ops.' + i,
    neuve = ficheNeuve,
    filetage = o.k === 'text' || o.k === 'tint',
    champs = REGLAGES_RAPIDES.filter(c => c in d && !(o.tr === 'fin' && c === 'pas') && !(filetage && c === 'ap')).map(c =>
      champGrand(k + '.c.' + c, LIBELLES_CONDITIONS[c][0], LIBELLES_CONDITIONS[c][1], nombreTexte(d[c])),
    );
  ficheNeuve = false;
  if (filetage) champs.push(champGrand(k + '.c.np', 'Nombre de passes', 'vide : calculé', passesFiletage(o) ? String(passesFiletage(o).n) : ''), textePasses(o));
  if (o.k === 'tronc') champs.push(champGrand(k + '.c.nf', 'Broche à la chute', 'tr/min, 0 : ne pas ralentir', String(CHUTE.broche)));
  if (o.k === 'perc')
    champs.unshift(champGrand(k + '.prof', 'Profondeur', 'mm', indiceProfondeur(o)));
  const erreurs = [...new Set(listeMessages.filter(m => m.er && m.op === o.id).map(m => enClair(m.m)))];
  return `<div class="voile ${neuve ? 'neuve' : ''}"><button class="voile-fond" data-a="finFiche" aria-label="Fermer la fiche"></button><div class="feuille" role="dialog" aria-label="Réglages de l'opération">
<div class="feuille-tete"><div><h2>${nu.n}. ${nomUsinage(o)}${nu.m > 1 ? ', zone ' + (piece.ops.filter(q => q.u && q.u === o.u).indexOf(o) + 1) : ''}</h2><small>${detailUsinage(o, true)}</small></div><button class="carre" data-a="finFiche" aria-label="Fermer">${icone('fermer')}</button></div>
${erreurs.map(m => `<p class="mal">${echapper(m)}</p>`).join('')}
<div class="feuille-outil">${t ? dessinOutil(t, 44) : ''}<b class="${!t || t.nm ? 'mal' : ''}">${texteOutil(t)}</b><button data-a="detail" data-v="Outil">Changer</button></div>
${champs.join('')}<p class="hint">En gris : valeur automatique.</p>
<div class="feuille-liens"><button data-a="detail" data-v="Conditions">+ Plus de réglages</button><button class="del" data-a="oterOp" data-i="${i}">${confirmation ? 'Confirmer' : 'Enlever'}</button></div>
<div class="feuille-bas"><button data-a="voirOp" data-id="${o.id}" ${controle && parcours.ops.some(x => x.o === o) ? '' : 'disabled'}>Voir en simulation</button><button class="pri" data-a="finFiche">C'est bon</button></div></div></div>`;
}

const FAMILLES = [
  ['Tournage', ['face', 'rext', 'rint', 'fext', 'fint']],
  ['Perçage', ['perc']],
  ['Gorges et dégagements', ['gext', 'gint', 'gface', 'neck', 'ninn', 'dext']],
  ['Filetage', ['text', 'tint']],
  ['Fin', ['tronc']],
];
function pageUsinage() {
  const i = piece.ops.findIndex(o => o.id === opOuverte);
  if (i >= 0) return htmlAssistant(piece.ops[i], i);
  if (ajoutOuvert)
    return `<button class="retour" data-a="noaj">${icone('retour')}Usinage</button><h2>Ajouter une opération</h2>${FAMILLES.map(([n, k]) => `<h3>${n}</h3><div class="types">${k.map(q => `<button data-a="type" data-k="${q}">${OPERATIONS[q][0]}</button>`).join('')}</div>`).join('')}`;
  const pret = !contour.E.length && contour.turn.length > 0,
    avis = htmlOutilsChanges() + htmlTrouOublie() + htmlTravail() + htmlBilan();
  if (!pret && !piece.ops.length)
    return `<div class="depart-usinage"><h2>Usinage</h2><p>Il faut d'abord un profil complet.</p><button class="pri grand" data-a="suite" data-v="profil">Aller au profil</button></div>`;
  if (!piece.ops.length)
    return `${avis}<div class="depart-usinage"><h2>Comment on l'usine ?</h2><p>L'appli choisit les opérations et les outils de ta tourelle. Tu peux tout changer après.</p>
<button class="pri grand auto" data-a="auto" ${travail ? 'disabled' : ''}>${ETINCELLE}Automatique</button><button class="grand" data-a="aj">Choisir moi-même</button></div>`;
  const U = regrouperEnUnites(piece.ops),
    manquants = nomsManquants(),
    fiche = piece.ops.findIndex(o => o.id === opFiche),
    total = controle ? dureeTexte(controle.tm.reduce((a, b) => a + b[0] + b[1], 0)) : '';
  return `<div class="titre"><h2>${U.length} opération${U.length > 1 ? 's' : ''}</h2><b id="tempsTotal">${total}</b></div>
<div class="trois"><button class="pri" data-a="auto" ${pret && !travail ? '' : 'disabled'}>Automatique</button><button data-a="optimiser" ${travail || codeBloque() || controle.E.length ? 'disabled' : ''}>Optimiser</button><button data-a="ranger" aria-pressed="${enRangement}">${enRangement ? 'Terminé' : "Changer l'ordre"}</button></div>
${!pret ? '<p class="mal">Termine d\'abord le profil.</p>' : manquants.length ? `<p class="alerte">Pas encore prévu : ${manquants.join(', ').toLowerCase()}.</p>` : ''}
${avis}
<div class="gamme">${U.map(ligneUsinage).join('')}<button class="ajouter" data-a="aj">${icone('plus')}Ajouter une opération</button></div>
${champCase('vite', 'Rouler plus vite à vide')}<p class="hint">Même trajectoire, vitesse plus grande seulement là où l'outil est loin de la matière.</p>
<div class="row"><button class="del" data-a="vide">${confirmation && !opFiche ? 'Confirmer : vider la gamme' : 'Vider la gamme'}</button></div>${fiche >= 0 ? htmlFicheOperation(piece.ops[fiche], fiche) : ''}`;
}

// ---------- simulation

// Temps écoulé au mouvement n, avec le même calcul que le contrôle (sans les changements d'outil).
function tempsEcoule(n, part) {
  if (!controle.cumul) {
    let total = 0;
    controle.cumul = [0];
    for (const m of controle.mv) {
      const o = parcours.ops[m.n],
        L = longueur(soustraire(m.b, m.a));
      if (m.k === 'dw') total += m.dur;
      else if (m.k === 'rap') total += (L / 15000) * 60;
      else {
        const r = Math.max(0.5, Math.abs((m.x0 + m.x1) / 2)),
          tours = o.rpm ? o.n0 : Math.min(o.nmax, (o.c.vc * 1000) / Math.PI / 2 / r);
        total += (((m.k === 'tap' ? 2 : 1) * L) / Math.max(1e-6, (m.f || 0.1) * tours)) * 60;
      }
      controle.cumul.push(total);
    }
  }
  const c = controle.cumul;
  return c[n] + (n + 1 < c.length ? (c[n + 1] - c[n]) * part : 0);
}
const montre = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// Bouton des écrans vides : pas de cul-de-sac.
const versUsinage = () => (parcours && !parcours.E.length && piece.ops.length && !controle ? '' : '<button class="pri grand" data-a="suite" data-v="ops">Aller à Usinage</button>');

function pageSimulation() {
  if (!controle)
    return `<h2>${icone('sim')}Simulation</h2><p>${!piece.ops.length ? "Choisis d'abord comment usiner la pièce." : parcours && !parcours.E.length ? 'Calcul en cours…' : "Corrige d'abord les points signalés."}</p>${versUsinage()}`;
  return `<div class="lecteur"><input type="range" id="rg" min="0" max="${controle.mv.length}" value="${rangMouvement}" aria-label="Avancement">
<div class="commandes"><button data-a="debut" aria-label="Revenir au début">${icone('debut')}</button><button data-a="st" data-v="-1" aria-label="Pas arrière">${icone('arriere')}</button><button class="pri" data-a="play" id="pl" aria-label="Lecture">${icone('sim')}</button><button data-a="st" data-v="1" aria-label="Pas avant">${icone('avant')}</button><button data-a="toutfini" aria-label="Aller à la fin">${icone('finir')}</button></div>
<div class="horloge"><span id="tps"></span><div class="seg">${VITESSES.map(v => `<button data-a="vit" data-v="${v}" aria-pressed="${(donnees.vit || 1) === v}">×${nombreTexte(v)}</button>`).join('')}</div></div></div>
<div id="now"></div><h3>Temps par opération</h3><ul class="ops">${parcours.ops.map((o, i) => `<li><button data-a="go" data-v="${i}"><span>${o.num.n}. ${nomParcours(o)}</span><span>${dureeTexte(controle.tm[i][0] + controle.tm[i][1])}</span></button></li>`).join('')}</ul>
<p><b>Total : ${dureeTexte(controle.tm.reduce((a, b) => a + b[0] + b[1], 0))}</b>, sans les changements d'outil.</p>`;
}

function afficherAvancement() {
  const n = $('#now');
  if (!n || !controle) return;
  const m = mouvementCourant();
  n.textContent = m ? nomParcours(parcours.ops[m.n]) + ' | ' + programme.L[m.i] : 'Départ : brut';
  $('#rg').value = rangMouvement;
  $('#tps').textContent = montre(tempsEcoule(rangMouvement, fraction)) + ' / ' + montre(tempsEcoule(controle.mv.length, 0));
  const b = $('#pl');
  if (b.dataset.etat !== String(enLecture)) {
    b.dataset.etat = enLecture;
    b.innerHTML = icone(enLecture ? 'pause' : 'sim');
    b.setAttribute('aria-label', enLecture ? 'Pause' : 'Lecture');
  }
}

// ---------- code

// Ce que l'appli ne peut pas savoir : à regarder avant de lancer, outil par outil.
function htmlAVerifier() {
  const L = [],
    vus = new Set(),
    trou = Math.max(piece.brut.d0 || 0, ...parcours.ops.filter(x => x.hole).map(x => 2 * x.hole.r));
  for (const x of parcours.ops) {
    const t = x.t,
      une = (cle, texte) => {
        if (!vus.has(t.id + cle)) L.push(`<li><b>T${t.t}</b> : ${texte}</li>`);
        vus.add(t.id + cle);
      };
    if (x.M.some(m => m.comp)) une('bec', `mets le rayon ${nombreTexte(t.r)} et la position de bec ${positionBec(t)} dans le correcteur ${t.d}. Le programme utilise G41 / G42.`);
    if (t.k === 'tour' && t.cote === 'int' && !(t.dmin > 0) && trou > 0) une('barre', `ta barre passe dans le trou de Ø${nombreTexte(trou)} ?`);
    if (x.descente && !(t.prof > 0)) une('lame', `la lame doit descendre de ${nombreTexte(Math.round(x.descente * 10) / 10)} mm.`);
  }
  const g53 = MACHINE.mode === 'g53' && estNombre(MACHINE.x) && estNombre(MACHINE.z);
  if (!g53 && (donnees.post === 'haas' || donnees.post === 'fanuc')) L.push('<li>Dégage la tourelle : le premier changement d\'outil se fait là où elle se trouve.</li>');
  return `<div class="el averifier"><h3>À vérifier avant de lancer</h3><ul>${L.join('')}</ul></div>`;
}

// Deux pièces avec le même numéro : la seconde écraserait la première dans la machine.
function htmlMemeNumero() {
  const autre = donnees.p.find(p => p !== piece && +p.no === +piece.no);
  return autre && (donnees.post === 'haas' || donnees.post === 'fanuc') ? `<p class="alerte">Même numéro que « ${echapper(autre.nom || 'Sans nom')} » : un programme peut écraser l'autre dans la machine.</p>` : '';
}

function pageCode() {
  const attente = !piece.ops.length
    ? "Choisis d'abord comment usiner la pièce."
    : parcours && !parcours.E.length && !controle
      ? 'Calcul en cours…'
      : 'Le code sera disponible quand les points signalés en rouge seront corrigés.';
  const code = codeBloque()
    ? `<p>${attente}</p>${versUsinage()}${controle && controle.E.length && !alertesNonMontes().length ? '<button class="del large" data-a="force">Sortir le code quand même</button>' : ''}`
    : `${programme.warn.length ? `<div class="el avert"><ul>${programme.warn.map(w => `<li>${echapper(w)}</li>`).join('')}</ul></div>` : ''}
<div class="row"><button data-a="copy" id="cp">Copier le code</button><button class="pri" data-a="dl">${icone('exporter')}Exporter</button></div>
<p class="hint">${programme.L.length} lignes. À relire, puis à passer à vide en bloc à bloc avant d'usiner.</p>${htmlAVerifier()}<pre id="pre">${programme.L.map(l => `<div class="${l[0] === '(' ? 'c' : ''}">${echapper(l)}</div>`).join('')}</pre>`;
  return `<h2>${icone('code')}Programme</h2>${htmlOutilsChanges()}<div class="deux code"><div><div class="el lignes">${champListe('@post', 'Commande', Object.entries(COMMANDES))}${champNombre('no', 'N° de programme', '', '1')}${champNombre('nmax', 'Broche maxi', 'tr/min', '3000')}</div>${htmlMemeNumero()}
<details><summary>Réglages de sortie</summary><div class="el lignes">${champListe('corr', 'Rayon de bec en finition', [['g42', 'G41 / G42 machine'], ['calc', 'Calculé dans les points']], piece.corr || 'g42')}${champListe('arc', 'Écriture des arcs', [['', 'selon la commande'], ['r', 'avec R'], ['ik', 'avec I et K']])}
${donnees.post === 'siem' ? `<label>Ligne de retrait<input type="text" data-x="retS" value="${echapper(piece.retS || 'G0G53X340D0M4=5M1=9')}"></label>` : (MACHINE.mode === 'g53' ? '' : champNombre('degX', 'Dégagement X (Ø)', 'mm', nombreTexte(MACHINE.x ?? 200)) + champNombre('degZ', 'Dégagement Z', 'mm', nombreTexte(MACHINE.z ?? 100)))}</div>
${donnees.post === 'iso' ? `<label class="ck"><input type="checkbox" id="isoF" ${piece.isoF !== false ? 'checked' : ''}>Écrire les avances F</label>` : ''}</details></div><div>${code}</div></div>`;
}

// La liste des écrans (PAGES) est dans 11_fiche.js, le dernier fichier d'écrans chargé.

// ---------- boutons propres à cette interface (les autres sont dans interface.js)

document.addEventListener('click', e => {
  const b = e.target.closest('button'),
    a = b && b.dataset.a;
  if (a === 'menu') {
    menuOuvert = !menuOuvert;
    confirmation = false;
    habiller();
    return;
  }
  // le menu se ferme dès qu'on touche ailleurs
  if (menuOuvert) {
    menuOuvert = false;
    $('#menu').hidden = true;
    $('#ouvrirMenu').setAttribute('aria-expanded', false);
  }
  if (a === 'plein') {
    brutCreux = false;
    piece.brut.d0 = null;
    toutAfficher();
  } else if (a === 'creux') {
    brutCreux = true;
    afficherPage();
    const f = document.querySelector('[data-n="brut.d0"]');
    if (f) f.focus();
  } else if (a === 'cotes') {
    donnees.cotes = donnees.cotes === false;
    sauvegarder();
    habiller();
    dessiner();
  } else if (a === 'outils-liste') {
    outilOuvert = false;
    montage = null;
    afficherPage();
    remonter();
  } else if (a === 'debut' || a === 'toutfini') {
    enLecture = false;
    fraction = 0;
    rangMouvement = a === 'debut' ? 0 : controle.mv.length;
    dessiner();
    afficherAvancement();
  }
});
