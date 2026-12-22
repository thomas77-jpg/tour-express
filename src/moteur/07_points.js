// Tour Express - Points de départ et d'arrivée
//
// Les sommets du profil où une opération peut commencer ou finir, les sens d'approche,
// et les zones de matière restante (« résiduel »).

// Opérations de gorge et le côté qu'elles usinent.
const GORGES = { gext: 'ext', gint: 'int', gface: 'face' };

// Repère d'une gorge : origine, sens le long de la gorge, sens vers le fond, angles.
function geometrieGorge(gorge) {
  const deFace = gorge.sd === 'face',
    retournee = deFace ? gorge.t.x < 0 : gorge.t.z < 0,
    coins = retournee ? [gorge.c[3], gorge.c[2], gorge.c[1], gorge.c[0]] : gorge.c,
    tailleCoin = q => (coins[q] ? coins[q].v : 0),
    origine = retournee ? ajouter(gorge.o, gorge.t, gorge.w) : gorge.o,
    sens = retournee ? { x: -gorge.t.x, z: -gorge.t.z } : gorge.t;
  return {
    face: deFace,
    flip: retournee,
    cc: coins,
    cv: tailleCoin,
    base: origine,
    u: sens,
    at: (a, d) => ajouter(ajouter(origine, sens, a), gorge.n, d),
    up: { x: -gorge.n.x, z: -gorge.n.z },
  };
}

// 8 reperes d'une gorge : bord, flanc, fond, fond, flanc, bord
// 8 repères d'une gorge pour un outil de largeur w : bord, flanc, fond, fond, flanc, bord.
const reperesGorge = (gorge, geo, largeurOutil) => [
  [-geo.cv(0), 0],
  [0, geo.cv(0)],
  [0, gorge.d - geo.cv(1)],
  [geo.cv(1), gorge.d],
  [gorge.w - largeurOutil - geo.cv(2), gorge.d],
  [gorge.w - largeurOutil, gorge.d - geo.cv(2)],
  [gorge.w - largeurOutil, geo.cv(3)],
  [gorge.w - largeurOutil + geo.cv(3), 0],
];

// Points de départ et d'arrivée possibles dans les gorges du côté de l'opération.
function sommetsGorges(piece, contour, operation) {
  const liste = [];
  for (const g of contour.G.filter(g => g.sd === GORGES[operation.k])) {
    const q = geometrieGorge(g),
      R = reperesGorge(g, q, 0),
      L = [];
    R.forEach(([a, d], n) => {
      const p = q.at(a, d),
        l = L[L.length - 1];
      if (l && longueur(soustraire(l, p)) < 1e-6) l.n.push(n);
      else
        L.push({
          k: 'G' + ((piece.el[g.i] && piece.el[g.i].id) || g.i) + ':' + n,
          x: p.x,
          z: p.z,
          n: [n],
          g,
          up: q.up,
          inn: n < 3 ? q.u : n > 4 ? { x: -q.u.x, z: -q.u.z } : null,
        });
    });
    if (q.flip) L.reverse();
    liste.push(...L);
  }
  return operation.k === 'gint' ? liste.reverse() : liste;
}

// vecteur du point vers l'endroit d'ou vient / ou va l'outil
// Direction d'approche (ou de dégagement) d'un sens choisi : h = par le haut, c/d = par le côté,
// b = en biais, e/g = en biais vers la face ou le mandrin.
function vecteurSens(operation, sommet, quoi, code, aGauche) {
  const normer = p => unitaire(p);
  if (GORGES[operation.k]) {
    const u = sommet.up,
      i = sommet.inn || { x: 0, z: 0 };
    return code === 'h' ? u : code === 'c' ? i : normer(ajouter(u, i));
  }
  const signe = OPERATIONS[operation.k][2] === 'int' ? -1 : 1,
    table =
      quoi === 'a'
        ? { h: [1, 0], c: [0, 1], b: [1, aGauche ? -1 : 1], d: [0, -1] }
        : {
            h: [1, 0],
            b: [1, aGauche && operation.k[0] === 'r' ? -1 : 1],
            e: [1, 1],
            g: [1, -1],
            c: [0, -1],
            d: [0, 1],
          },
    choix = table[code] || table.h;
  return normer({ x: signe * choix[0], z: choix[1] });
}

