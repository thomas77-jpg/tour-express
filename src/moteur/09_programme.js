// Tour Express - Écriture du programme
//
// Transforme les parcours en code G pour Haas, Fanuc, Siemens ou ISO seul.

// Commandes numériques proposées.
const COMMANDES = { haas: 'Haas', fanuc: 'Fanuc', siem: 'Siemens', iso: 'ISO seul' };

// Texte sans accents ni parenthèses, en majuscules, utilisable dans un commentaire de programme.
const texteMachine = texte =>
  texte
    .normalize('NFD')
    .replace(/[Øø]/g, 'D')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/[()]/g, ' ')
    .toUpperCase()
    .trim(); // Nombre écrit au millième. avecPoint : garde le point décimal (« 12. »), comme sur Fanuc et Haas.
function formatCoordonnee(valeur, avecPoint) {
  let texte = (Math.round(valeur * 1000) / 1000 + 0).toFixed(3).replace(/0+$/, '');
  if (avecPoint) {
    if (texte === '-0.') texte = '0.';
    return texte;
  }
  texte = texte.replace(/\.$/, '');
  return texte === '-0' ? '0' : texte;
}

// Nombre écrit à la façon Siemens (« .5 » au lieu de « 0.5 »).
const formatCoordonneeSiemens = valeur => formatCoordonnee(valeur, 0).replace(/^(-?)0\./, '$1.');

// Écrit le programme en code G pour la commande choisie.
// Renvoie L = lignes, M = pour chaque ligne [opération, déplacement] (sert à la simulation),
// warn = avertissements à afficher.
// Point de dégagement de la machine, réglé une fois pour toutes dans Paramètres (l'interface le remplit).
//   mode 'piece' : X Z comptés depuis la pièce (G54) ; mode 'g53' : position machine, lue à l'écran de la commande.
const MACHINE = { mode: 'piece', x: null, z: null };
const degagementPiece = piece => ({
  x: estNombre(piece.degX) ? piece.degX : MACHINE.mode === 'piece' && estNombre(MACHINE.x) ? MACHINE.x : 200,
  z: estNombre(piece.degZ) ? piece.degZ : MACHINE.mode === 'piece' && estNombre(MACHINE.z) ? MACHINE.z : 100,
});

