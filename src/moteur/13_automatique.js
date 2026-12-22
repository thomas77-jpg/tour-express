// Tour Express - Gamme automatique et matière restante
//
// Le bouton « Automatique » : ajoute les opérations qui manquent, puis regarde s'il reste du brut
// que la plaquette n'a pas pu atteindre. S'il en reste, essaie les autres outils de la tourelle
// (outil à gauche, plaquette plus pointue...) et garde celui qui en enlève le plus.
// Si aucun outil monté ne passe, dit lequel il faudrait.
//
// Les fonctions « function* » rendent la main entre deux essais (yield), pour que l'écran
// ne reste pas figé pendant la recherche.

// Côtés traités : opération d'ébauche, opération de finition, faces du profil concernées.
const COTES_RESIDUEL = [
  { ebauche: 'rext', finition: 'fext', cote: 'ext', faces: ['ext', 'face'], nom: 'extérieur' },
  { ebauche: 'rint', finition: 'fint', cote: 'int', faces: ['int'], nom: 'intérieur' },
];
// En dessous de ces surfaces (mm² dans le plan de coupe), on considère qu'il ne reste rien d'utile à enlever.
const SEUIL_EBAUCHE = 1.5,
  SEUIL_FINITION = 0.15;

// Outils courants, essayés seulement quand rien ne convient dans la liste de l'utilisateur.
const OUTILS_CONSEILLES = [
  { plq: 'DNMG', kr: 93, r: 0.4, sens: 'd' },
  { plq: 'DNMG', kr: 93, r: 0.4, sens: 'g' },
  { plq: 'VNMG', kr: 93, r: 0.4, sens: 'd' },
  { plq: 'VNMG', kr: 93, r: 0.4, sens: 'g' },
];

// Matière laissée sur le profil : surface en trop (mm²) après la dernière ébauche et à la fin.
// Plus rapide que controlerProgramme, car sans la grille.
function mesurerRestes(piece, outils) {
  const parcours = genererParcours(piece, outils),
    mesure = { parcours, erreur: parcours.E.length > 0 || !parcours.ops.length, ebauche: {}, finition: {}, zEbauche: {}, zFinition: {} };
  if (mesure.erreur) return mesure;
  const programme = ecrireProgramme(piece, parcours, 'haas'),
    mouvements = mouvementsCentreBec(relireProgramme(programme.L, programme.M, piece, parcours), parcours),
    peau = surepaisseurs(piece, parcours, mouvements);
  if (!peau) return mesure;
  const kinds = parcours.ops.map(o => o.kind);
  // additionne ce qui dépasse « permis » et note les Z concernés. Les bandes plus courtes que « mini »
  // sont ignorées : dans un angle ou au bout du profil, le rayon de bec laisse toujours un petit rien.
  const compter = (rang, faces, permis, mini) => {
    let surface = 0;
    const listeZ = [];
    peau.bandes(rang);
    for (const bande of peau.groupe(q => faces.includes(q.sd) && !q.tronc && q.t > q.bec && q.t > permis(q))) {
      if (bande.L < mini) continue;
      for (const q of bande.p) {
        surface += (q.t - permis(q)) * q.L;
        listeZ.push(q.c.z);
      }
    }
    return [surface, listeZ];
  };
  for (const c of COTES_RESIDUEL) {
    const jE = kinds.lastIndexOf(c.ebauche);
    if (jE >= 0) {
      const suite = mouvements.findIndex(m => m.n > jE),
        passe = parcours.ops[jE].c.ap || 2;
      [mesure.ebauche[c.cote], mesure.zEbauche[c.cote]] = compter(suite < 0 ? mouvements.length : suite, [c.cote], q => q.s + passe + 0.3, 0.8);
    }
    if (kinds.includes(c.finition))
      [mesure.finition[c.cote], mesure.zFinition[c.cote]] = compter(mouvements.length, c.faces, q => Math.max(0.06, q.bec, q.pq ? q.pq + 0.06 : 0), 0.15);
  }
  return mesure;
}