// Sens d'approche ou de dégagement proposés pour un point.
function sensPossibles(operation, sommet, quoi, aRebours, aGauche) {
  if (aGauche)
    return operation.k[0] === 'r'
      ? quoi === 'a'
        ? ['h', 'b', 'd']
        : ['h', 'b', 'e', 'd']
      : quoi === 'a'
        ? ['h', 'b', 'd']
        : ['h', 'b', 'g', 'd'];
  if (GORGES[operation.k]) return sommet.inn ? (quoi === 'a' ? ['h', 'b'] : ['h', 'b', 'c']) : ['h'];
  return quoi === 'a'
    ? aRebours
      ? ['h', 'c', 'b', 'd']
      : ['h', 'c', 'b']
    : aRebours
      ? ['h', 'b', 'g', 'd']
      : ['h', 'b', 'g', 'c'];
}

// coupe les fleches aux points poses par l'utilisateur
// Coupe les flèches aux points ◆ posés par l'utilisateur.
const decouperAuxPoints = (segments, contour) =>
  segments.flatMap(s => {
    const L =
      s.t === 'l' && !s.ke
        ? contour.pts
            .filter(q => q.si === s.i)
            .sort((a, b) => longueur(soustraire(a.p, s.p0)) - longueur(soustraire(b.p, s.p0)))
        : [];
    if (!L.length) return [s];
    const o = [];
    let a = s.p0;
    for (const q of L) {
      o.push({ ...s, p0: a, p1: q.p, ke: q.i });
      a = q.p;
    }
    o.push({ ...s, p0: a });
    return o;
  }); // Contour utilisé pour l'ébauche : sans les piquages E (ils sont faits en finition).
const contourEbauche = contour =>
  contour.turnR === contour.turn ? contour : { ...contour, turn: contour.turnR }; // Coupe les flèches aux bouts des zones de matière restante.
const decouperAuxResiduels = (segments, zones) => {
  const bouts = (zones || []).flatMap(z => [
    { k: z.ka, p: z.a },
    { k: z.kb, p: z.b },
  ]);
  return bouts.length
    ? segments.flatMap(s => {
        if (s.t !== 'l') return [s];
        const d = soustraire(s.p1, s.p0),
          L = longueur(d);
        if (L < 1e-6) return [s];
        const u = unitaire(d),
          o = [];
        let a = s.p0,
          m = 1e-3;
        for (const q of bouts
          .map(q => ({
            ...q,
            u: produitScalaire(soustraire(q.p, s.p0), u),
            e: Math.abs(produitVectoriel(u, soustraire(q.p, s.p0))),
          }))
          .filter(q => q.e < 1e-4 && q.u > 1e-3 && q.u < L - 1e-3)
          .sort((a, b) => a.u - b.u)) {
          if (q.u < m) continue;
          const p = ajouter(s.p0, u, q.u);
          o.push({ ...s, p0: a, p1: p, kr: q.k });
          a = p;
          m = q.u + 1e-3;
        }
        o.push({ ...s, p0: a });
        return o;
      })
    : segments;
};

// cle enregistree : R@a (bout cote Z0) ou R@b (bout cote mandrin), avec l'etendue de la zone pour la retrouver si elle bouge
// Vrai pour une clé de point de matière restante : « R@a:... » (bout côté face)
// ou « R@b:... » (bout côté mandrin), suivie de l'étendue de la zone en Z.
const estCleResiduel = cle => typeof cle === 'string' && cle.startsWith('R@');

// Retrouve la zone de matière restante désignée par une clé (même si elle a un peu bougé).
const zoneDeCle = (cle, zones) => {
  const [a, b] = cle.slice(4).split('/').map(Number);
  let m = 0,
    o = null;
  for (const z of zones || []) {
    const v = Math.min(z.a.z, a) - Math.max(z.b.z, b) + 2;
    if (v > m) {
      m = v;
      o = z;
    }
  }
  return o;
};

