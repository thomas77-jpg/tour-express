// Tour Express - Optimisation
//
// Le bouton « Optimiser ». Trois façons de gagner du temps, chacune vérifiée par la simulation :
// 1. Rouler plus vite à vide : l'outil passe souvent en avance de travail là où il n'y a plus de
//    matière. La trajectoire ne change pas, seulement la vitesse, et seulement là où l'outil est
//    loin de toute matière. Quand il ressort par le chemin qu'il vient de couper, ou passe près d'une
//    paroi sans la toucher, il reste en avance programmée, un peu plus rapide.
// 2. Ranger les opérations pour changer moins souvent d'outil.
// 3. Se passer du lissage en fin d'ébauche quand il n'apporte rien.
// Un changement qui ajoute une erreur, une alerte ou du brut restant est refusé.

// Distance mini entre l'outil et la matière pour rouler vite (mm). Plus grande contre le brut,
// dont la surface et le diamètre réels sont moins sûrs.
const MARGE_BRUT = 2,
  MARGE_USINE = 1;
const AVANCE_VIDE = 1; // mm/tr, pour les déplacements en biais (un G0 en biais n'est pas toujours droit sur la machine)
const AVANCE_RECUL = 0.3; // mm/tr, ressortie par le chemin déjà coupé ou passage près d'une paroi
const MARGE_PAROI = 0.2; // mm
const LONGUEUR_UTILE = 1.5; // en dessous, on ne coupe pas le déplacement en deux
const CONTRE_LE_BRUT = ['face', 'rext', 'rint', 'dext', 'tronc'];

// Forme de l'outil agrandie de la marge tout autour.
function formeElargie(forme, marge) {
  const p = [];
  for (const q of forme.pts)
    for (let k = 0; k < 12; k++) p.push({ x: q.x + (marge / Math.cos(Math.PI / 12)) * Math.sin((k * Math.PI) / 6), z: q.z + (marge / Math.cos(Math.PI / 12)) * Math.cos((k * Math.PI) / 6) });
  return enveloppeConvexe(p);
}

