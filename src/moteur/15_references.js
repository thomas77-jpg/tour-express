// Tour Express - Lecture des références
//
// Une référence de plaquette (ISO 1832) ou de porte-outil (ISO 5608, barres ISO 6261) est un code :
// chaque lettre et chaque nombre veut dire quelque chose. Ici on le traduit en réglages d'outil.
//
//   DNMG 15 06 08     D = losange 55°, N = sans dépouille, 15 = arête, 06 = épaisseur, 08 = rayon 0,8
//   PDJNL 2525 M15    D = prend une plaquette D, J = attaque 93°, L = à gauche, 25 x 25, plaquette de 15
//   S25T-SDUCR 11     barre de Ø25, U = attaque 93°, R = à droite
//
// Rien ici ne touche à l'écran. Ce qui n'est pas lu à coup sûr est signalé, jamais deviné.

// Forme : [description, angle de pointe, arête pour un cercle inscrit de 1 mm].
const FORMES_ISO = {
  C: ['Losange 80°', 80, 1 / Math.sin((80 * Math.PI) / 180)],
  D: ['Losange 55°', 55, 1 / Math.sin((55 * Math.PI) / 180)],
  S: ['Carré', 90, 1],
  T: ['Triangle 60°', 60, Math.sqrt(3)],
  V: ['Losange 35°', 35, 1 / Math.sin((35 * Math.PI) / 180)],
  W: ['Hexagone 80°', 80, 0.6845],
};
// Taille écrite dans la référence -> Ø du cercle inscrit (mm), selon la forme.
const CERCLES_ISO = {
  C: { '04': 4.76, '05': 5.56, '06': 6.35, '08': 7.94, '09': 9.525, 12: 12.7, 16: 15.875, 19: 19.05, 25: 25.4 },
  D: { '04': 3.97, '05': 4.76, '06': 5.56, '07': 6.35, '09': 7.94, 11: 9.525, 15: 12.7, 19: 15.875 },
  S: { '06': 6.35, '07': 7.94, '09': 9.525, 12: 12.7, 15: 15.875, 19: 19.05, 25: 25.4 },
  T: { '06': 3.97, '08': 4.76, '09': 5.56, 11: 6.35, 13: 7.94, 16: 9.525, 22: 12.7, 27: 15.875, 33: 19.05 },
  V: { '08': 4.76, 11: 6.35, 13: 7.94, 16: 9.525, 22: 12.7 },
  W: { '02': 3.97, '03': 5.56, '04': 6.35, '05': 7.94, '06': 9.525, '08': 12.7, 10: 15.875, 13: 19.05 },
};
const EPAISSEURS_ISO = { '01': 1.59, T1: 1.98, '02': 2.38, T2: 2.78, '03': 3.18, T3: 3.97, '04': 4.76, '05': 5.56, '06': 6.35, '07': 7.94, '09': 9.525 };
const DEPOUILLES_ISO = { A: 3, B: 5, C: 7, D: 15, E: 20, F: 25, G: 30, N: 0, P: 11 };
// Angle d'attaque du porte-outil. « A, F, G » : 90° dans la norme, 91° chez les fabricants.
const ATTAQUES_EXT = { A: 91, B: 75, D: 45, E: 60, G: 91, H: 107.5, J: 93, L: 95, N: 63, R: 75, S: 45, T: 60, V: 72.5 };
const ATTAQUES_INT = { F: 91, K: 75, L: 95, Q: 107.5, U: 93 };
// Ø de perçage mini habituel selon le Ø de la barre.
const ALESAGE_MINI = { 8: 11, 10: 13, 12: 16, 16: 20, 20: 25, 25: 32, 32: 40, 40: 50 };

const nombreRef = v => formatNombre(Math.round(v * 100) / 100);
// Met en majuscules et enlève espaces, tirets et barres. Le point décimal reste.
const nettoyerRef = texte =>
  String(texte || '')
    .toUpperCase()
    .replace(/,/g, '.')
    .replace(/[\s\-_/]+/g, '');