// Ajoute à la gamme les opérations que le profil demande et qui n'y sont pas, à leur place habituelle.
function ajouterManquantes(piece, contour, outils) {
  const ops = piece.ops.slice();
  for (const o of gammeAutomatique(piece, contour, outils).filter(o => !ops.some(q => q.k === o.k))) {
    const k = ops.findIndex(q => ORDRE_OPERATIONS.indexOf(q.k) > ORDRE_OPERATIONS.indexOf(o.k));
    k < 0 ? ops.push(o) : ops.splice(k, 0, o);
  }
  return ops;
}

// Largeurs de plaquettes à gorge courantes, de la plus large à la plus étroite.
const LARGEURS_GORGE = [3, 2.5, 2, 1.5, 1];

// Outil à gorge trop large pour la gorge la plus étroite (M10 et moins avec une gorge DIN 76, par exemple) :
// prend le plus large qui passe dans la liste. S'il n'y en a pas, l'ajoute à « manques » avec sa largeur.
function ajusterOutilsGorge(ops, contour, outils, manques) {
  return ops.map(o => {
    if (!GORGES[o.k] || o.pa || o.pb) return o;
    const angle = c => (c ? c.v : 0),
      maxi = Math.min(...contour.G.filter(g => g.sd === GORGES[o.k]).map(g => g.w - angle(g.c[1]) - angle(g.c[2]))),
      passe = t => t.w <= maxi + 1e-6,
      actuel = outils.find(t => t.id === o.tool);
    if (!(maxi < 1e6) || !actuel || passe(actuel)) return o;
    const mieux = outils
      .filter(t => outilCompatible(o, t) && passe(t) && !penteTronc(t))
      .sort((a, b) => !!a.nm - !!b.nm || b.w - a.w)[0];
    if (mieux) return { ...o, tool: mieux.id };
    const w = LARGEURS_GORGE.find(l => l <= maxi + 1e-6),
      cote = GORGES[o.k],
      nom = w ? 'Gorge ' + { ext: 'ext.', int: 'int.', face: 'de face' }[cote] + ' ' + formatNombre(w) + ' mm' : nomOutilDemande(o.k);
    manques.push({
      nom,
      raison: 'pour : ' + OPERATIONS[o.k][0].toLowerCase() + ' (' + formatNombre(Math.round(maxi * 100) / 100) + ' mm maxi)',
      ...(w ? { outil: { k: 'gorge', cote, nom, m: actuel.m || 3, w } } : {}),
    });
    return o;
  });
}