// Zones du profil où il reste de la matière après les opérations précédentes
// (la grille « matiere »), assez longues pour valoir un passage de plus.
function zonesResiduelles(profil, signe, matiere, indiceDeZ, margeX, margeZ, rayonBec, recouvrement) {
  const morceaux = [];
  let cumul = 0;
  profil.forEach((g, j) => {
    const p = [g.p0, ...pointsDuSegment(g)].map(q => ({ x: signe * q.x, z: q.z }));
    for (let i = 1; i < p.length; i++) {
      const d = soustraire(p[i], p[i - 1]),
        l = longueur(d);
      if (l < 1e-9) continue;
      const t = unitaire(d),
        n = { x: -t.z, z: t.x },
        m = Math.max(1, Math.ceil(l / 0.05)),
        e = margeX * Math.abs(n.x) + margeZ * Math.abs(n.z);
      for (let k = 0; k < m; k++) {
        const c = ajouter(p[i - 1], t, (l * (k + 0.5)) / m);
        morceaux.push({
          j,
          u0: cumul + (l * k) / m,
          u1: cumul + (l * (k + 1)) / m,
          f: matiere[indiceDeZ(c.z + n.z * e)] > c.x + n.x * e + 1e-6,
        });
      }
      cumul += l;
    }
  });
  const bandes = [];
  let courante = null;
  for (const q of morceaux)
    if (q.f) {
      if (courante && q.u0 - courante.u1 < 0.3) {
        courante.u1 = q.u1;
        courante.j1 = q.j;
      } else bandes.push((courante = { u0: q.u0, u1: q.u1, j0: q.j, j1: q.j }));
    }
  const longueurMini = Math.max(
      0.5,
      2 * Math.max(0, rayonBec - Math.sqrt(Math.max(0, 0.12 * rayonBec - 0.0036))) + 0.3,
    ),
    longueurs = profil.map(g =>
      g.t === 'l'
        ? longueur(soustraire(g.p1, g.p0))
        : Math.abs(balayageArc(g)) * longueur(soustraire(g.p0, g.c)),
    ),
    debuts = [0];
  longueurs.forEach((l, i) => debuts.push(debuts[i] + l));
  const angleVif = j => {
    const a = directionAuBout(profil[j], 1),
      b = directionAuBout(profil[j + 1], 0);
    return produitScalaire(a, b) < 0.85;
  };
  const extremite = (u, j, w) => {
    let k = j,
      v = u + w * recouvrement;
    for (;;) {
      const b = w > 0 ? debuts[k + 1] : debuts[k];
      if (profil[k].t !== 'l' || (b - v) * w < 0.3) {
        const n = k + w;
        if (
          (b - v) * w < -1e-9 &&
          n >= 0 &&
          n < profil.length &&
          !angleVif(w > 0 ? k : n) &&
          (profil[n].t !== 'l' || Math.abs(v - b) > 0.3)
        ) {
          k = n;
          continue;
        }
        return w > 0 ? profil[k].p1 : profil[k].p0;
      }
      return ajouter(profil[k].p0, unitaire(soustraire(profil[k].p1, profil[k].p0)), v - debuts[k]);
    }
  };
  return bandes
    .filter(b => b.u1 - b.u0 > longueurMini)
    .map(b => ({ a: extremite(b.u0, b.j0, -1), b: extremite(b.u1, b.j1, 1), L: b.u1 - b.u0 }))
    .filter(b => !presDe(b.a, b.b))
    .map(b => {
      const t = b.a.z.toFixed(2) + '/' + b.b.z.toFixed(2);
      return { ...b, ka: 'R@a:' + t, kb: 'R@b:' + t };
    });
}

// profil d'un cote, de Z0 vers le mandrin, sans la descente finale vers l'axe
// Segments du profil du côté de l'opération, de Z0 vers le mandrin, sans la descente finale vers l'axe.
const profilDuCote = (contourComplet, operation) => {
  const contour = operation.k[0] === 'r' ? contourEbauche(contourComplet) : contourComplet,
    interieur = OPERATIONS[operation.k][2] === 'int',
    segs = decouperAuxPoints(contour.turn, contour).filter(
      s => coteDuSegment(contour, s) === (interieur ? 'int' : 'ext'),
    );
  if (interieur) return segs.map(inverserSegment).reverse();
  const dernier = segs[segs.length - 1];
  return segs.length > 1 &&
    dernier.t === 'l' &&
    Math.abs(dernier.p0.z - dernier.p1.z) < 1e-6 &&
    dernier.p1.x < dernier.p0.x - 0.01
    ? segs.slice(0, -1)
    : segs;
};