// Lit une référence de plaquette. Rend { outil, lignes: [[code, sens]], reste, alertes, complet } ou null si inconnue.
// outil : seulement les réglages que la référence donne vraiment.
function lirePlaquette(texte) {
  const ref = nettoyerRef(texte);
  return ref ? lirePlaquetteGorge(ref) || lirePlaquetteFilet(ref) || lirePlaquetteIso(ref) : null;
}

function lirePlaquetteIso(ref) {
  const m = ref.match(/^([A-Z])([A-Z])([A-Z])([A-Z])(.*)$/);
  if (!m || !(m[2] in DEPOUILLES_ISO) || !/[ABFGHJMNQRTUWX]/.test(m[4])) return null;
  const [, forme, depouille, , , suite] = m,
    f = FORMES_ISO[forme],
    type = m[1] + m[2] + m[3] + m[4];
  if (!f)
    return 'EHKLMOPR'.includes(forme) && /^\d/.test(suite)
      ? { outil: {}, lignes: [], alertes: [forme === 'R' ? "Plaquette ronde : l'appli ne sait pas encore l'utiliser." : 'Cette forme de plaquette n\'est pas encore dans l\'appli.'], reste: '', complet: false }
      : null;
  const outil = { k: 'tour', plq: type in PLAQUETTES ? type : formeConnue(forme, depouille) },
    lignes = [
      [forme, f[0]],
      [depouille, DEPOUILLES_ISO[depouille] ? 'Dépouille ' + DEPOUILLES_ISO[depouille] + '°' : 'Sans dépouille'],
    ],
    lu = { outil, lignes, alertes: [], reste: '', complet: false, forme, depouille };
  const taille = (cercle, code) => {
    outil.la = Math.round(cercle * f[2] * 10) / 10;
    lu.cercle = cercle;
    lignes.push([code, 'Arête ' + nombreRef(outil.la) + ' mm, cercle inscrit Ø' + nombreRef(cercle)]);
  };
  const rayon = (r, code) => {
    outil.r = r;
    lignes.push([code, 'Rayon ' + nombreRef(r) + ' mm']);
    lu.complet = true;
  };
  // écriture en pouces : CNMG 432 = cercle 4/8", épaisseur 3/16", rayon 2/64"
  const pouces = suite.match(/^(\d(?:\.5)?)\(?(\d(?:\.5)?)\)?([1-6])(?![\d.])(.*)$/);
  if (pouces && Object.values(CERCLES_ISO[forme]).some(c => Math.abs(c - (pouces[1] * 25.4) / 8) < 0.02)) {
    taille(Math.round((pouces[1] * 25400) / 8) / 1000, pouces[1]);
    lignes.push([pouces[2], 'Épaisseur ' + nombreRef((pouces[2] * 25.4) / 16) + ' mm']);
    rayon(Math.round(pouces[3] * 4) / 10, pouces[3]);
    return lu;
  }
  const n = suite.replace(/O/g, '0').match(/^(\d\d)?(\d\d|T\d)?(\d\d)?/);
  if (!n[1]) lu.reste = 'la taille, l\'épaisseur et le rayon';
  else if (!CERCLES_ISO[forme][n[1]]) lu.alertes.push('Taille ' + n[1] + ' inconnue pour cette forme.');
  else {
    taille(CERCLES_ISO[forme][n[1]], n[1]);
    if (!n[2]) lu.reste = "l'épaisseur et le rayon";
    else {
      lignes.push([n[2], EPAISSEURS_ISO[n[2]] ? 'Épaisseur ' + nombreRef(EPAISSEURS_ISO[n[2]]) + ' mm' : 'Épaisseur']);
      if (!n[3]) lu.reste = 'le rayon';
      else if (n[3] === '00') lu.alertes.push('Rayon 00 : arête vive. Tape le rayon réel dans la fiche.');
      else if (+n[3] > 32) lu.alertes.push('Rayon ' + n[3] + ' inconnu.');
      else rayon(+n[3] / 10, n[3]);
    }
  }
  return lu;
}