// Rejoue le programme et découpe chaque avance de travail en deux : à vide (vite) et près de la matière.
// Renvoie un nouveau parcours ; celui reçu n'est pas modifié.
function accelererAVide(piece, parcours, programme) {
  const mouvements = mouvementsCentreBec(relireProgramme(programme.L, programme.M, piece, parcours), parcours),
    grille = nouvelleGrille(piece),
    coupes = new Map(); // « opération/déplacement » -> morceaux [fin (0 à 1), allure]
  const large = parcours.ops.map(o => {
    const forme = o.sh || (o.sh = formeOutil(o));
    if (forme.thr || forme.drill) return null;
    const contreLeBrut = CONTRE_LE_BRUT.includes(o.kind);
    return {
      loin: formeElargie(forme, contreLeBrut ? MARGE_BRUT : MARGE_USINE),
      pres: contreLeBrut ? null : formeElargie(forme, Math.max(MARGE_PAROI, 2 * grille.c)),
    };
  });
  const touche = (contourOutil, a, b) => {
    let oui = false;
    const zone = enveloppeConvexe([...contourOutil.map(q => ajouter(q, a)), ...contourOutil.map(q => ajouter(q, b))]);
    parcourirLignes(grille, zone, (i, j0, j1) => {
      if (oui) return;
      for (let j = j0; j <= j1; j++)
        if (grille.a[i * grille.nz + j]) {
          oui = true;
          return;
        }
    });
    return oui;
  };
  // l'outil revient-il exactement sur le trajet qu'il vient de faire ?
  const recule = (avant, m, L) => {
    if (!avant || avant.n !== m.n || avant.k !== 'cut' || avant.comp) return false;
    const d = soustraire(avant.b, avant.a),
      l = longueur(d),
      e = soustraire(m.b, m.a);
    return l > 0.1 && L <= l + 1e-3 && produitScalaire(d, e) < 0 && Math.abs(produitVectoriel(d, e)) < 1e-3 * l * L;
  };
  let avant = null;
  for (const m of mouvements) {
    const [rang, k] = programme.M[m.i],
      source = parcours.ops[rang] && parcours.ops[rang].M[k],
      L = longueur(soustraire(m.b, m.a));
    // seulement les lignes droites en avance de travail, hors correction de rayon G41/G42
    if (m.k === 'cut' && !m.comp && source && source.g === 1 && !source.comp && large[m.n] && L >= LONGUEUR_UTILE) {
      const n = Math.ceil(L / 0.25),
        d = soustraire(m.b, m.a),
        morceaux = [],
        retour = recule(avant, m, L);
      for (let i = 0; i < n; i++) {
        const a = ajouter(m.a, d, i / n),
          b = ajouter(m.a, d, (i + 1) / n),
          { loin, pres } = large[m.n],
          allure = !touche(loin, a, b) ? 'vide' : retour || (pres && !touche(pres, a, b)) ? 'recul' : 'coupe',
          dernier = morceaux[morceaux.length - 1];
        if (dernier && dernier.allure === allure) dernier.fin = (i + 1) / n;
        else morceaux.push({ fin: (i + 1) / n, allure });
      }
      // un petit bout ne vaut pas une ligne de plus : il prend l'allure la plus lente d'à côté
      const ordre = ['coupe', 'recul', 'vide'];
      morceaux.forEach((q, i) => {
        const debut = i ? morceaux[i - 1].fin : 0;
        if (q.allure === 'coupe' || (q.fin - debut) * L >= LONGUEUR_UTILE) return;
        const voisins = [morceaux[i - 1], morceaux[i + 1]].filter(Boolean).map(v => ordre.indexOf(v.allure));
        if (voisins.length) q.allure = ordre[Math.min(ordre.indexOf(q.allure), ...voisins)];
      });
      const propres = [];
      for (const q of morceaux) {
        const dernier = propres[propres.length - 1];
        if (dernier && dernier.allure === q.allure) dernier.fin = q.fin;
        else propres.push({ ...q });
      }
      if (propres.some(q => q.allure !== 'coupe')) coupes.set(rang + '/' + k, propres);
    }
    enleverMatiere(grille, m, parcours);
    avant = m;
  }
  if (!coupes.size) return parcours;
  const ops = parcours.ops.map((o, rang) => {
    let position = null;
    const M = [];
    o.M.forEach((q, k) => {
      const morceaux = coupes.get(rang + '/' + k);
      if (!morceaux || !position) M.push(q);
      else {
        const droit = Math.abs(q.x - position.x) < 1e-6 || Math.abs(q.z - position.z) < 1e-6,
          arrondi = v => Math.round(v * 1000) / 1000;
        morceaux.forEach((p, i) => {
          const fin = i === morceaux.length - 1,
            x = fin ? q.x : Math.abs(q.x - position.x) < 1e-6 ? q.x : arrondi(position.x + (q.x - position.x) * p.fin),
            z = fin ? q.z : Math.abs(q.z - position.z) < 1e-6 ? q.z : arrondi(position.z + (q.z - position.z) * p.fin);
          if (p.allure === 'coupe') M.push({ ...q, x, z });
          else if (p.allure === 'recul') M.push({ ...q, x, z, f: Math.max(AVANCE_RECUL, q.f || 0), vide: true });
          else if (droit) M.push({ ...q, g: 0, f: undefined, x, z, vide: true });
          else M.push({ ...q, x, z, f: Math.max(AVANCE_VIDE, q.f || 0), vide: true });
        });
      }
      if (q.x !== undefined && q.z !== undefined && q.x !== null && q.z !== null) position = { x: q.x, z: q.z };
    });
    return { ...o, M, sh: undefined };
  });
  return { ...parcours, ops };
}

// Tout le calcul d'une pièce : parcours, programme, contrôle. C'est la seule porte d'entrée de l'interface.
// Si la pièce est optimisée (piece.vite) mais que le contrôle trouve alors une erreur ou plus de brut
// restant, on revient au parcours normal.
function calculerProgramme(piece, outils, commande) {
  const calcul = parcours => {
    const programme = ecrireProgramme(piece, parcours, commande),
      controle = controlerProgramme(piece, parcours, programme);
    return { parcours, programme, controle, erreurs: controle.E.slice() };
  };
  const parcours = genererParcours(piece, outils);
  if (parcours.E.length || !parcours.ops.length) return { parcours, programme: null, controle: null, erreurs: parcours.E.map(e => e.m) };
  if (piece.vite) {
    const rapide = accelererAVide(piece, parcours, ecrireProgramme(piece, parcours, commande));
    if (rapide !== parcours) {
      const essai = calcul(rapide);
      if (!essai.erreurs.length) return { ...essai, vite: true };
      parcours.ops.forEach(o => delete o.sh);
    }
  }
  return calcul(parcours);
}

const tempsTotal = c => c.tm.reduce((s, t) => s + t[0] + t[1], 0);
const changementsOutil = ops => ops.filter((o, i) => i && o.tool !== ops[i - 1].tool).length;