// Points de départ et d'arrivée possibles d'une opération (sommets du profil, points ◆,
// bouts des zones de matière restante), dans l'ordre de coupe.
function sommets(piece, contourComplet, operation, outil, zones) {
  if (GORGES[operation.k]) return sommetsGorges(piece, contourComplet, operation);
  const aGauche = estOutilAGauche(outil);
  const tourne = contourTournage(piece, contourComplet);
  let contour = operation.k[0] === 'r' ? contourEbauche(tourne) : tourne;
  contour = { ...contour, turn: decouperAuxResiduels(decouperAuxPoints(contour.turn, contour), zones) };
  const interieur = OPERATIONS[operation.k][2] === 'int',
    segs = contour.turn,
    cleElement = i => {
      const [a, b] = String(i).split(':');
      return ((piece.el[a] && piece.el[a].id) || 'n' + a) + (b ? ':' + b : '');
    },
    cleSegment = s => s.ke ?? s.i,
    cotes = segs.map(s => coteDuSegment(contour, s)),
    bonCote = s =>
      interieur ? s === 'int' : s === 'ext' || (operation.k === 'fext' && s === 'face' && !aGauche);
  const liste = [];
  segs.forEach((s, i) => {
    if (!bonCote(cotes[i])) return;
    if (!liste.length)
      liste.push({ k: i ? cleElement(cleSegment(segs[i - 1])) : 'dep', x: s.p0.x, z: s.p0.z });
    liste.push({ k: s.kr || cleElement(cleSegment(s)), x: s.p1.x, z: s.p1.z });
  });
  for (const z of zones || [])
    for (const p of [z.a, z.b]) {
      const q = liste.find(q => presDe(q, p));
      if (q) q.res = 1;
    }
  return interieur ? liste.reverse() : liste;
}

// filetage : approche proposee = 2 pas (3 mm mini), rallonge proposee = moitie de la gorge au bout
// La gorge de dégagement placée au bout d'un filetage, s'il y en a une.
const gorgeAuBoutDuFilet = (contour, filet) =>
  contour.G.find(g => g.sd === filet.sd && Math.abs(Math.max(g.o.z, g.o.z + g.t.z * g.w) - filet.lo) < 0.6); // Approche proposée (2 pas, 3 mm mini) et rallonge proposée (moitié de la gorge au bout).
const filetageParDefaut = (contour, filet) => {
  const gorge = gorgeAuBoutDuFilet(contour, filet);
  return { app: Math.max(3, 2 * filet.p), ral: gorge ? gorge.w / 2 : 0 };
};

// ---------- gorge de dégagement normée au bout d'un filetage extérieur (DIN 76-1, forme A)
//
// pas : [ce qu'on enlève au Ø nominal pour le Ø du fond, g1 = fond droit mini, g2 = largeur totale maxi, rayon]
const GORGES_DIN76 = {
  0.5: [0.8, 1.1, 1.8, 0.3],
  0.6: [1, 1.2, 2.1, 0.3],
  0.7: [1.1, 1.5, 2.5, 0.4],
  0.75: [1.2, 1.6, 2.6, 0.4],
  0.8: [1.3, 1.7, 2.8, 0.4],
  1: [1.6, 2.1, 3.5, 0.5],
  1.25: [2, 2.7, 4.4, 0.6],
  1.5: [2.3, 3.2, 5.3, 0.8],
  1.75: [2.6, 3.9, 6.1, 0.9],
  2: [3, 4.5, 7, 1],
  2.5: [3.6, 5.6, 8.8, 1.3],
  3: [4.4, 6.7, 10.5, 1.5],
  3.5: [5, 7.7, 12.3, 1.8],
  4: [5.7, 9, 14, 2],
  4.5: [6.4, 10.5, 15.8, 2.3],
  5: [7, 11.5, 17.5, 2.5],
  5.5: [7.7, 12.5, 19.3, 2.8],
  6: [8.3, 14, 21, 3],
};