// Même forme dans la liste de l'appli : les plaquettes sans dépouille d'un côté, les autres de l'autre.
const formeConnue = (forme, depouille) => {
  const memes = Object.keys(PLAQUETTES).filter(p => p[0] === forme);
  return memes.find(p => p[1] === depouille) || memes.find(p => (p[1] === 'N') === (depouille === 'N')) || memes[0];
};

// Filetage : 16ER 1.50 ISO, 11IR A60, 16ER AG60.
function lirePlaquetteFilet(ref) {
  const m = ref.match(/^(\d\d)([EI])([RL])M?(.*)$/);
  if (!m) return null;
  const [, taille, cote, main, suite] = m,
    lignes = [
      [taille, 'Taille ' + taille],
      [cote, cote === 'E' ? 'Extérieur' : 'Intérieur'],
      [main, main === 'R' ? 'À droite' : 'À gauche'],
    ],
    lu = { outil: { k: 'filet', cote: cote === 'E' ? 'ext' : 'int' }, lignes, alertes: [], reste: '', complet: true },
    // profil partiel : la lettre donne la plage de pas
    partiel = suite.match(/^(AG|A|G|N)(60|55)/),
    plages = { A: '0,5 à 1,5', AG: '0,5 à 3', G: '1,75 à 3', N: '3,5 à 5' },
    entier = suite.match(/^(\d+(?:\.\d+)?)(ISO|W|UN|NPT|BSPT|TR)?/);
  if (partiel) lignes.push([partiel[1] + partiel[2], 'Profil partiel ' + partiel[2] + '°, pas ' + plages[partiel[1]]]);
  else if (entier && entier[2] === 'ISO') lignes.push([entier[1], 'Pas ' + nombreRef(+entier[1]) + ' mm, 60°']);
  else if (!suite) lu.reste = 'le pas';
  if (/^(AG|A|G|N)55|W|NPT|BSPT|TR/.test(suite)) lu.alertes.push("L'appli ne calcule que les filetages métriques à 60°.");
  if (entier && entier[2] === 'UN') lu.alertes.push('Filetage en pouces : le nombre est en filets par pouce.');
  if (main === 'L') lu.alertes.push('Plaquette à gauche : vérifie le sens de broche.');
  return lu;
}

// Gorge et tronçonnage : chaque marque a son code. Deux familles courantes sont lues.
function lirePlaquetteGorge(ref) {
  let m = ref.match(/^M[GR][MG]N(\d)(\d\d)?/), // MGMN 300 = 3 mm
    w = m && +m[1] + (m[2] ? +m[2] / 100 : 0);
  if (!m) {
    m = ref.match(/^N123[A-Z]\d?(\d\d)(\d\d)/); // N123H2-0400 = 4 mm
    w = m && +m[1] + +m[2] / 100;
  }
  if (!m || !(w > 0) || w > 12) return null;
  return {
    outil: { k: 'gorge', w },
    lignes: [[m[0].slice(0, 4), 'Gorge et tronçonnage'], [m[0].slice(4), 'Largeur ' + nombreRef(w) + ' mm']],
    alertes: /^MR/.test(ref) ? ["Plaquette à bout rond : l'appli la calcule comme un bout droit."] : [],
    reste: '',
    complet: true,
  };
}