// La barre d'alésage doit entrer dans le trou percé. Prend un foret assez gros s'il y en a un dans la liste,
// sinon dit lequel il faut. Si le Ø mini de la barre n'est pas rempli, « barre » le demande.
function ajusterForet(ops, contour, piece, outils, bilan) {
  const perces = ops.filter(o => o.k === 'perc'),
    trouver = o => outils.find(t => t.id === o.tool),
    barres = ops.filter(o => o.k === 'rint' || o.k === 'fint').map(trouver).filter(Boolean),
    rayons = contour.turn.filter(s => coteDuSegment(contour, s) === 'int').flatMap(s => polyligne([s]).map(p => p.x)).filter(x => x > 0.01),
    foret = perces.length === 1 && trouver(perces[0]);
  if (!foret || !barres.length || !rayons.length || piece.brut.d0 > 0) return ops;
  const inconnue = barres.find(t => !(t.dmin > 0));
  if (inconnue) bilan.barre = { id: inconnue.id, t: inconnue.t, nom: inconnue.nom, trou: foret.dia };
  const barre = barres.reduce((a, t) => ((t.dmin || 0) > (a.dmin || 0) ? t : a)),
    mini = (barre.dmin || 0) + 0.4,
    maxi = 2 * Math.min(...rayons) - 0.4 + 1e-9;
  if (!(barre.dmin > 0) || foret.dia >= mini - 1e-9) return ops;
  const mieux = outils
    .filter(t => t.k === 'foret' && ['hss', 'carb', 'plaq'].includes(t.ft) && t.dia >= mini - 1e-9 && t.dia <= maxi)
    .sort((a, b) => !!a.nm - !!b.nm || b.dia - a.dia)[0];
  if (mieux) return ops.map(o => (o === perces[0] ? { ...o, tool: mieux.id, c: {} } : o));
  const raison = 'T' + barre.t + ' ' + barre.nom + ' demande un trou de Ø' + formatNombre(barre.dmin) + ' mini';
  if (mini > maxi) bilan.manques.push({ nom: "Barre d'alésage plus petite", raison: raison + ', la pièce a un trou de Ø' + formatNombre(2 * Math.min(...rayons)) });
  else {
    const dia = Math.min(Math.floor(maxi * 10) / 10, Math.ceil(mini)),
      ft = dia > 20 ? 'plaq' : 'hss',
      nom = FORETS[ft][0] + ' Ø' + formatNombre(dia);
    bilan.manques.push({ nom, raison, outil: { k: 'foret', cote: 'axe', nom, m: 3, ft, dia, pt: FORETS[ft][1] } });
  }
  return ops;
}

const nouvelIdOp = () => 'r' + Math.random().toString(36).slice(2, 9);

// Essaie un outil en reprise, juste après la dernière opération du même type.
// Renvoie la meilleure gamme obtenue avec cet outil, ou null s'il n'apporte rien.
function essayerReprise(piece, outils, type, outil, zConcernes, valeur) {
  const rang = piece.ops.map(o => o.k).lastIndexOf(type),
    modele = piece.ops[rang],
    base = { id: nouvelIdOp(), k: type, tool: outil.id, c: { ...(modele.c || {}) } };
  const avec = ajouts => ({ ...piece, ops: [...piece.ops.slice(0, rang + 1), ...ajouts, ...piece.ops.slice(rang + 1)] });
  // un premier calcul sur tout le profil donne les zones de matière restante
  const entier = avec([base]),
    premiere = mesurerRestes(entier, outils),
    zones = ((premiere.parcours.resi || {})[base.id] || []).filter(z => zConcernes.some(q => q <= z.a.z + 0.2 && q >= z.b.z - 0.2)),
    aGauche = estOutilAGauche(outil),
    groupe = zones.length > 1 ? nouvelIdOp() : undefined;
  const candidats = [];
  if (zones.length && zones.length <= 4) {
    const ajouts = zones.map((z, i) => ({
      ...base,
      c: { ...base.c },
      id: i ? nouvelIdOp() : base.id,
      ...(groupe ? { u: groupe } : {}),
      pa: aGauche ? z.kb : z.ka,
      pb: aGauche ? z.ka : z.kb,
    }));
    const p = avec(ajouts);
    candidats.push([p, mesurerRestes(p, outils)]);
  }
  candidats.push([entier, premiere]);
  let meilleur = null;
  for (const [p, m] of candidats) {
    if (m.erreur) continue;
    const v = valeur(m);
    // tout le profil seulement s'il fait nettement mieux que les zones : il refait des passes à vide
    if (!meilleur || v < meilleur.v - Math.max(0.3, meilleur.v * 0.3)) meilleur = { piece: p, mesure: m, v };
  }
  return meilleur && type[0] === 'f' ? elargirReprise(meilleur, outils, base.id, outil, valeur) : meilleur;
}