function ecrireProgramme(piece, parcours, commande) {
  const lignes = [],
    liens = [],
    estSiemens = commande === 'siem',
    estIso = commande === 'iso',
    nombre = estSiemens ? formatCoordonneeSiemens : v => formatCoordonnee(v, 1),
    espace = estSiemens ? '' : ' ',
    ecrire = (s, o = -1, i = -1) => {
      lignes.push(s);
      liens.push([o, i]);
    };
  const brocheMaxi = piece.nmax > 0 ? piece.nmax : 3000,
    avertissements = [],
    arcsIK = piece.arc === 'ik' || (piece.arc !== 'r' && estSiemens),
    { x: degX, z: degZ } = degagementPiece(piece),
    enG53 = MACHINE.mode === 'g53' && estNombre(MACHINE.x) && estNombre(MACHINE.z) && (commande === 'haas' || commande === 'fanuc'),
    // d'abord X (on sort de la pièce), puis Z
    degagerG53 = (rang, fin = '') => {
      ecrire(`G53 G0 X${nombre(MACHINE.x)}${fin}`, rang);
      ecrire(`G53 G0 Z${nombre(MACHINE.z)}`, rang);
    },
    numeroProg = String(piece.no || 1).replace(/\D/g, '') || '1';
  if (commande === 'haas' || commande === 'fanuc') {
    ecrire('%');
    ecrire(
      'O' +
        // --- Début de programme : %, numéro et nom
        numeroProg.padStart(commande === 'haas' ? 5 : 4, '0') +
        ' (' +
        (texteMachine(piece.nom || '') || 'PIECE') +
        ')',
    );
    ecrire('G21 G18 G40 G97 G99');
    if (enG53) degagerG53(-1); // avant le premier changement d'outil
  } else if (estSiemens) {
    ecrire('(' + (texteMachine(piece.nom || '') || 'PIECE') + ')');
    ecrire('(BLOC USINAGE A COLLER APRES TON DEBUT DE PROGRAMME)');
  } else ecrire('(' + (texteMachine(piece.nom || '') || 'PIECE') + ')');
  // --- Chaque opération : changement d'outil, broche, puis les déplacements
  parcours.ops.forEach((op, rang) => {
    const outil = op.t,
      cond = op.c,
      sensBroche = outil.m === 4 ? 4 : 3,
      nomOp = texteMachine(op.name) + ' - ' + texteMachine(outil.nom),
      precedente = parcours.ops[rang - 1],
      memeOutil = precedente && precedente.t.id === outil.id;
    const calculRpm = d =>
        Math.max(1, Math.round(Math.min(brocheMaxi, (cond.vc * 1000) / Math.PI / Math.max(1, d)))),
      rpm = calculRpm(op.kind === 'perc' ? outil.dia : 2 * op.xs),
      vitesseConstante = !op.rpm;
    op.n0 = rpm;
    op.nmax = brocheMaxi;
    const numeroT = String(outil.t).padStart(2, '0') + String(outil.d).padStart(2, '0');
    ecrire('(' + (op.num.m > 1 ? op.num.n + ' ' + op.num.op : op.num.n) + ' ' + nomOp + ')', rang);
    if (commande === 'haas' || commande === 'fanuc') {
      if (!memeOutil) {
        if (commande === 'haas') ecrire('G54', rang);
        ecrire('T' + numeroT, rang);
      }
      if (vitesseConstante) {
        ecrire('G50 S' + brocheMaxi, rang);
        ecrire(`G96 S${Math.round(cond.vc)} M0${sensBroche}`, rang);
      } else ecrire(`G97 S${rpm} M0${sensBroche}`, rang);
    } else if (estSiemens) {
      if (!memeOutil) {
        ecrire('N' + outil.t + String(outil.d).padStart(2, '0'), rang);
        ecrire('T' + outil.t + 'D' + outil.d, rang);
      }
      ecrire(`G95M4=${sensBroche}S4=${rpm}M1=8`, rang);
    }
    let x = null,
      z = null,
      f = null,
      arrosage = false,
      trFixe = 0, // vitesse de broche imposée (fin de tronçonnage), 0 = vitesse de coupe constante
      g96Siemens = false;
    op.M.forEach((q, i) => {
      if (q.g === 'tap') {
        const p = nombre(q.p),
          Z = nombre(q.z),
          Z0 = nombre(q.z0);
        if (commande === 'haas') {
          ecrire(`G84 Z${Z} R${Z0} F${p}`, rang, i);
          ecrire('G80', rang);
        } else if (commande === 'fanuc') {
          ecrire(`M29 S${rpm}`, rang);
          ecrire(`G84 Z${Z} R${Z0} F${p}`, rang, i);
          ecrire('G80', rang);
          avertissements.push('Taraudage : vérifie le taraudage rigide (M29) sur ta commande.');
        } else {
          ecrire('(TARAUDAGE A VERIFIER SUR TA MACHINE)', rang);
          ecrire(estSiemens ? `G33Z${Z}K${p}` : `G33 Z${Z} K${p}`, rang, i);
          ecrire(`(INVERSER LA BROCHE M${sensBroche === 3 ? 4 : 3} PUIS RESSORTIR)`, rang);
          ecrire(estSiemens ? `G33Z${Z0}K${p}` : `G33 Z${Z0} K${p}`, rang, i);
          avertissements.push('Taraudage : à terminer à la main (inversion de broche).');
        }
        x = q.x;
        z = q.z0;
        return;
      }
      if (q.g === 'dw') {
        const s =
            (q.n * 60) /
            Math.max(
              1,
              op.rpm ? rpm : Math.min(brocheMaxi, (cond.vc * 1000) / Math.PI / Math.max(1, 2 * q.x)),
            ),
          v = Math.max(0.05, Math.round(s * 100) / 100);
        ecrire(
          commande === 'haas'
            ? 'G04 P' + nombre(v)
            : commande === 'fanuc'
              ? 'G04 U' + nombre(v)
              : estSiemens
                ? 'G4X' + nombre(v)
                : 'G04 X' + nombre(v),
          rang,
          i,
        );
        return;
      }
      if ((q.tr || 0) !== trFixe && !estIso) {
        trFixe = q.tr || 0;
        if (estSiemens) ecrire(trFixe ? 'G95S4=' + trFixe : 'G96S4=' + Math.round(cond.vc), rang);
        else ecrire(trFixe ? `G97 S${trFixe} M0${sensBroche}` : `G96 S${Math.round(cond.vc)} M0${sensBroche}`, rang);
      }
      let s = 'G' + (q.g === 33 && !estSiemens && !estIso ? 32 : q.g);
      if (q.comp) s += espace + q.comp;
      const X = nombre(2 * q.x),
        Z = nombre(q.z);
      let a = '';
      if (x === null || X !== nombre(2 * x) || q.g === 2 || q.g === 3) a += espace + 'X' + X;
      if (z === null || Z !== nombre(z) || q.g === 2 || q.g === 3) a += espace + 'Z' + Z;
      if (!a && !q.comp) {
        return;
      }
      if (q.g === 2 || q.g === 3)
        a += arcsIK
          ? espace + 'I' + nombre(q.c.x - x) + espace + 'K' + nombre(q.c.z - z)
          : espace + 'R' + nombre(q.R);
      if (q.g === 33) a += estSiemens ? espace + 'K' + nombre(q.f) : espace + 'F' + nombre(q.f);
      else if (q.g && q.f && q.f !== f && (!estIso || piece.isoF !== false)) {
        a += espace + 'F' + nombre(q.f);
      }
      if (q.g) f = q.g === 33 ? null : q.f;
      if (!arrosage && (commande === 'haas' || commande === 'fanuc') && q.g === 0) {
        a += ' M08';
        arrosage = true;
      }
      ecrire(s + a, rang, i);
      if (estSiemens && !g96Siemens && vitesseConstante) {
        ecrire('G96S4=' + Math.round(cond.vc), rang);
        g96Siemens = true;
      }
      x = q.x;
      z = q.z;
    });
    const suivante = parcours.ops[rang + 1],
      garderOutil = suivante && suivante.t.id === outil.id;
    if (commande === 'haas' || commande === 'fanuc') {
      if (!garderOutil) {
        if (enG53) degagerG53(rang, ' M09');
        else ecrire(`G0 X${nombre(degX)} Z${nombre(degZ)} M09`, rang);
        if (suivante) ecrire('M01', rang);
      }
    } else if (estSiemens) {
      if (!garderOutil) {
        ecrire('G0Z10', rang);
        ecrire(piece.retS || 'G0G53X340D0M4=5M1=9', rang);
      } else if (vitesseConstante) ecrire('G95S4=' + rpm, rang);
    } else if (!garderOutil) ecrire(`G0 X${nombre(degX)} Z${nombre(degZ)}`, rang);
  });
  if (commande === 'haas' || commande === 'fanuc') {
    ecrire('M30');
    ecrire('%');
  }
  if (estSiemens) {
    ecrire('(FIN DU BLOC USINAGE)');
    avertissements.push(
      'Siemens : la limite de broche (' +
        brocheMaxi +
        " tr/min) n'est pas écrite, mets-la dans ton début de programme avant tout G96.",
    );
    if (parcours.ops.some(o => o.M.some(q => q.g === 2 || q.g === 3)) && arcsIK)
      avertissements.push(
        'Siemens : vérifie le premier arc (I et K, centre par rapport au départ, I au rayon).',
      );
    if (parcours.ops.some(o => o.M.some(q => q.comp)))
      avertissements.push("Siemens : G41/G42 utilisent le rayon du correcteur D, vérifie qu'il est rempli.");
  }
  return { L: lignes, M: liens, warn: avertissements };
}

// relecture du texte -> deplacements