// Cotes de la gorge pour un filetage tourné au Ø donné. Le Ø tourné est souvent un peu sous le nominal
// (11,85 pour M12) : on prend le nominal juste au-dessus. Rend null si le pas n'est pas dans le tableau.
function coteGorgeDin76(diametre, pas) {
  const q = GORGES_DIN76[pas];
  if (!q) return null;
  const nominal = diametre < 5 ? Math.ceil(diametre * 2 - 0.1) / 2 : Math.ceil(diametre - 0.05),
    fond = Math.round((nominal - q[0]) * 100) / 100,
    prof = (diametre - fond) / 2;
  if (!(fond > 0) || !(prof > 0)) return null;
  // la pente côté filet est un chanfrein à 45° sur toute la profondeur ; le fond droit est pris
  // au milieu de ce que la norme permet, pour garder de la marge des deux côtés
  const droit = Math.max(q[1], Math.round(((q[1] + q[2] - prof) / 2) * 10) / 10);
  return { nominal, pas, fond, prof: Math.round(prof * 1e4) / 1e4, w: droit, r: Math.min(q[3], Math.floor(prof * 100) / 100) };
}

// Pose cette gorge au bout (côté mandrin) de la flèche du filetage n° i, et arrête le filetage au bord.
// Rend { el, cote } : la nouvelle liste d'éléments, ou { m } : pourquoi ce n'est pas possible.
function poserGorgeDin76(piece, contour, i) {
  const T = piece.el[i],
    filet = contour.T.find(t => t.i === i),
    sens = T.sur === 'last' ? -1 : 1;
  if (!filet) return { m: 'Remplis d\'abord le pas et le profil du filetage.' };
  if (filet.sd === 'int') return { m: 'La gorge normée est seulement prévue pour un filetage extérieur.' };
  let k = i + sens;
  while (piece.el[k] && !estGeometrique(piece.el[k])) k += sens;
  const fleche = contour.raw.find(s => s.i === k),
    cote = coteGorgeDin76(2 * filet.x, filet.p / filet.nt);
  if (!cote) return { m: 'Pas de gorge DIN 76 pour un pas de ' + formatNombre(filet.p / filet.nt) + ' mm.' };
  if (!fleche) return { m: 'Flèche du filetage introuvable.' };
  const L = Math.abs(fleche.p1.z - fleche.p0.z),
    reste = Math.round((L - cote.w) * 1e4) / 1e4,
    versMandrin = fleche.p1.z < fleche.p0.z,
    zBout = Math.min(fleche.p0.z, fleche.p1.z);
  if (reste - cote.prof < filet.p) return { m: 'La flèche est trop courte pour le filetage et sa gorge.' };
  // une gorge déjà posée au même bout est remplacée
  const vieilles = contour.GV.filter(g => contour.raw[g.k] === fleche && Math.abs(Math.min(g.o.z, g.o.z + g.t.z * g.w) - zBout) < 0.6).map(g => g.i),
    ancienne = vieilles.length ? piece.el[vieilles[0]] : {},
    pente = { k: 'C', v: cote.prof },
    rayon = { k: 'R', v: cote.r },
    [c1, c2, c3, c4] = versMandrin ? [pente, null, rayon, null] : [null, rayon, null, pente],
    gorge = { t: 'G', ...(ancienne.id ? { id: ancienne.id } : {}), sur: versMandrin ? 'last' : 'next', w: cote.w, df: cote.fond };
  [c1, c2, c3, c4].forEach((c, n) => {
    gorge['k' + (n + 1)] = c ? c.k : '-';
    if (c) gorge['v' + (n + 1)] = c.v;
  });
  const filetage = { ...T, sur: versMandrin ? 'next' : 'last', l: reste },
    el = [];
  piece.el.forEach((e, n) => {
    if (n === i || vieilles.includes(n)) return;
    if (n !== k) return el.push(e);
    el.push(...(versMandrin ? [filetage, e, gorge] : [gorge, e, filetage]));
  });
  return { el, cote };
}