// Range les opérations pour rapprocher celles qui utilisent le même outil, sans casser l'ordre du métier :
// dressage, puis perçages et ébauches, puis finitions, puis gorges, dégagements et filetages, puis tronçonnage.
function rangerParOutil(ops) {
  const PHASE = { face: 0, perc: 1, rext: 1, rint: 1, fext: 2, fint: 2, gext: 3, gint: 3, gface: 3, neck: 3, ninn: 3, text: 4, tint: 4, dext: 4, tronc: 5 };
  const groupes = regrouperEnUnites(ops).map(u => ({ ops: u.ops, tool: u.ops[u.ops.length - 1].tool, k: u.ops[0].k, phase: PHASE[u.ops[0].k] }));
  // une gamme volontairement dans un autre ordre n'est pas touchée
  if (groupes.some((g, i) => i && g.phase < groupes[i - 1].phase)) return ops;
  // celles qui doivent rester l'une après l'autre : même type, ou même côté (perçage avec l'intérieur)
  const cote = g => (g.k === 'perc' ? 'int' : OPERATIONS[g.k][2]),
    liees = (a, b) => a.k === b.k || cote(a) === cote(b);
  const sortie = [];
  let reste = groupes.slice();
  while (reste.length) {
    const phase = reste[0].phase,
      possibles = reste.filter((g, i) => g.phase === phase && !reste.slice(0, i).some(q => liees(q, g))),
      precedent = sortie[sortie.length - 1],
      suivant = (precedent && possibles.find(g => g.ops[0].tool === precedent.tool)) || possibles[0];
    sortie.push(suivant);
    reste = reste.filter(g => g !== suivant);
  }
  const rangees = sortie.flatMap(g => g.ops);
  return changementsOutil(rangees) < changementsOutil(ops) ? rangees : ops;
}

// Bouton « Optimiser ». Rend { piece (optimisée), avant, apres, gains } ou { erreurs } si la gamme n'est pas saine.
function* optimiserGamme(piece0, outils, commande) {
  yield 'Contrôle de la gamme actuelle…';
  let piece = { ...piece0, vite: false };
  const depart = calculerProgramme(piece0, outils, commande);
  if (depart.erreurs.length || !depart.controle) return { erreurs: depart.erreurs };
  let actuel = piece0.vite ? calculerProgramme(piece, outils, commande) : depart;
  const gains = [],
    alertes = c => c.parcours.W.length + c.controle.W.length,
    noter = c => ({ temps: tempsTotal(c.controle), changements: changementsOutil(c.parcours.ops.map(o => o.o)), alertes: alertes(c) });
  const reste = p => {
    const m = mesurerRestes(p, outils);
    return Object.values(m.finition).reduce((a, b) => a + b, 0);
  };
  const resteDepart = reste(piece);
  const sain = (c, p) => !c.erreurs.length && c.controle && alertes(c) <= alertes(actuel) && reste(p) <= resteDepart + 0.02;

  yield "Ordre des opérations…";
  const rangees = rangerParOutil(piece.ops);
  if (rangees !== piece.ops) {
    const p = { ...piece, ops: rangees },
      c = calculerProgramme(p, outils, commande);
    if (sain(c, p) && tempsTotal(c.controle) <= tempsTotal(actuel.controle) + 1) {
      const n = changementsOutil(piece.ops) - changementsOutil(rangees);
      gains.push({ quoi: n + (n > 1 ? " changements d'outil" : " changement d'outil") + ' en moins', detail: 'opérations regroupées par outil' });
      piece = p;
      actuel = c;
    }
  }
  for (let i = 0; i < piece.ops.length; i++) {
    const o = piece.ops[i];
    if (!['rext', 'rint'].includes(o.k) || o.lis === 'non') continue;
    yield OPERATIONS[o.k][0] + ' : essai sans lissage…';
    const p = { ...piece, ops: piece.ops.map(q => (q === o ? { ...q, lis: 'non' } : q)) },
      c = calculerProgramme(p, outils, commande);
    if (sain(c, p) && tempsTotal(c.controle) < tempsTotal(actuel.controle) - 1) {
      gains.push({ quoi: OPERATIONS[o.k][0] + ' sans lissage', detail: 'il n\'enlevait rien d\'utile', temps: tempsTotal(actuel.controle) - tempsTotal(c.controle) });
      piece = p;
      actuel = c;
    }
  }
  yield 'Passages à vide…';
  const p = { ...piece, vite: true },
    c = calculerProgramme(p, outils, commande);
  if (c.vite && sain(c, p) && tempsTotal(c.controle) < tempsTotal(actuel.controle) - 0.5) {
    gains.push({ quoi: 'Passages à vide accélérés', detail: 'même trajectoire, à plus de ' + MARGE_USINE + ' mm de la matière (' + MARGE_BRUT + ' mm du brut)', temps: tempsTotal(actuel.controle) - tempsTotal(c.controle) });
    piece = p;
    actuel = c;
  }
  return { piece, avant: noter(depart), apres: noter(actuel), gains };
}