// Finition en reprise : s'il reste un petit rien juste après la zone (le chanfrein ou le rayon du bord,
// que l'autre outil n'a pas pu finir), prolonge la zone pour le finir.
function elargirReprise(essai, outils, id, outil, valeur) {
  if (essai.v < 0.005) return essai;
  const rang = essai.piece.ops.findIndex(o => o.id === id),
    o = essai.piece.ops[rang];
  if (!o || !o.pa) return essai;
  const zones = (essai.mesure.parcours.resi || {})[id],
    points = sommets(essai.piece, construireContour(essai.piece), o, outil, zones),
    trouve = cle => points.findIndex(p => p.k === cle);
  let meilleur = essai;
  for (const [bout, pasListe] of [['pb', trouve(o.pb) < trouve(o.pa) ? -1 : 1], ['pa', trouve(o.pb) < trouve(o.pa) ? 1 : -1]]) {
    const n = trouve(o[bout]);
    let trajet = 0;
    // la zone peut s'arrêter au milieu d'une face : on avance de trois points au plus
    for (let e = 1; n >= 0 && e <= 3 && meilleur.v >= 0.005; e++) {
      const a = points[n + pasListe * (e - 1)],
        b = points[n + pasListe * e];
      if (!b || (trajet += Math.hypot(a.x - b.x, a.z - b.z)) > 15) break;
      const piece = { ...meilleur.piece, ops: meilleur.piece.ops.map(q => (q.id === id ? { ...q, [bout]: b.k } : q)) },
        mesure = mesurerRestes(piece, outils);
      if (!mesure.erreur && valeur(mesure) < meilleur.v * 0.5) meilleur = { piece, mesure, v: valeur(mesure) };
    }
  }
  return meilleur;
}

