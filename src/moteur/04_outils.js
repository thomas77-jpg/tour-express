// Tour Express - Outils et conditions de coupe
//
// Tables des plaquettes, forets et matières, outils par défaut, conditions de coupe proposées.

// Plaquettes ISO : [angle de pointe de la plaquette, angle d'attaque du porte-outil habituel].
const PLAQUETTES = {
  CNMG: [80, 95],
  CNMA: [80, 95],
  WNMG: [80, 95],
  WNMA: [80, 95],
  DNMG: [55, 93],
  DNMA: [55, 93],
  TNMG: [60, 93],
  TNMA: [60, 93],
  VNMG: [35, 93],
  SNMG: [90, 75],
  SNMA: [90, 75],
  CCMT: [80, 95],
  DCMT: [55, 93],
  TCMT: [60, 91],
  VBMT: [35, 93],
  VCMT: [35, 93],
  SCMT: [90, 75],
  WCMT: [80, 95],
};

// Genres de forets : [nom, angle de pointe].
const FORETS = {
  centre: ['Foret à centrer', 90],
  hss: ['Foret HSS', 118],
  carb: ['Foret carbure', 140],
  plaq: ['Foret à plaquettes', 180],
  ale: ['Alésoir', 180],
  tar: ['Taraud', 180],
};

// Matières : [nom, Vc ébauche, Vc finition] en m/min.
const MATIERES = {
  acier: ['Acier', 150, 190],
  inox: ['Inox', 100, 130],
  alu: ['Alu', 300, 400],
  laiton: ['Laiton', 180, 220],
  bronze: ['Bronze', 120, 150],
  plast: ['Plastique', 200, 250],
};

// Vitesse de coupe des forets selon leur genre et la matière (m/min).
const VC_FORETS = {
  hss: { acier: 25, inox: 12, alu: 60, laiton: 50, bronze: 25, plast: 40 },
  carb: { acier: 80, inox: 45, alu: 180, laiton: 120, bronze: 80, plast: 80 },
  plaq: { acier: 150, inox: 110, alu: 300, laiton: 200, bronze: 110, plast: 150 },
};

// Angle de plongée possible d'un outil de tournage (dégagement arrière) :
// 180° - angle d'attaque - angle de la plaquette.
const anglePlongee = outil => 180 - (outil.kr || PLAQUETTES[outil.plq][1]) - PLAQUETTES[outil.plq][0];

// Types d'opération : [nom, genre d'outil demandé, côté de travail].
const OPERATIONS = {
  face: ['Dressage de face', 'tour', 'ext'],
  perc: ['Perçage', 'foret'],
  rext: ['Ébauche extérieure', 'tour', 'ext'],
  rint: ['Ébauche intérieure', 'tour', 'int'],
  fext: ['Finition extérieure', 'tour', 'ext'],
  fint: ['Finition intérieure', 'tour', 'int'],
  gext: ['Gorges extérieures', 'gorge', 'ext'],
  gint: ['Gorges intérieures', 'gorge', 'int'],
  gface: ['Gorges de face', 'gorge', 'face'],
  neck: ["Dégagement d'angle", 'degag', 'ext'],
  ninn: ['Dégagement intérieur', 'degag', 'int'],
  text: ['Filetage extérieur', 'filet', 'ext'],
  tint: ['Filetage intérieur', 'filet', 'int'],
  dext: ['Reprise arrière', 'gorge', 'ext'],
  tronc: ['Tronçonnage', 'gorge', 'ext'],
};

// Outils proposés au premier lancement.
// t = poste de tourelle, d = correcteur, m = sens de broche (3 ou 4).
function outilsParDefaut() {
  const T = (id, k, cote, nom, o) => ({ id, k, cote, nom, t: id, d: id, m: 3, ...o });
  return [
    T(2, 'tour', 'ext', 'Ébauche ext.', { plq: 'CNMG', kr: 95, r: 0.8, marge: 2 }),
    T(3, 'tour', 'int', 'Ébauche int.', { plq: 'CNMG', kr: 95, r: 0.8, marge: 2, dmin: null }),
    T(4, 'tour', 'ext', 'Finition ext.', { plq: 'DNMG', kr: 93, r: 0.4, marge: 2 }),
    T(5, 'tour', 'int', 'Finition int.', { plq: 'DNMG', kr: 93, r: 0.4, marge: 2, dmin: null }),
    T(6, 'gorge', 'ext', 'Gorge ext. 3 mm', { w: 3 }),
    T(7, 'gorge', 'int', 'Gorge int. 3 mm', { w: 3 }),
    T(8, 'degag', 'ext', 'Dégagement 45°', { w: 2 }),
    T(9, 'filet', 'int', 'Filetage int.', {}),
    T(10, 'filet', 'ext', 'Filetage ext.', {}),
    T(1, 'foret', 'axe', 'Foret HSS Ø12', { ft: 'hss', dia: 12, pt: 118 }),
    T(11, 'foret', 'axe', 'Foret HSS Ø8', { ft: 'hss', dia: 8, pt: 118 }),
    T(12, 'gorge', 'ext', 'Tronçonnage 3 mm', { w: 3 }),
  ];
}

