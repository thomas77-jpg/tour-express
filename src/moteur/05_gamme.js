// Tour Express - Gamme d'usinage
//
// Liste des opérations : gamme proposée automatiquement, regroupement en OP10, OP20...

// Gamme proposée d'après le profil (bouton AUTO), en gardant les réglages
// des opérations qui existent déjà.
function gammeAutomatique(piece, contour, outils) {
  // liste proposee, en gardant les reglages existants
  const anciennes = piece.ops || [],
    reprendre = (k, n = 0) =>
      anciennes.filter(o => o.k === k)[n] || {
        id: 'o' + Math.random().toString(36).slice(2, 8),
        k,
        tool: null,
        c: {},
      };
  const liste = [],
    cotes = contour.turn.map(s => coteDuSegment(contour, s)),
    aExterieur = cotes.includes('ext') || cotes.includes('face'),
    aInterieur = cotes.includes('int');
  if (piece.brut.sur > 0) liste.push(reprendre('face'));
  if (aInterieur) {
    const mn = Math.min(
        ...contour.turn
          .filter((s, i) => cotes[i] === 'int')
          .flatMap(s => polyligne([s]).map(p => p.x))
          .filter(x => x > 0.01),
      ),
      pr = anciennes.filter(o => o.k === 'perc');
    if (pr.length) liste.push(...pr);
    else if (!(piece.brut.d0 > 0)) {
      const o = reprendre('perc');
      const f = outils
        .filter(
          t => t.k === 'foret' && ['hss', 'carb', 'plaq'].includes(t.ft) && t.dia / 2 <= mn - 0.2 + 1e-9,
        )
        .sort((a, b) => !!a.nm - !!b.nm || b.dia - a.dia)[0];
      o.tool = f ? f.id : null;
      liste.push(o);
    }
  } else liste.push(...anciennes.filter(o => o.k === 'perc'));
  if (aExterieur) liste.push(reprendre('rext'));
  if (aInterieur) liste.push(reprendre('rint'));
  if (aExterieur) liste.push(reprendre('fext'));
  if (aInterieur) liste.push(reprendre('fint'));
  for (const [k, s] of [
    ['gext', 'ext'],
    ['gint', 'int'],
    ['gface', 'face'],
  ])
    if (contour.G.some(g => g.sd === s)) liste.push(reprendre(k));
  if (contour.N.some(n => n.sd !== 'int')) liste.push(reprendre('neck'));
  if (contour.N.some(n => n.sd === 'int')) liste.push(reprendre('ninn'));
  if (contour.T.some(t => t.sd !== 'int')) liste.push(reprendre('text'));
  if (contour.T.some(t => t.sd === 'int')) liste.push(reprendre('tint'));
  if (piece.tronc) liste.push(reprendre('tronc'));
  const choisir = (o, tools) =>
    tools.find(
      t =>
        outilCompatible(o, t) &&
        !estOutilAGauche(t) &&
        (!['fext', 'fint'].includes(o.k) || t.r < 0.8) &&
        (o.k !== 'face' || (t.kr || PLAQUETTES[t.plq][1]) >= 90) &&
        (o.k !== 'tronc' || /tron/i.test(t.nom)),
    ) ||
    tools.find(t => outilCompatible(o, t) && !estOutilAGauche(t)) ||
    tools.find(t => outilCompatible(o, t));
  liste.forEach(o => {
    if (!outils.some(t => t.id === o.tool && outilCompatible(o, t)))
      o.tool =
        (
          choisir(
            o,
            outils.filter(t => !t.nm),
          ) ||
          choisir(o, outils) ||
          {}
        ).id ?? null;
  });
  return liste;
}

// Regroupe les opérations qui se suivent et appartiennent au même usinage (OP10, OP20...).
const regrouperEnUnites = operations => {
  const groupes = [];
  operations.forEach((o, i) => {
    const p = groupes[groupes.length - 1];
    if (p && o.u && p.ops[0].u === o.u && p.ops[0].k === o.k) p.ops.push(o);
    else groupes.push({ s: i, ops: [o] });
  });
  return groupes;
};