// Bouton « Automatique ». Rend { ops, ajouts, reprises, manques } :
// - ajouts : noms des opérations ajoutées ; reprises : outils ajoutés pour la matière restante ;
// - manques : [{ nom, raison, outil (à créer), id (outil existant à monter) }].
function* gammeComplete(pieceRecue, outils) {
  const piece0 = { ...pieceRecue, ops: (pieceRecue.ops || []).map(o => ({ ...o })) },
    sansOutil = piece0.ops.filter(o => !outils.some(t => t.id === o.tool)); // un outil ajouté depuis peut leur convenir
  const contour = construireContour(piece0),
    montes = outils.filter(t => !t.nm),
    bilan = { ops: piece0.ops, ajouts: [], reprises: [], manques: [] };
  if (contour.E.length || !contour.turn.length) return bilan;
  const parPreference = [...montes, ...outils.filter(t => t.nm)];
  let piece = { ...piece0, ops: ajouterManquantes(piece0, contour, parPreference) };
  piece.ops = ajusterOutilsGorge(piece.ops, contour, parPreference, bilan.manques);
  piece.ops = ajusterForet(piece.ops, contour, piece, parPreference, bilan);
  bilan.ops = piece.ops;
  bilan.ajouts = piece.ops
    .filter(o => !piece0.ops.includes(o) || (sansOutil.includes(o) && outils.some(t => t.id === o.tool)))
    .map(o => OPERATIONS[o.k][0]);
  for (const o of piece.ops) {
    const t = outils.find(q => q.id === o.tool);
    if (o.k === 'tronc' && t && !/tron/i.test(t.nom))
      bilan.manques.push({ nom: 'Outil à tronçonner', raison: 'T' + t.t + ' ' + t.nom + ' est pris à la place : vérifie qu\'il descend assez' });
    if (o.k === 'perc' && !t && contour.turn.some(s => coteDuSegment(contour, s) === 'int')) {
      const dia = trouDuProfil(contour, outils).diametre,
        nom = 'Foret HSS Ø' + formatNombre(dia);
      bilan.manques.push({ nom, raison: 'pour le perçage', outil: { k: 'foret', cote: 'axe', nom, m: 3, ft: 'hss', dia, pt: 118 } });
    } else if (!t || !outilCompatible(o, t)) bilan.manques.push({ nom: nomOutilDemande(o.k), raison: 'pour : ' + OPERATIONS[o.k][0].toLowerCase() });
    else if (t.nm && !bilan.manques.some(m => m.id === t.id)) bilan.manques.push({ id: t.id, nom: t.nom, raison: 'pour : ' + OPERATIONS[o.k][0].toLowerCase() });
  }
  yield 'Mesure du brut restant…';
  let mesure = mesurerRestes(piece, outils);
  if (mesure.erreur) return bilan;

  // une reprise arrière est déjà dans la gamme et suffit : inutile de reproposer une ébauche à gauche
  const dejaRepris = piece.ops.some(o => o.k === 'dext') && !((mesure.finition.ext || 0) > SEUIL_FINITION);
  const dejaConseille = new Set();
  const etapesReste = COTES_RESIDUEL.flatMap(c => [[c, c.ebauche, SEUIL_EBAUCHE, 'ebauche'], [c, c.finition, SEUIL_FINITION, 'finition']]);
  for (const [c, type, seuil, cle] of etapesReste) {
    const valeur = m => m[cle][c.cote] || 0,
      zones = m => m[cle === 'ebauche' ? 'zEbauche' : 'zFinition'][c.cote] || [];
    if (!piece.ops.some(o => o.k === type) || (c.cote === 'ext' && dejaRepris)) continue;
    // au plus deux outils de reprise par type d'opération
    for (let tour = 0; tour < 2 && valeur(mesure) > seuil; tour++) {
      const pris = new Set(piece.ops.filter(o => o.k === type).map(o => o.tool)),
        essais = montes.filter(t => !pris.has(t.id) && outilCompatible({ k: type }, t) && (cle === 'ebauche' || t.r < 0.8));
      const reussis = [];
      for (const t of essais) {
        yield OPERATIONS[type][0] + ' : essai de T' + t.t + ' ' + t.nom + '…';
        const r = essayerReprise(piece, outils, type, t, zones(mesure), valeur);
        if (r && r.v < valeur(mesure) * 0.7) reussis.push({ ...r, outil: t });
      }
      reussis.sort((a, b) => a.v - b.v);
      let garde = null;
      for (const r of reussis) {
        yield 'Contrôle de T' + r.outil.t + ' ' + r.outil.nom + '…';
        if (!calculerProgramme(r.piece, outils, 'haas').erreurs.length) {
          garde = r;
          break;
        }
      }
      if (!garde) break;
      piece = garde.piece;
      mesure = garde.mesure;
      bilan.reprises.push({ outil: garde.outil, type });
    }
  }

  // brut derrière un épaulement : l'outil à tronçonner ou à gorge peut-il le finir ?
  if ((mesure.finition.ext || 0) > SEUIL_FINITION) {
    const choix = yield* chercherRepriseGorge(piece, outils, mesure);
    if (choix) bilan.gorge = choix;
  }

  // il en reste encore : quel outil faudrait-il ?
  const reglee = !!bilan.gorge;
  // reprise déjà faite avec une coupe inclinée, et il reste un coin : c'est un outil droit qu'il faut
  const incline = !reglee && (mesure.finition.ext || 0) > SEUIL_FINITION && piece.ops.filter(o => o.k === 'dext').map(o => outils.find(t => t.id === o.tool)).find(t => t && penteTronc(t) > 0);
  if (incline) bilan.manques.push(gorgeDroite(incline, etendueZ(mesure.zFinition.ext || [0])));
  for (const [c, type, seuil, cle] of etapesReste) {
      const valeur = m => m[cle][c.cote] || 0,
        zones = m => m[cle === 'ebauche' ? 'zEbauche' : 'zFinition'][c.cote] || [];
      if (!piece.ops.some(o => o.k === type) || (c.cote === 'ext' && (dejaRepris || incline))) continue;
      // la reprise à la gorge suffit : on ne cherche plus que l'outil à gauche, pour laisser le choix
      if (c.cote === 'ext' && reglee && cle === 'ebauche') continue;
      if (valeur(mesure) <= seuil) continue;

      // il en reste : quel outil ferait mieux ? d'abord les outils non montés, puis les outils courants
      const pris = new Set(piece.ops.filter(o => o.k === type).map(o => o.tool)),
        idLibre = 1e6,
        pistes = [
          ...outils.filter(t => t.nm && !pris.has(t.id) && outilCompatible({ k: type }, t)),
          ...OUTILS_CONSEILLES.filter(q => !(c.cote === 'ext' && reglee) || q.sens === 'g').map((q, i) => ({ id: idLibre + i, k: 'tour', cote: c.cote, nom: nomPlaquette(q, c.nom), t: 90 + i, d: 90 + i, m: 3, marge: 2, ...q, conseil: true })),
        ];
      let mieux = null;
      for (const t of pistes) {
        // un outil de la liste qui suffit passe avant un outil à acheter
        if (t.conseil && mieux && (!mieux.outil.conseil || mieux.v <= seuil)) break;
        yield 'Recherche de l\'outil qui passerait : ' + t.nom + '…';
        const r = essayerReprise(piece, [...outils, t], type, t, zones(mesure), valeur);
        if (r && r.v < valeur(mesure) * 0.5 && (!mieux || r.v < mieux.v * 0.7)) mieux = { ...r, outil: t };
        if (mieux && mieux.v <= seuil) break; // il finit tout : inutile d'en essayer d'autres
      }
      const raison = 'pour le brut restant en ' + (cle === 'ebauche' ? 'ébauche' : 'finition') + ', vers ' + etendueZ(zones(mesure));
      if (!mieux) {
        // la finition répéterait le même message que l'ébauche
        if (!dejaConseille.has(c.cote)) bilan.manques.push({ nom: 'Aucune plaquette ne passe', raison: raison + ' : fais cette zone en gorge', aucun: true, reste: c.cote });
      } else {
        const cleConseil = mieux.outil.conseil ? mieux.outil.nom : mieux.outil.id,
          connu = bilan.manques.find(m => m.cle === cleConseil);
        if (connu) connu.raison = connu.raison.replace('en ébauche', 'en ébauche et en finition');
        else {
          const { conseil, ...outil } = mieux.outil;
          bilan.manques.push({ cle: cleConseil, nom: outil.nom, raison, reste: c.cote, ...(conseil ? { outil } : { id: outil.id }) });
        }
      }
      dejaConseille.add(c.cote);
    }
  bilan.ops = piece.ops;
  return bilan;
}