// Fin du tronçonnage : vitesse de broche (tr/min) quand la pièce se détache, et épaisseur coupée à cette vitesse (mm au rayon).
const CHUTE = { broche: 650, epaisseur: 3 };

// Avance maxi proposée selon le rayon de bec (mm/tr par mm de rayon) : un petit bec casse si on avance trop.
const AVANCE_PAR_RAYON = { ebauche: 0.4, finition: 0.3 };
const avanceSelonBec = (avance, outil, genre) =>
  outil && outil.k === 'tour' && outil.r > 0
    ? Math.max(0.02, Math.min(avance, Math.floor(outil.r * AVANCE_PAR_RAYON[genre] * 100 + 1e-6) / 100))
    : avance;

// Avance des forets hélicoïdaux : part du Ø par tour. Moins dans l'inox, qui durcit et chauffe.
const AVANCE_FORET = { inox: 0.01 },
  AVANCE_FORET_DEFAUT = 0.015;

// Réglages tapés à la main qui dépendent de la matière : effacés quand elle change.
// Les surépaisseurs, approches et profondeurs restent.
const REGLAGES_MATIERE = ['vc', 'f', 'ap', 'pas', 'deb', 'fl', 'ff', 'np'];
function oublierReglagesMatiere(piece) {
  const touchees = [];
  for (const o of piece.ops || []) {
    const tapes = REGLAGES_MATIERE.filter(k => o.c && estNombre(o.c[k]));
    if (!tapes.length) continue;
    const valeurs = o.c;
    o.c = Object.fromEntries(Object.entries(valeurs).filter(([k]) => !tapes.includes(k)));
    touchees.push({ id: o.id, nom: OPERATIONS[o.k][0], avant: Object.fromEntries(tapes.map(k => [k, valeurs[k]])) });
  }
  return touchees;
}

// Conditions de coupe proposées pour une opération, selon la matière et l'outil.
function conditionsParDefaut(piece, operation, outil) {
  const matiere = MATIERES[piece.brut.mat] ? piece.brut.mat : 'acier',
    [, vcEbauche, vcFinition] = MATIERES[matiere],
    type = operation.k;
  if (type === 'perc') {
    const D = outil ? outil.dia : 10,
      f = outil ? outil.ft : 'hss';
    if (f === 'tar') return { vc: Math.min(12, VC_FORETS.hss[matiere] / 2), f: outil.pas || 1 };
    if (f === 'ale') return { vc: matiere === 'inox' ? 4 : Math.round(VC_FORETS.hss[matiere] / 2), f: Math.min(0.4, 0.02 * D) };
    const v = (VC_FORETS[f] || VC_FORETS.hss)[matiere];
    return {
      vc: v,
      f: f === 'plaq' ? 0.08 : f === 'centre' ? 0.06 : Math.round(Math.min(0.3, (AVANCE_FORET[matiere] || AVANCE_FORET_DEFAUT) * D) * 100) / 100,
      deb: Math.round(D * (f === 'hss' ? 1 : 1.5) * 10) / 10,
    };
  }
  const dia = { vc: vcEbauche, f: 0.25, ap: 2, fx: 0.5, fz: 0.1 };
  if (type === 'rint') Object.assign(dia, { f: 0.2, ap: 1.5 });
  dia.f = avanceSelonBec(dia.f, outil, 'ebauche');
  if (type === 'fext') return { vc: vcFinition, f: avanceSelonBec(0.12, outil, 'finition') };
  if (type === 'fint') return { vc: vcFinition, f: avanceSelonBec(0.1, outil, 'finition') };
  if (type === 'face') return { ...dia, ap: 1.5 };
  if (['gext', 'gint', 'gface', 'dext'].includes(type))
    return {
      vc: Math.round(vcEbauche * 0.55),
      f: 0.08,
      pas: 1,
      rec: 0.2,
      ...(operation.tr === 'eb' ? { sf: 0.1, sb: 0.1 } : {}),
    };
  if (type === 'neck' || type === 'ninn') return { vc: Math.round(vcEbauche * 0.4), f: 0.08 };
  if (type === 'tronc') return { vc: Math.round(vcEbauche * 0.5), f: 0.07, pas: 2, rec: 0.2 };
  if (type === 'text' || type === 'tint') return { vc: Math.round(vcEbauche * 0.6), ap: 0.25 };
  return dia;
}

// Conditions de coupe utilisées : celles proposées, remplacées par celles que l'utilisateur a tapées.
const conditionsOperation = (piece, operation, outil) => {
  const defaut = conditionsParDefaut(piece, operation, outil),
    resultat = { ...defaut };
  for (const k in operation.c || {}) if (estNombre(operation.c[k])) resultat[k] = operation.c[k];
  return resultat;
};