// Lit une référence de porte-outil ou de barre d'alésage. Même résultat que lirePlaquette, plus « prend » : la plaquette attendue.
// broche : 3 ou 4 (M3 / M4). Un outil à droite coupe vers le mandrin en M3 ; en M4 c'est l'outil à gauche.
function lirePorteOutil(texte, broche = 3) {
  const ref = nettoyerRef(texte),
    barre = ref.match(/^([A-Z])(\d\d)([A-Z])([CDEMPSTW][CDSTVW][A-Z][ABCDEFGNP][RLN].*)$/),
    m = (barre ? barre[4] : ref).match(/^([ACDEMPSTW])([CDSTVW])([A-Z])([ABCDEFGNP])([RLN])(.*)$/);
  if (!m) return null;
  const [, , forme, style, depouille, main, suite] = m,
    attaque = (barre ? ATTAQUES_INT : ATTAQUES_EXT)[style],
    outil = { k: 'tour', cote: barre ? 'int' : 'ext' },
    lignes = [],
    alertes = [],
    dims = suite.replace(/O/g, '0').match(barre ? /^()()()(\d\d)?/ : /^(\d\d)?(\d\d)?([A-Z])?(\d\d)?/);
  if (barre) {
    const mini = ALESAGE_MINI[+barre[2]];
    lignes.push([barre[1] + barre[2], "Barre d'alésage Ø" + +barre[2]]);
    if (mini) {
      outil.dmin = mini;
      lignes.push(['', 'Entre dans un trou de Ø' + mini + ' environ : vérifie au catalogue']);
    }
  }
  lignes.push([forme, 'Prend une plaquette ' + forme + ' (' + FORMES_ISO[forme][0].toLowerCase() + ')']);
  if (attaque) {
    outil.kr = attaque;
    lignes.push([style, "Angle d'attaque " + nombreRef(attaque) + '°']);
  } else alertes.push("Style « " + style + " » : je ne connais pas son angle d'attaque. Vérifie-le dans la fiche.");
  if (main === 'N') alertes.push("Outil neutre : choisis toi-même le sens de coupe dans la fiche.");
  else {
    outil.sens = (main === 'R') === (broche !== 4) ? 'd' : 'g';
    lignes.push([main, (main === 'R' ? 'À droite' : 'À gauche') + ' : en M' + (broche === 4 ? 4 : 3) + ', coupe vers ' + (outil.sens === 'd' ? 'le mandrin' : 'la pointe')]);
  }
  if (dims && dims[2]) lignes.push([dims[1] + dims[2], 'Corps ' + +dims[1] + ' × ' + +dims[2] + ' mm']);
  const cercle = dims && dims[4] ? CERCLES_ISO[forme][dims[4]] : undefined;
  if (cercle) lignes.push([dims[4], 'Pour une plaquette de ' + dims[4]]);
  return { outil, lignes, alertes, reste: '', complet: true, prend: { forme, depouille, cercle, taille: dims && dims[4] } };
}

// Réunit les deux références. Rend { outil, plaquette, porte, alertes, complet }.
function lireReferences(refPlaquette, refPorte, broche = 3) {
  const plaquette = lirePlaquette(refPlaquette),
    porte = lirePorteOutil(refPorte, broche),
    alertes = [...(plaquette ? plaquette.alertes : []), ...(porte ? porte.alertes : [])];
  if (plaquette && porte && plaquette.outil.k !== 'tour') {
    if (plaquette.outil.k) alertes.push("Ce porte-outil est fait pour une plaquette de tournage, pas pour celle-ci.");
    return { plaquette, porte: null, alertes, outil: { ...plaquette.outil }, complet: plaquette.complet };
  }
  if (plaquette && porte && plaquette.forme) {
    const p = porte.prend;
    if (p.forme !== plaquette.forme) alertes.push('Ces deux références ne vont pas ensemble : le porte-outil prend une plaquette ' + p.forme + ', la tienne est une ' + plaquette.forme + '.');
    else if (p.depouille !== plaquette.depouille) alertes.push('Dépouille différente : le porte-outil attend ' + p.forme + p.depouille + ', la plaquette est ' + plaquette.forme + plaquette.depouille + '.');
    else if (p.cercle && plaquette.cercle && Math.abs(p.cercle - plaquette.cercle) > 0.02) alertes.push('Taille différente : le porte-outil est prévu pour une plaquette de ' + p.taille + '.');
  }
  return { plaquette, porte, alertes, outil: { ...(porte ? porte.outil : {}), ...(plaquette ? plaquette.outil : {}) }, complet: !!plaquette && plaquette.complet };
}
