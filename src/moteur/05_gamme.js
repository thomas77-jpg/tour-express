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
  const trou = aInterieur ? trouDuProfil(contour, outils) : null;
  if (aInterieur) {
    const pr = anciennes.filter(o => o.k === 'perc');
    if (pr.length) liste.push(...pr);
    else if (!(piece.brut.d0 > 0)) {
      const o = reprendre('perc');
      o.tool = trou.foret ? trou.foret.id : null;
      liste.push(o);
    }
  } else liste.push(...anciennes.filter(o => o.k === 'perc'));
  if (aExterieur) liste.push(reprendre('rext'));
  const aleser = aInterieur && !trou.seul;
  if (aleser) liste.push(reprendre('rint'));
  if (aExterieur) liste.push(reprendre('fext'));
  if (aleser) liste.push(reprendre('fint'));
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
        (o.k !== 'tronc' || /tron/i.test(t.nom)) &&
        (!GORGES[o.k] || !penteTronc(t)),
    ) ||
    tools.find(t => outilCompatible(o, t) && !estOutilAGauche(t)) ||
    tools.find(t => outilCompatible(o, t));
  liste.forEach(o => {
    if (outils.some(t => t.id === o.tool && outilCompatible(o, t))) return;
    // jamais un foret plus gros que le trou : plutôt pas d'outil, et on dit lequel il faut
    if (o.k === 'perc' && trou) o.tool = trou.foret ? trou.foret.id : null;
    // jamais un outil à gorge à la place de l'outil à tronçonner s'il y en a un, même démonté
    else if (o.k === 'tronc' && outils.some(t => outilCompatible(o, t) && /tron/i.test(t.nom)))
      o.tool = outils.filter(t => outilCompatible(o, t) && /tron/i.test(t.nom)).sort((a, b) => !!a.nm - !!b.nm)[0].id;
    else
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
  'dext',
  'tronc',
];

// ---------- perçage
//
// Trou demandé par le profil intérieur. foret : le plus gros foret de la liste qui convient (0,4 mm de
// moins que le trou), ou le foret exact pour un petit trou droit. seul : le perçage suffit, sans alésage.
// diametre : le foret qu'il faudrait si la liste n'en a pas.
function trouDuProfil(contour, outils) {
  const segs = contour.turn.filter(s => coteDuSegment(contour, s) === 'int'),
    rayon = Math.min(...segs.flatMap(s => polyligne([s]).map(p => p.x)).filter(x => x > 0.01)),
    forets = outils
      .filter(t => t.k === 'foret' && ['hss', 'carb', 'plaq'].includes(t.ft))
      .sort((a, b) => !!a.nm - !!b.nm || b.dia - a.dia),
    droit =
      rayon <= 6 &&
      segs.every(s => s.t === 'l' && Math.abs(s.p0.x - rayon) < 1e-6 && Math.abs(s.p1.x - rayon) < 1e-6) &&
      ![...contour.G, ...contour.N, ...contour.T].some(q => q.sd === 'int'),
    exact = droit && forets.find(t => Math.abs(t.dia / 2 - rayon) < 0.01),
    ebauche = forets.find(t => t.dia / 2 <= rayon - 0.2 + 1e-9),
    seul = !!exact || (droit && !ebauche);
  return {
    seul,
    foret: seul ? exact || null : ebauche || null,
    diametre: seul ? Math.round(2 * rayon * 100) / 100 : Math.max(0.5, Math.floor((2 * rayon - 0.4) * 2 + 1e-6) / 2),
  };
}

// Profil qui part d'un Ø sur la face (X5 Z0) sans passer par le trou : l'appli ne peut pas deviner
// qu'il y a un trou. Rend le même profil en partant du fond du trou, { dep, el, diametre, z }, ou null.
// Accepte le tour complet (monter, reculer, descendre, revenir vers la face) ou le profil resté ouvert.
function trouOublie(piece, contour) {
  const raw = contour.raw || [],
    a = raw[0];
  if (!a || contour.E.length || !(a.p0.x > 0.01) || 2 * a.p0.x <= (piece.brut.d0 || 0) + 1e-6) return null;
  const vertical = s => s.t === 'l' && Math.abs(s.p0.z - s.p1.z) < 1e-6;
  if (!vertical(a) || a.p1.x < a.p0.x || Math.abs(a.p0.z - contour.zf) > 1e-6) return null;
  const versFace = s => s.p1.z > s.p0.z + 1e-6;
  let n = raw.length;
  while (n > 1 && versFace(raw[n - 1])) n--;
  const avant = raw.slice(0, n),
    retour = raw.slice(n),
    fin = avant[n - 1].p1;
  if (avant.some(versFace) || fin.z > a.p0.z - 0.01) return null;
  if (retour.length) {
    // le tour doit finir au point de départ, sans chanfrein au fond du trou
    const arrivee = retour[retour.length - 1].p1,
      r0 = retour[0].i,
      dernier = avant[n - 1].i;
    if (Math.abs(arrivee.x - a.p0.x) > 0.01 || Math.abs(arrivee.z - a.p0.z) > 0.01 || r0 !== dernier + 1) return null;
    const suite = piece.el.slice(r0).map(e => ({ ...e }));
    for (const s of retour) Object.assign(suite[s.i - r0], { x: 2 * s.p1.x, z: -s.p1.z || 0, lg: null });
    for (const e of suite) if ('lr'.includes(e.t)) delete e.x;
    return { dep: { x: 2 * fin.x, z: -fin.z }, el: [...suite, ...piece.el.slice(0, r0)], diametre: 2 * a.p0.x, z: fin.z };
  }
  // resté ouvert : le trou va tout droit jusqu'au bout de la pièce
  if (vertical(avant[n - 1]) && Math.abs(fin.x - a.p0.x) > 0.01) return null;
  return {
    dep: { x: 2 * a.p0.x, z: -fin.z },
    el: [{ t: 'r', z: -a.p0.z || 0 }, ...piece.el],
    diametre: 2 * a.p0.x,
    z: fin.z,
  };
}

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