// Vrai pour un outil de tournage monté « à gauche » (il coupe en allant vers la face).
const estOutilAGauche = outil => !!outil && outil.k === 'tour' && outil.sens === 'g';

// Numéro de position du bec à mettre dans le correcteur de la machine (1 à 4).
const positionBec = outil =>
  outil.cote === 'int' ? (estOutilAGauche(outil) ? 1 : 2) : estOutilAGauche(outil) ? 4 : 3; // Vrai si l'outil convient à l'opération (bon genre, bon côté).
const outilCompatible = (operation, outil) => {
  const infos = OPERATIONS[operation.k];
  if (operation.k === 'face' && estOutilAGauche(outil)) return false;
  return outil.k === infos[1] && (infos[1] === 'foret' || !infos[2] || outil.cote === infos[2]);
};

// Outil à tronçonner à coupe inclinée : écart de longueur entre ses deux coins (0 pour une coupe droite).
// « pointe » dit quel coin est le plus long : 'p' côté pièce (elle tombe sans téton), 'b' côté barre.
// Le X de l'outil est toujours celui du coin le plus long : c'est lui qui touche au réglage.
const penteTronc = outil =>
  outil && outil.k === 'gorge' && outil.cote !== 'face' && outil.ang > 0 ? outil.w * Math.tan((Math.min(outil.ang, 45) * Math.PI) / 180) : 0;

// champ de hauteur : position du centre de bec en fonction de z (repere local, matiere en bas)
// Longueur de l'arête de coupe (12 mm si elle n'est pas renseignée).
const longueurArete = outil => (outil.la > 0 ? outil.la : 12);

// arriere de la plaquette : hauteur libre a la distance d de la pointe, jusqu'a la distance D ou la plaquette s'arrete
// Arrière de la plaquette : hauteur libre à la distance d de la pointe, jusqu'à la distance D
// où la plaquette s'arrête. Sert à vérifier qu'un outil à gauche ne touche pas.
const gardePlaquette = (outil, angle) => {
  const b = (Math.max(0, angle) * Math.PI) / 180,
    L = longueurArete(outil),
    kr = outil.kr || PLAQUETTES[outil.plq][1],
    a = ((180 - kr) * Math.PI) / 180,
    c = L * Math.cos(b) + 0.3,
    h = L * Math.sin(b),
    e = 'TW'.includes(outil.plq[0]) || kr <= 90 ? 0 : L * Math.cos(a);
  return { D: c + e, f: d => (d <= c ? d * Math.tan(b) : h) };
};

// Choisit l'outil le plus adapté à une opération (d'abord parmi les outils montés).
function outilPourOperation(piece, contour, operation, outils) {
  // tronçonnage : un outil à tronçonner s'il y en a un, même démonté, avant un simple outil à gorge
  if (operation.k === 'tronc') {
    const lames = outils.filter(t => outilCompatible(operation, t) && /tron/i.test(t.nom));
    if (lames.length) return lames.sort((a, b) => !!a.nm - !!b.nm)[0].id;
  }
  if (outils.some(t => t.nm)) {
    const m = outilPourOperation(
      piece,
      contour,
      operation,
      outils.filter(t => !t.nm),
    );
    if (m !== null) return m;
    outils = outils.map(t => (t.nm ? { ...t, nm: false } : t));
  }
  const compatibles = outils.filter(t => outilCompatible(operation, t));
  // reprise arrière : l'outil qui va tronçonner juste après, pour ne pas changer d'outil
  if (operation.k === 'dext') {
    const tronc = (piece.ops || []).find(o => o.k === 'tronc');
    if (tronc && compatibles.some(t => t.id === tronc.tool)) return tronc.tool;
  }
  if (operation.k === 'perc') {
    const xs = contour.turn
        .filter(s => coteDuSegment(contour, s) === 'int')
        .flatMap(s => polyligne([s]).map(p => p.x))
        .filter(x => x > 0.01),
      mn = xs.length ? Math.min(...xs) : 1e9;
    const f = compatibles
      .filter(t => ['hss', 'carb', 'plaq'].includes(t.ft) && t.dia / 2 <= mn - 0.2 + 1e-9)
      .sort((a, b) => b.dia - a.dia)[0];
    return f ? f.id : compatibles[0] ? compatibles[0].id : null;
  }
  return (
    (
      compatibles.find(
        t =>
          !estOutilAGauche(t) &&
          (!['fext', 'fint'].includes(operation.k) || t.r < 0.8) &&
          (operation.k !== 'face' || (t.kr || PLAQUETTES[t.plq][1]) >= 90) &&
          (operation.k !== 'tronc' || /tron/i.test(t.nom)),
      ) ||
      compatibles[0] ||
      {}
    ).id ?? null
  );
}

// partie du profil que la plaquette ne peut pas atteindre (bandes {z,a,b} au rayon)