// Brut laissé derrière un épaulement : un outil à gorge ou à tronçonner de la tourelle peut-il le finir ?
// Rend { outil, ops, temps, z } pour le meilleur, ou null. Rien n'est ajouté tout seul : c'est l'utilisateur qui choisit.
function* chercherRepriseGorge(piece, outils, mesure) {
  const avant = calculerProgramme(piece, outils, 'haas');
  if (avant.erreurs.length) return null;
  const zBout = Math.min(...construireContour(piece).raw.map(s => s.p1.z));
  const base = piece.ops.filter(o => o.k !== 'dext'),
    rang = base.findIndex(o => o.k === 'tronc'),
    essais = [];
  for (const t of outils.filter(t => !t.nm && outilCompatible({ k: 'dext' }, t))) {
    yield 'Brut restant : essai de T' + t.t + ' ' + t.nom + '…';
    const op = { id: nouvelIdOp(), k: 'dext', tool: t.id, c: {} },
      ops = rang < 0 ? [...base, op] : [...base.slice(0, rang), op, ...base.slice(rang)],
      m = mesurerRestes({ ...piece, ops }, outils);
    if (m.erreur || !((m.finition.ext || 0) < mesure.finition.ext * 0.5)) continue;
    const c = calculerProgramme({ ...piece, ops }, outils, 'haas');
    if (c.erreurs.length || c.controle.E.length) continue;
    // ce que le contrôle complet voit encore sur l'extérieur
    const encore = c.controle.restes.filter(r => r.op !== undefined && ['fext', 'rext'].includes(c.parcours.ops[r.op].kind)).flatMap(r => r.b.flatMap(b => b.p)).filter(p => !(Math.abs(p.n.x) < 0.1 && p.c.z < zBout + 0.05)); // le téton de tronçonnage n'est pas un reste de tournage
    const coins = c.parcours.ops.find(o => o.kind === 'dext').zones.map(z => z.coin).filter(Boolean);
    essais.push({ outil: t, ops, reste: m.finition.ext || 0, propre: !encore.length && !coins.length, encore, coins, temps: tempsTotal(c.controle) - tempsTotal(avant.controle) });
  }
  // d'abord ce qui finit le mieux, puis le plus rapide (un outil déjà monté pour tronçonner évite un changement)
  // « propre » : le contrôle complet ne voit plus rien, même dans un piquage (un outil droit ne peut pas en suivre la pente)
  essais.sort((a, b) => b.propre - a.propre || (Math.abs(a.reste - b.reste) > SEUIL_FINITION ? a.reste - b.reste : a.temps - b.temps));
  if (!essais[0]) return null;
  const { encore, coins, ...choix } = essais[0],
    complet = choix.propre && choix.reste <= SEUIL_FINITION,
    restera = !complet && encore.length + coins.length ? resumeReste(encore, coins) : null;
  return { ...choix, z: etendueZ(mesure.zFinition.ext || [0]), complet, restera, manque: restera && penteTronc(choix.outil) > 0 ? gorgeDroite(choix.outil, restera.z) : null };
}