// Numéro d'une opération : rang de l'usinage (n), libellé OP10/OP20 (op), place dans le groupe (k), taille du groupe (m).
const numeroOperation = (operations, operation) => {
  const groupes = regrouperEnUnites(operations),
    rang = groupes.findIndex(u => u.ops.includes(operation)),
    position = rang < 0 ? 0 : groupes[rang].ops.indexOf(operation);
  return {
    n: rang + 1,
    op: 'OP' + 10 * (position + 1),
    k: position,
    m: rang < 0 ? 1 : groupes[rang].ops.length,
  };
};

// Côté d'un segment du profil de tournage : 'int', 'face' ou 'ext'.
const coteDuSegment = (contour, seg) => {
  const zFace = contour.zf;
  if (seg.t === 'l' && Math.abs(seg.p0.z - zFace) < 1e-6 && Math.abs(seg.p1.z - zFace) < 1e-6) return 'face';
  const i = contour.turn.indexOf(seg),
    premierExt = contour.turn.findIndex(q => Math.abs(q.p0.z - zFace) < 1e-6);
  return premierExt < 0 || i < premierExt ? 'int' : 'ext';
};

// Opérations de tournage où l'on choisit un point de départ et un point d'arrivée.
const OPS_AVEC_POINTS = ['rext', 'rint', 'fext', 'fint'];

// Opérations où les points se choisissent sur le dessin (tournage et gorges).
const OPS_AVEC_CURSEUR = [...OPS_AVEC_POINTS, 'gext', 'gint', 'gface'];

// Ordre habituel des opérations, utilisé par AUTO pour ranger celles qu'il ajoute.
const ORDRE_OPERATIONS = [
  'face',
  'perc',
  'rext',
  'rint',
  'fext',
  'fint',
  'gext',
  'gint',
  'gface',
  'neck',
  'ninn',
  'text',
  'tint',
  'tronc',
];

// ---------- bout de la pièce côté mandrin
//
// Quand le profil se referme vers l'axe (rondelle, bague), le chanfrein ou le rayon juste avant
// descend vers le mandrin : l'outil de tournage ne peut pas le faire, il y a du brut derrière et la
// plaquette ne plonge pas assez. On tourne donc droit jusqu'au bout, un peu plus loin que la pièce
// (« rallonge »), et ce chanfrein est fait par l'outil à tronçonner, ou de l'autre côté.

// Segments extérieurs du bout : { arriere: chanfreins et rayons qui descendent, chute: descente vers l'axe }.
function boutDePiece(contour) {
  const segs = contour.turn,
    dernier = segs[segs.length - 1],
    vide = { arriere: [], chute: null };
  if (segs.length < 2 || coteDuSegment(contour, dernier) !== 'ext' || dernier.t !== 'l') return vide;
  if (Math.abs(dernier.p0.z - dernier.p1.z) > 1e-6 || dernier.p1.x > dernier.p0.x - 0.01) return vide;
  let k = segs.length - 1;
  while (
    k > 1 &&
    coteDuSegment(contour, segs[k - 1]) === 'ext' &&
    segs[k - 1].p1.x < segs[k - 1].p0.x - 1e-6 &&
    segs[k - 1].p1.z < segs[k - 1].p0.z - 1e-6
  )
    k--;
  return { arriere: segs.slice(k, -1), chute: dernier };
}

// Le bout est-il laissé à la tronçonneuse ?
const boutReporte = (piece, bout) =>
  !!bout.chute && (bout.arriere.length > 0 || piece.brut.rallonge > 0 || (piece.ops || []).some(o => o.k === 'tronc' && !o.off));

// Contour à suivre par les outils de tournage : droit jusqu'au bout de la pièce, sans le chanfrein arrière.
function contourTournage(piece, contour) {
  const bout = boutDePiece(contour);
  if (!boutReporte(piece, bout)) return contour;
  const refaire = segs => {
    const n = segs.length - 1 - bout.arriere.length,
      debut = segs[n].p0,
      fin = { x: debut.x, z: bout.chute.p0.z },
      L = segs.slice(0, n),
      avant = L[L.length - 1];
    if (debut.z - fin.z < 1e-6) return L;
    if (avant && avant.t === 'l' && Math.abs(avant.p0.x - avant.p1.x) < 1e-6) L[L.length - 1] = { ...avant, p1: fin };
    else L.push({ t: 'l', p0: debut, p1: fin, i: segs[n].i });
    return L;
  };
  return { ...contour, turn: refaire(contour.turn), turnR: refaire(contour.turnR) };
}