// Épaisseur laissée et où : une étendue par coin. L'épaisseur se lit au-dessus du profil, pas le long d'une paroi
// (là, on mesurerait toute la longueur de la gorge).
function resumeReste(points, coins) {
  const dessus = points.filter(p => p.n.x > 0.5 && p.t < 1e6),
    zones = [];
  for (const z of [...points.map(p => p.c.z), ...coins.flatMap(c => [c.z[0], (2 * c.z[0] + c.z[1]) / 3, (c.z[0] + 2 * c.z[1]) / 3, c.z[1]])].sort((a, b) => b - a)) {
    const q = zones.at(-1);
    if (q && q.at(-1) - z < 1.6) q.push(z);
    else zones.push([z]);
  }
  return { v: Math.max(0, ...dessus.map(p => p.t), ...coins.map(c => c.v)), z: zones.map(etendueZ).join(' et ') };
}

// Une coupe inclinée ne descend pas dans le coin côté mandrin d'une gorge : il faut un outil droit.
const gorgeDroite = (outil, z) => {
  const nom = 'Gorge ext. ' + formatNombre(outil.w) + ' mm';
  return {
    nom: 'Outil à gorge droit',
    raison: 'la coupe de T' + outil.t + ' est inclinée, elle laisse un coin vers ' + z,
    reste: 'ext',
    outil: { k: 'gorge', cote: 'ext', nom, m: outil.m || 3, w: outil.w },
  };
};

const nomPlaquette = (q, cote) => 'Outil ' + cote + (q.sens === 'g' ? ' à gauche ' : ' à droite ') + q.plq + ' R' + formatNombre(q.r);
const etendueZ = L => {
  const a = Math.max(...L),
    b = Math.min(...L),
    z = v => 'Z' + formatNombre(Math.round(v * 10) / 10);
  return a - b < 0.5 ? z(a) : z(a) + ' à ' + z(b);
};
const nomOutilDemande = k => {
  const [, genre, cote] = OPERATIONS[k],
    noms = { tour: 'Outil de tournage', foret: 'Foret', gorge: 'Outil à gorge', filet: 'Outil à fileter', degag: 'Outil à dégagement 45°' };
  return noms[genre] + ({ ext: ' extérieur', int: ' intérieur', face: ' de face' }[cote] || '');
};
