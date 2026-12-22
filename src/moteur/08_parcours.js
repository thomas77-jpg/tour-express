// Tour Express - Parcours d'outil
//
// Calcule les déplacements de chaque opération de la gamme (dressage, perçage, ébauche,
// finition, gorges, dégagements, filetage, tronçonnage) et signale les erreurs.

// Calcule le parcours de chaque opération de la gamme.
// Renvoie : C = contour, E = erreurs, W = alertes, inf = où montrer chaque alerte,
// ops = une entrée par opération calculée (M = liste des déplacements), resi = zones
// de matière restante, part = opérations qui ne couvrent pas tout le profil.
// Un déplacement : {g: 0 rapide / 1 travail / 2 et 3 arcs / 33 filetage, x au rayon, z, f avance}.
function genererParcours(piece, outils) {
  const contour = construireContour(piece),
    erreurs = contour.E.map(e => ({ ...e })),
    alertes = [],
    resultats = [],
    rayonBrut = piece.brut.d / 2,
    surFace = piece.brut.sur || 0,
    finir = () => ({ C: contour, E: erreurs, W: alertes, inf: infos, ops: resultats, L: 0 });
  let opCourante = null;
  const infos = {};
  erreurs.push = q => Array.prototype.push.call(erreurs, opCourante ? { ...q, op: opCourante } : q);
  const erreur = m => erreurs.push({ i: null, m }),
    alerte = (m, z) => {
      alertes.push(m);
      infos[m] = infos[m] || { op: opCourante, ...z };
    };
  // --- Contrôles du brut et du profil avant tout calcul
  if (!(rayonBrut > 0)) erreur('Brut : Ø manquant');
  if (!(piece.brut.sortie > 0)) erreur('Brut : sortie du mandrin manquante');
  if (piece.brut.d0 >= piece.brut.d) erreur('Brut : le perçage est plus grand que le brut');
  if (erreurs.length || !contour.turn.length || contour.stop !== null) return finir();
  const zFace = contour.zf;
  if (Math.abs(zFace) > 1e-6)
    erreur('Le profil doit toucher la face Z0 (il commence à Z' + formatNombre(-zFace) + ')');
  // ce que suivent les outils de tournage : sans le chanfrein arrière d'une rondelle, laissé au tronçonnage
  const bout = boutDePiece(contour),
    reporte = boutReporte(piece, bout),
    tourne = contourTournage(piece, contour);
  const cotes = tourne.turn.map(s => coteDuSegment(tourne, s)),
    segsInt = decouperAuxPoints(
      tourne.turn.filter((s, i) => cotes[i] === 'int'),
      tourne,
    ),
    segsFace = decouperAuxPoints(
      tourne.turn.filter((s, i) => cotes[i] === 'face'),
      tourne,
    ),
    segsExt = decouperAuxPoints(
      tourne.turn.filter((s, i) => cotes[i] === 'ext'),
      tourne,
    ),
    contourEb = contourEbauche(tourne),
    segsIntEb = tourne.turnR.filter(s => coteDuSegment(contourEb, s) === 'int'),
    segsExtEb = tourne.turnR.filter(s => coteDuSegment(contourEb, s) === 'ext');
  for (const s of segsExt)
    if (pointsDuSegment(s).some((p, i, a) => p.z > (i ? a[i - 1] : s.p0).z + 1e-6))
      erreurs.push({ i: s.i, m: 'le profil extérieur ne peut pas repartir vers la droite' });
  for (const s of segsInt)
    if (pointsDuSegment(s).some((p, i, a) => p.z < (i ? a[i - 1] : s.p0).z - 1e-6))
      erreurs.push({ i: s.i, m: 'le profil intérieur ne peut pas repartir vers la gauche' });
  if (contour.turn.some(s => polyligne([s]).some(p => p.x > rayonBrut + 1e-6)))
    erreur('Le profil dépasse le Ø du brut');
  if (!segsExt.length && !segsInt.length) erreur('Continue le profil avec une flèche ← ou →');
  if (erreurs.length) return finir();
  const zFinExt = segsExt.length ? segsExt[segsExt.length - 1].p1.z : 0,
    zDebutIntPiece = segsInt.length ? segsInt[0].p0.z : 0,
    opTronc = (piece.ops || []).find(o => o.k === 'tronc'),
    outilDeId = t => outils.find(q => q.id === t);
  const largeurTronc = opTronc && outilDeId(opTronc.tool) ? outilDeId(opTronc.tool).w || 0 : 0;
  // rallonge : longueur tournée au-delà de la pièce. Avec un tronçonnage, il faut au moins la largeur
  // de l'outil ; sans rien de demandé, on ajoute 1 mm de jeu.
  const rallongeMini = opTronc ? largeurTronc : 0,
    rallongeVoulue = piece.brut.rallonge > 0 ? piece.brut.rallonge : null,
    rallonge =
      rallongeVoulue !== null
        ? Math.max(rallongeVoulue, rallongeMini)
        : opTronc
          ? largeurTronc + 1
          : reporte
            ? 4
            : 0;
  // Trou débouchant et pièce tronçonnée : on alèse aussi plus loin que la saignée. Sans ça, la barre est
  // encore pleine à cet endroit et l'outil à tronçonner continue après la chute de la pièce.
  const premierInt = segsInt[0],
    debouche = !!opTronc && !!premierInt && Math.abs(zDebutIntPiece - zFinExt) < 1e-6,
    alesagePlusLoin = debouche && premierInt.t === 'l' && Math.abs(premierInt.p0.x - premierInt.p1.x) < 1e-6 && (piece.ops || []).some(o => ['rint', 'fint'].includes(o.k) && !o.off),
    zDebutInt = zDebutIntPiece - (alesagePlusLoin ? largeurTronc + 0.3 : 0);
  if (alesagePlusLoin)
    for (const L of new Set([segsInt, segsIntEb])) if (L.length) L[0] = { ...L[0], p0: { ...L[0].p0, z: zDebutInt } };
  if (rallongeVoulue !== null && rallongeVoulue < rallongeMini - 1e-9)
    alerte(
      'Rallonge portée à ' + formatNombre(rallonge) + " mm : c'est la largeur de l'outil à tronçonner.",
    );
  if (bout.arriere.length && !opTronc)
    alerte(
      "Le chanfrein ou rayon côté mandrin n'est pas usiné : l'outil de tournage n'y passe pas. Coche « Tronçonner la pièce à la fin » dans Brut, ou fais-le de l'autre côté.",
      { pt: bout.arriere[0].p0 },
    );
  for (const X_ of [segsExt, segsExtEb])
    if (X_.length && rallonge > 0)
      X_.push({
        t: 'l',
        p0: X_[X_.length - 1].p1,
        p1: { x: X_[X_.length - 1].p1.x, z: zFinExt - rallonge },
        i: X_[X_.length - 1].i,
      });
  const zFinExtTronc = zFinExt - rallonge;
  if (segsExt.length && -zFinExtTronc + 1 > piece.brut.sortie + 1e-9)
    erreur('Sortie du mandrin trop courte : il faut au moins ' + formatNombre(-zFinExtTronc + 1) + ' mm');
  const xBasFace = segsFace.length
    ? Math.min(...segsFace.map(s => Math.min(s.p0.x, s.p1.x)))
    : segsExt.length
      ? segsExt[0].p0.x
      : 0;
  const profilExt = segsExt.length ? polyligne(segsExt) : [],
    profilInt = segsInt.length ? polyligne(segsInt.map(inverserSegment).reverse()) : [],
    profilExtEb = segsExtEb.length ? polyligne(segsExtEb) : [],
    profilIntEb = segsIntEb.length ? polyligne(segsIntEb.map(inverserSegment).reverse()) : [];
  if (profilExt.length && (profilInt.length || piece.brut.d0 > 0)) {
    const f = (p, sdn, sg) => {
      const o = densifier(p, 0.1);
      for (const g of contour.G)
        if (g.sd === sdn) {
          const b = ajouter(g.o, g.n, g.d);
          for (let k = 0; k <= 10; k++) o.push(ajouter(b, g.t, (g.w * k) / 10));
        }
      const m = new Map();
      for (const q of o) {
        const k = Math.round(q.z * 5);
        if (!m.has(k) || sg * (q.x - m.get(k)) > 0) m.set(k, q.x);
      }
      return m;
    };
    const A = f(profilExt, 'ext', -1),
      B = profilInt.length ? f(profilInt, 'int', 1) : new Map();
    let mi = 1e9,
      mz = 0;
    for (const [k, x] of A) {
      // sur les deux faces de la pièce, le profil rejoint forcément le trou : rien à mesurer là
      if (k >= -1 || k <= Math.round(zFinExt * 5) + 1) continue;
      const i = Math.max(B.get(k) ?? 0, (piece.brut.d0 || 0) / 2);
      if (i > 0 && x - i < mi) {
        mi = x - i;
        mz = k / 5;
      }
    }
    if (mi <= 0.02)
      erreur("L'extérieur et l'alésage se touchent vers Z" + formatNombre(mz) + " : il n'y a plus de paroi");
    else if (mi < 1)
      alerte(
        'Paroi mince : ' + formatNombre(Math.round(mi * 100) / 100) + ' mm vers Z' + formatNombre(mz) + '.',
        { pt: { x: (A.get(Math.round(mz * 5)) ?? 0) - mi / 2, z: mz } },
      );
  }
  {
    const postes = new Map();
    for (const o of piece.ops || []) {
      const t = outilDeId(o.tool);
      if (!t || t.nm) continue;
      if (postes.has(t.t) && postes.get(t.t) !== t.id)
        alerte('Poste T' + t.t + ' : deux outils différents utilisent le même poste.');
      postes.set(t.t, t.id);
    }
  }
  let zFaceActuelle = surFace,
    trous = piece.brut.d0 > 0 ? [{ r: piece.brut.d0 / 2, z: -1e4 }] : [];
  const rayonTrouA = z => Math.max(0, ...trous.filter(h => h.z <= z + 1e-6).map(h => h.r));
  const GARDE_Z = 2,
    xSecurite = rayonBrut + 2;
  if (erreurs.length) return finir();
  // matiere restante, en hauteur locale, pas de 0,1 mm
  const zDeIndice = k => 6 - k * 0.1,
    nbIndices = Math.ceil((6 + piece.brut.sortie + 6) / 0.1),
    indiceDeZ = z => Math.max(0, Math.min(nbIndices - 1, Math.round((6 - z) / 0.1)));
  const gorgesOuvertes = new Set(),
    couverture = {},
    residuels = {},
    dejaFait = { e: null, i: null },
    matiere = { e: null, i: null },
    matiereRestante = (int, top) => {
      const k = int ? 'i' : 'e';
      if (!matiere[k]) {
        matiere[k] = new Float64Array(nbIndices);
        for (let i = 0; i < nbIndices; i++)
          matiere[k][i] = zDeIndice(i) > zFaceActuelle + 1e-6 ? -1e3 : int ? -rayonTrouA(zDeIndice(i)) : top;
      }
      const a = matiere[k];
      for (let i = 0; i < nbIndices && zDeIndice(i) > zFaceActuelle + 1e-6; i++) a[i] = -1e3;
      return a;
    };
  let nbErreursMarquees = erreurs.length,
    idOpCourante = null;
  const marquerErreurs = () => {
    for (; nbErreursMarquees < erreurs.length; nbErreursMarquees++)
      if (idOpCourante) erreurs[nbErreursMarquees].o = idOpCourante;
  };
  // --- Une opération après l'autre, dans l'ordre de la gamme.
  // zFaceActuelle suit la face au fil du dressage, « trous » les perçages déjà faits,
  // « matiere » la matière restante (grille de 0,1 mm en Z).
  for (const operation of piece.ops || []) {
    if (operation.off) continue;
    marquerErreurs();
    idOpCourante = operation.id || null;
    opCourante = operation.id;
    const numero = numeroOperation(piece.ops, operation),
      outil = outilDeId(operation.tool),
      nom = OPERATIONS[operation.k][0] + (numero.m > 1 ? ' ' + numero.op : '');
    if (!outil || !outilCompatible(operation, outil)) {
      erreur(nom + ' : choisis un outil');
      continue;
    }
    if (GORGES[operation.k] && penteTronc(outil))
      alerte(nom + ' : ' + outil.nom + " a une coupe inclinée, le fond de la gorge ne sera pas plat. Prends un outil droit.");
    const cond = conditionsOperation(piece, operation, outil),
      mouvements = [],
      resultat = {
        o: operation,
        t: outil,
        c: cond,
        M: mouvements,
        name: OPERATIONS[operation.k][0],
        lib: nom,
        num: numero,
        kind: operation.k,
      };
    let position = { x: null, z: null };
    const deplacer = (g, x, z, a = {}) => {
      const nx = x ?? position.x,
        nz = z ?? position.z;
      if (
        position.x !== null &&
        Math.abs(nx - position.x) < 5e-5 &&
        Math.abs(nz - position.z) < 5e-5 &&
        !a.comp
      )
        return;
      mouvements.push({ g, x: nx, z: nz, f: g ? (a.f ?? cond.f) : undefined, ...a });
      position = { x: nx, z: nz };
    };
    if (
      !(cond.vc > 0) ||
      (operation.k !== 'text' && operation.k !== 'tint' && !(cond.f > 0)) ||
      (cond.ap !== undefined && !(cond.ap > 0))
    ) {
      erreur(nom + ' : vitesse, avance ou passe à renseigner');
      continue;
    }
    const rayonBec = outil.r || 0,
      plongeeMaxi = outil.k === 'tour' ? anglePlongee(outil) - (outil.marge ?? 2) : 0,
      attaque = outil.k === 'tour' ? outil.kr || PLAQUETTES[outil.plq][1] : 90;
    if (outil.k === 'tour' && plongeeMaxi < 0)
      alerte(nom + ' : cette plaquette ne peut pas plonger du tout avec ce porte-outil.');
    if (['app', 'fl'].some(k => estNombre((operation.c || {})[k]) && !(operation.c[k] > 0))) {
      erreur(
        nom +
          (estNombre((operation.c || {}).app) && !(operation.c.app > 0)
            ? " : l'approche doit être plus grande que 0"
            : " : l'avance du lissage doit être plus grande que 0"),
      );
      continue;
    }
    if (['sf', 'sb'].some(k => estNombre((operation.c || {})[k]) && operation.c[k] < 0)) {
      erreur(nom + ' : surépaisseur négative');
      continue;
    }
    if (estNombre((operation.c || {}).rcv) && operation.c.rcv < 0) {
      erreur(nom + ' : recouvrement négatif sur les points du résiduel');
      continue;
    }
    if (['rs', 'rp', 'g'].some(k => estNombre((operation.c || {})[k]) && !(operation.c[k] > 0))) {
      erreur(nom + " : un dégagement ou une garde à 0 est refusé, l'outil frotterait");
      continue;
    }
    const degagementPasses = cond.rp > 0 ? cond.rp : 0.2,
      degagementArrivee = cond.rs > 0 ? cond.rs : 0.2;
    const interieur = OPERATIONS[operation.k][2] === 'int',
      signe = interieur ? -1 : 1;
    const aGauche = estOutilAGauche(outil);
    if ((operation.k === 'face' || (operation.k === 'fext' && segsFace.length && !aGauche)) && attaque < 90) {
      erreur(
        nom +
          ' : avec une attaque de ' +
          formatNombre(attaque) +
          '°, cet outil ne peut pas dresser la face. Prends un outil à 90° ou plus',
      );
      continue;
    }
    // ===== DRESSAGE : passes de face, du Ø extérieur vers l'axe (ou le perçage)
    if (operation.k === 'face') {
      const fz = (piece.ops || []).some(q => q.k === 'fext' && !q.off) ? cond.fz : 0,
        h = rayonTrouA(0),
        xe = h > 0 ? Math.max(-rayonBec, h - rayonBec - 0.5) : -rayonBec,
        n = Math.ceil((zFaceActuelle - fz) / cond.ap - 1e-9);
      deplacer(0, xSecurite, zFaceActuelle + GARDE_Z);
      for (let k = 1; k <= n; k++) {
        const z = zFaceActuelle - ((zFaceActuelle - fz) * k) / n;
        deplacer(0, xSecurite, z);
        deplacer(1, xe, z);
        deplacer(1, xe, z + degagementPasses);
        deplacer(0, xe, zFaceActuelle + GARDE_Z);
        deplacer(0, xSecurite, null);
      }
      if (n > 0) zFaceActuelle = fz;
      else {
        alerte('Dressage : rien à enlever sur la face.');
      }
    // ===== PERÇAGE, ALÉSOIR, TARAUD
    } else if (operation.k === 'perc') {
      const diametre = outil.dia;
      if (!(diametre > 0)) {
        erreur('Perçage : Ø du foret manquant');
        continue;
      }
      const hauteurPointe = diametre / 2 / Math.tan((Math.max(1, outil.pt || 118) * Math.PI) / 360),
        // trou débouchant et pièce tronçonnée : percer plus loin que la saignée. Sinon la barre est encore
        // pleine à cet endroit, et l'outil à tronçonner continue jusqu'à l'axe après la chute de la pièce.
        auto = debouche ? -zDebutIntPiece + largeurTronc + 0.3 : -zDebutInt;
      let profondeur = estNombre(operation.prof) ? operation.prof : auto,
        mode = operation.mode || 'plein';
      if (outil.pt >= 179) mode = mode === 'plein' ? 'pointe' : mode;
      if (!(profondeur > 0)) {
        erreur('Perçage : profondeur manquante');
        continue;
      }
      const zFond = -(mode === 'pointe'
        ? profondeur
        : mode === 'deb'
          ? profondeur + (outil.pt < 179 ? hauteurPointe : 0) + 1
          : profondeur + hauteurPointe);
      resultat.profondeur = profondeur;
      resultat.hole = { r: diametre / 2, tip: outil.pt >= 179 ? 0 : hauteurPointe, zt: zFond };
      resultat.rpm = 1;
      if (outil.ft === 'tar') {
        if (!(outil.pas > 0)) {
          erreur('Taraudage : pas du taraud manquant');
          continue;
        }
        deplacer(0, 0, zFaceActuelle + 5);
        resultat.tap = { z: zFond, p: outil.pas };
        mouvements.push({ g: 'tap', x: 0, z: zFond, p: outil.pas, z0: zFaceActuelle + 5, f: outil.pas });
      } else {
        const cy =
          operation.cy ||
          (outil.ft === 'hss' && -zFond > 3 * diametre
            ? 'debour'
            : outil.ft === 'carb' && !outil.arr && -zFond > 3 * diametre
              ? 'debour'
              : 'direct');
        deplacer(0, 0, zFaceActuelle + GARDE_Z);
        let z = zFaceActuelle;
        const st = cond.deb > 0 ? cond.deb : diametre;
        if (cy === 'direct' || outil.ft === 'centre' || outil.ft === 'ale') deplacer(1, null, zFond);
        else
          while (z > zFond + 1e-6) {
            z = Math.max(zFond, z - st);
            deplacer(1, null, z);
            if (z > zFond + 1e-6) {
              if (cy === 'debour') {
                deplacer(0, null, zFaceActuelle + GARDE_Z);
                deplacer(0, null, z + 0.5);
              } else deplacer(0, null, z + 0.3);
            }
          }
        deplacer(0, null, zFaceActuelle + GARDE_Z);
        if (outil.ft !== 'centre')
          trous.push({ r: diametre / 2, z: zFond + (outil.pt >= 179 ? 0 : hauteurPointe) });
        if (zFond < -piece.brut.sortie)
          alerte(
            'Perçage : le foret descend plus loin que la sortie du mandrin (' +
              formatNombre(piece.brut.sortie) +
              ' mm).',
          );
        if (segsInt.length && -zFond > Math.max(-zDebutInt, debouche ? -zDebutIntPiece + largeurTronc + 0.3 : 0) + hauteurPointe + 1.5)
          alerte('Perçage : plus profond que le profil intérieur.');
        if (outil.ft === 'plaq' && mode === 'deb')
          alerte('Foret à plaquettes débouchant : une rondelle peut être éjectée à la sortie.');
      }
    // ===== TOURNAGE : ébauche et finition, extérieur ou intérieur, outil à droite ou à gauche
    } else if (outil.k === 'tour') {
      const profilBase =
        operation.k[0] === 'r' ? (interieur ? profilIntEb : profilExtEb) : interieur ? profilInt : profilExt;
      if (!profilBase.length) {
        erreur(nom + ' : pas de profil ' + (interieur ? 'intérieur' : 'extérieur'));
        continue;
      }
      const rayonTrou = interieur
        ? Math.max(0, ...trous.filter(h => h.z <= zDebutInt + 0.6 + h.r).map(h => h.r))
        : 0;
      if (interieur && !(rayonTrou > 0)) {
        erreur(nom + ' : ajoute un perçage avant, ou un Ø de brut déjà percé');
        continue;
      }
      if (interieur && outil.dmin > 0 && outil.dmin > 2 * rayonTrou - 0.4 + 1e-9) {
        erreur(
          nom +
            ' : la barre demande un Ø mini de ' +
            formatNombre(outil.dmin) +
            ', le trou fait ' +
            formatNombre(2 * rayonTrou) +
            ' et il faut 0,2 mm de jeu de chaque côté',
        );
        continue;
      }
      const xRetraitInt = Math.max(
        0,
        rayonTrou - 0.5,
        outil.dmin > 0 ? Math.min(rayonTrou - 0.2, outil.dmin - rayonTrou + 0.2) : 0,
      );
      const hautMatiere = interieur ? -rayonTrou : rayonBrut,
        zFin = interieur ? zDebutInt : zFinExtTronc;
      let profilLocal = profilBase.map(p => ({ x: signe * p.x, z: p.z }));
      if (interieur && profilLocal.some(p => p.x > hautMatiere + 1e-6 && p.x < -0.01)) {
        if (profilLocal.some(p => p.x > hautMatiere + 0.01 && p.z > zDebutInt + 0.01)) {
          erreur(nom + ' : le trou percé (Ø' + formatNombre(2 * rayonTrou) + ') est plus gros que le profil');
          continue;
        }
      }
      const ebauche = operation.k[0] === 'r',
        matiereOp = matiereRestante(interieur, hautMatiere),
        garde = cond.g > 0 ? cond.g : 2;
        // points choisis
      const kf_ = interieur ? 'i' : 'e',
        dejaUsine = dejaFait[kf_],
        rcv = estNombre((operation.c || {}).rcv) ? operation.c.rcv : 0.5,
        sx_ = ebauche ? cond.fx / 2 : 0,
        sz_ = ebauche ? cond.fz : 0;
      const ZR = dejaUsine
        ? zonesResiduelles(
            profilDuCote(tourne, operation),
            signe,
            matiereOp,
            indiceDeZ,
            Math.max(dejaUsine.fin ? 0.06 : dejaUsine.x + 0.1, ebauche ? sx_ + 0.1 : 0),
            Math.max(dejaUsine.fin ? 0.15 : dejaUsine.z + 0.15, sz_ + 0.15),
            dejaUsine.r,
            rcv,
          )
        : [];
      residuels[operation.id] = ZR;
      let koR = 0;
      {
        const a = (dejaFait[kf_] = dejaUsine || { x: 0, z: 0, r: 0, fin: false });
        a.r = Math.max(a.r, rayonBec);
        if (ebauche) {
          a.x = Math.max(a.x, sx_);
          a.z = Math.max(a.z, sz_);
        } else a.fin = true;
      }
      const Zu = [operation.pa, operation.pb]
          .filter(estCleResiduel)
          .map(k => zoneDeCle(k, ZR))
          .filter((z, i, a) => z && a.indexOf(z) === i),
        sommetsOp = sommets(piece, contour, operation, outil, Zu),
        fk = (k, n, d) => {
          if (!k) return d;
          if (estCleResiduel(k)) {
            const z = zoneDeCle(k, ZR);
            if (!z) {
              koR = 1;
              return d;
            }
            return sommetsOp.findIndex(v => presDe(v, k[2] === 'a' ? z.a : z.b));
          }
          const i = sommetsOp.findIndex(v => v.k === k);
          if (i < 0) {
            alerte(nom + ' : le point ' + n + " choisi n'existe plus, je reprends le bout du profil.");
            return d;
          }
          return i;
        };
      let iDepart = fk(operation.pa, 'de départ', aGauche ? sommetsOp.length - 1 : 0),
        iArrivee = fk(operation.pb, "d'arrivée", aGauche ? 0 : sommetsOp.length - 1);
      const iDernier = sommetsOp.length - 1,
        chute =
          !interieur &&
          (!ebauche || aGauche) &&
          iDernier > 1 &&
          Math.abs(sommetsOp[iDernier].z - sommetsOp[iDernier - 1].z) < 1e-6 &&
          sommetsOp[iDernier - 1].x - sommetsOp[iDernier].x > 0.01
            ? 1
            : 0;
      if (chute) {
        iDepart = Math.min(iDepart, iDernier - 1);
        iArrivee = Math.min(iArrivee, iDernier - 1);
      }
      if (aGauche && iDepart < iArrivee) [iDepart, iArrivee] = [iArrivee, iDepart];
      const aRebours = iArrivee < iDepart,
        iDroite = Math.min(iDepart, iArrivee),
        iGauche = Math.max(iDepart, iArrivee);
      if (koR) {
        erreur(
          nom + ' : il ne reste plus de matière à cet endroit, choisis un autre départ et une autre arrivée',
        );
        continue;
      }
      if (iArrivee === iDepart) {
        erreur(nom + " : le départ et l'arrivée sont au même point");
        continue;
      }
      if (aRebours && ebauche && !aGauche && (interieur || operation.dir !== 'd')) {
        erreur(
          nom +
            ' : cet outil ne peut pas ébaucher de gauche à droite. Remets le départ à droite' +
            (interieur ? '' : ', ou choisis le sens de coupe ↓'),
        );
        continue;
      }
      if (aGauche)
        for (const q of contour.G)
          if (gorgesOuvertes.has(q.i) && q.sd === (interieur ? 'int' : 'ext')) {
            const f = signe * ajouter(q.o, q.n, q.d).x + 0.15,
              z0 = Math.min(q.o.z, q.o.z + q.t.z * q.w),
              z1 = Math.max(q.o.z, q.o.z + q.t.z * q.w);
            for (let k = 0; k < nbIndices; k++)
              if (zDeIndice(k) >= z0 - 1e-6 && zDeIndice(k) <= z1 + 1e-6 && matiereOp[k] > f)
                matiereOp[k] = f;
          } // gorges deja faites : place pour entrer
      const departAuMilieu = iDroite > 0,
        arriveeAuMilieu = iGauche < iDernier,
        pointDroite = { x: signe * sommetsOp[iDroite].x, z: sommetsOp[iDroite].z },
        pointGauche = { x: signe * sommetsOp[iGauche].x, z: sommetsOp[iGauche].z };
      const hiC = (a, b) =>
          Math.max(
            -1e9,
            ...densifier(profilLocal)
              .filter(p => p.z >= a && p.z <= b)
              .map(p => p.x),
          ),
        hiS = (a, b) => {
          let m = -1e9;
          for (let i = indiceDeZ(b); i <= indiceDeZ(a); i++) m = Math.max(m, matiereOp[i]);
          return m;
        };
      const okd = (q, k) =>
          sensPossibles(operation, sommetsOp[0], q, aRebours, aGauche).includes(k) ? k : null,
        dEnd =
          aRebours && !ebauche
            ? (sommetsOp[iArrivee + 1].x - sommetsOp[iArrivee].x) * signe >
              Math.abs(sommetsOp[iArrivee + 1].z - sommetsOp[iArrivee].z) * 0.3
              ? 'd'
              : 'h'
            : null;
      let sensApproche =
          aRebours && ebauche && !aGauche
            ? 'c'
            : okd('a', operation.da) ||
              (aRebours
                ? 'h'
                : departAuMilieu
                  ? hiC(pointDroite.z + 0.01, pointDroite.z + garde) > pointDroite.x + 0.01
                    ? 'b'
                    : 'h'
                  : 'c'),
        sensDegagement =
          aRebours && ebauche && !aGauche
            ? 'h'
            : okd('b', operation.db) || (aGauche ? (ebauche ? 'b' : 'h') : dEnd) || (ebauche ? 'b' : 'h');
      if (!ebauche && !aRebours) {
        // point pose au milieu d'une face : on arrive et on repart cote vide
        const mi = i =>
          i > 0 &&
          i < iDernier &&
          (estCleResiduel(sommetsOp[i].k) || piece.el.some(e => e.t === 'P' && e.id === sommetsOp[i].k)) &&
          Math.abs(sommetsOp[i].z - sommetsOp[i + 1].z) < 1e-6 &&
          Math.abs(sommetsOp[i].z - sommetsOp[i - 1].z) < 1e-6;
        if (!operation.da && mi(iDepart)) sensApproche = 'c';
        if (!operation.db && mi(iArrivee)) sensDegagement = 'b';
      }
      resultat.pts = {
        a: sommetsOp[iDepart],
        b: sommetsOp[iArrivee],
        da: sensApproche,
        db: sensDegagement,
        g: garde,
      };
      {
        const v0 = Zu.length ? sommets(piece, contour, operation, outil) : sommetsOp,
          ix = v => sommetsOp.findIndex(w => w.k === v.k);
        couverture[operation.k] = couverture[operation.k] || { n: v0.length - 1 - chute, s: new Set() };
        for (let q = 0; q < v0.length - 1; q++)
          if (ix(v0[q]) >= iDroite && ix(v0[q + 1]) <= iGauche) couverture[operation.k].s.add(q);
      }
      let zEntree = null;
      const creuserMatiere = H => {
        let q0 = 0;
        for (let i = 0; i < nbIndices; i++) {
          const z = zDeIndice(i);
          while (q0 < H.z.length && H.z[q0] > z + rayonBec + 0.05) q0++;
          if (
            z > (departAuMilieu && sensApproche !== 'c' ? pointDroite.z : 1e9) + 1e-6 ||
            z < (zEntree !== null ? zEntree : arriveeAuMilieu ? pointGauche.z : zFin) - 1e-6
          )
            continue;
          let m = 1e9;
          for (let q = q0; q < H.z.length && H.z[q] >= z - rayonBec - 0.05; q++) {
            const d = H.z[q] - z;
            m = Math.min(m, H.h[q] - Math.sqrt(Math.max(0, rayonBec * rayonBec - d * d)));
          }
          if (m < matiereOp[i]) matiereOp[i] = m;
        }
      };
      // matiere encore presente cote mandrin d'un Z, pour l'outil a gauche dont le corps est de ce cote
      const xProfil = z => {
        let m = -1e9;
        for (let k = 1; k < profilLocal.length; k++) {
          const a = profilLocal[k - 1],
            b = profilLocal[k];
          if (z <= a.z + 1e-9 && z >= b.z - 1e-9) {
            const u = a.z - b.z < 1e-9 ? 1 : (a.z - z) / (a.z - b.z);
            m = Math.max(m, a.x + (b.x - a.x) * u, a.z - b.z < 1e-9 ? a.x : -1e9);
          }
        }
        return m;
      };
      const obst = (z0, fin_) => {
        const o = [];
        for (let k = indiceDeZ(z0); k < nbIndices && zDeIndice(k) >= z0 - 14; k++) {
          const z = zDeIndice(k);
          if (z >= z0 - 1e-6) continue;
          const p = xProfil(z),
            u = matiereOp[k];
          o.push({ x: fin_ && u < p + 0.6 ? Math.max(p, -1e3) : Math.max(p, u + (fin_ ? 0 : 0.05)), z });
        }
        if (o.length) o.unshift({ x: o[0].x, z: z0 - 1e-6 });
        return o;
      };
      const restant = (zc, zf) => {
        const o = [];
        for (let k = indiceDeZ(zc); k >= 0 && zDeIndice(k) < zf; k--) {
          const z = zDeIndice(k);
          if (z < zc) continue;
          if (!(matiereOp[k] > xProfil(z) + 0.6)) break;
          o.push({ x: matiereOp[k], z });
        }
        return o;
      };
      const dir_ = aGauche ? okd('a', operation.da) : null,
        nomA = { h: 'par le haut', b: 'en biais', d: 'par le côté' },
        sol = z => hiS(z - 2 * rayonBec - 0.1, z + 0.1);
      if (aGauche) sensApproche = dir_ || (ebauche ? 'd' : 'h');
      // l'arriere de la plaquette toucherait-il le profil fini ?
      const touche = (x, z) => {
        const b = (Math.max(0, anglePlongee(outil)) * Math.PI) / 180,
          tb = Math.tan(b);
        for (let d = 0; d <= GA.D + rayonBec; d += 0.05)
          if (
            xProfil(z - rayonBec - d) >
            x +
              0.03 +
              (d <= rayonBec * Math.sin(b)
                ? rayonBec - Math.sqrt(rayonBec * rayonBec - d * d)
                : rayonBec - rayonBec / Math.cos(b) + d * tb)
          )
            return true;
        for (let d = 0.1; d <= GA.D + 2 * rayonBec; d += 0.05) {
          const k = indiceDeZ(z - d);
          if (z - d < zDeIndice(nbIndices - 1)) break;
          const u = matiereOp[k];
          if (u > x + GA.f(Math.max(0, d - rayonBec - 0.15)) + 0.03 && u > xProfil(zDeIndice(k)) + 0.6)
            return true;
        }
        return false;
      };
      const GA = aGauche ? gardePlaquette(outil, anglePlongee(outil)) : null,
        GB = aGauche ? gardePlaquette(outil, plongeeMaxi) : null;
      const corps = (x, z, G = GA) => {
        for (let d = 0.1; d <= G.D + 2 * rayonBec; d += 0.1) {
          const k = indiceDeZ(z - d);
          if (z - d < zDeIndice(nbIndices - 1)) break;
          if (matiereOp[k] > x + G.f(Math.max(0, d - rayonBec)) + 0.6) return true;
        }
        return false;
      };
      const avant = (z0, fin_) => {
        const o = [];
        for (let k = indiceDeZ(z0); k < nbIndices && zDeIndice(k) >= z0 - GB.D - 2; k++) {
          const z = zDeIndice(k);
          if (z >= z0 - 1e-6) continue;
          const p = xProfil(z),
            u = matiereOp[k];
          o.push({ x: fin_ && u < p + 0.6 ? Math.max(p, -1e3) : Math.max(p, u + (fin_ ? 0 : 0.05)), z });
        }
        if (o.length) o.unshift({ x: o[0].x, z: z0 - 1e-6 });
        return { p: o, g: GB };
      };
      // endroits ou l'outil descend sans toucher : suites de Z, du mandrin vers la pointe
      const places = (fx, bas, haut) => {
        const L = [];
        let c = null;
        for (let k = indiceDeZ(bas); k >= 0 && zDeIndice(k) <= haut; k--) {
          const zc = zDeIndice(k);
          let hc = -1e9,
            u = -1e9;
          if (zc >= bas - 1e-6) {
            for (let d = -1; d <= 1.001; d += 0.25)
              hc = Math.max(
                hc,
                xProfil(zc + d * rayonBec) + Math.sqrt(Math.max(0, 1 - d * d)) * rayonBec - rayonBec,
              );
            for (let j = indiceDeZ(zc + rayonBec + 0.3); j <= indiceDeZ(zc - rayonBec - 0.1); j++)
              u = Math.max(u, matiereOp[j]);
          }
          if (
            hc > -1e8 &&
            hc <= xProfil(zc) + 0.05 + 0.3 * rayonBec &&
            u <= hc + fx + (!ebauche && (dir_ === 'b' || dir_ === 'd') ? 0.27 : 0.6) &&
            !corps(hc + fx, zc + rayonBec) &&
            !corps(hc + fx, zc + rayonBec, GB)
          ) {
            if (!c) L.push((c = [zc, zc]));
            c[1] = zc;
          } else c = null;
        }
        return L;
      };
      const mur =
        aGauche &&
        iGauche > 0 &&
        iGauche < iDernier - chute &&
        (pointDroite.z - pointGauche.z < 4 ||
          (Math.abs(sommetsOp[iGauche - 1].z - pointGauche.z) < 1e-6 &&
            signe * (sommetsOp[iGauche - 1].x - sommetsOp[iGauche].x) > 0.01));
      const entrees = (fx, lg) => {
        const L = places(fx, pointGauche.z, pointDroite.z).filter(q => q[1] - q[0] >= lg);
        if (mur || !L.length)
          L.push(
            ...[
              places(fx, sommetsOp[iDernier - chute].z, pointGauche.z - 0.05)
                .filter(q => q[1] - q[0] >= lg)
                .reduceRight((a, q) => {
                  if (a.ok) return a;
                  let z = q[1];
                  const sale = z => matiereOp[indiceDeZ(z)] > xProfil(z) + 0.05;
                  if (!ebauche) while (z - 0.1 >= q[0] + lg && sale(z)) z -= 0.1;
                  return ebauche || !sale(z) ? { ok: 1, z } : a.z === undefined ? { z: q[1] } : a;
                }, {}),
            ]
              .filter(a => a.z !== undefined)
              .map(a => [a.z, a.z]),
          );
        return L;
      };
      const gain = (H, z0, ex) => {
        let q = 0,
          n = 0;
        for (let k = indiceDeZ(pointDroite.z); k <= indiceDeZ(z0); k++) {
          const z = zDeIndice(k);
          while (q < H.z.length - 1 && H.z[q] > z + 1e-9) q++;
          if (matiereOp[k] > xProfil(z) + ex && H.h[q] - H.h0[q] <= 0.05) n++;
        }
        return n / 10;
      };
      // ----- Ébauche avec un outil à gauche : du mandrin vers la face.
      // Le calcul se fait en miroir (u = -z).
      if (ebauche && aGauche) {
        // ebauche du mandrin vers la pointe. Calcul en miroir : u = -z, l'outil avance vers les u decroissants
        const fx = cond.fx / 2,
          fz = cond.fz,
          fr = pointDroite,
          ouv = iDroite === 0,
          G = rayonBec + 14,
          m0 = mouvements.length,
          p0_ = { ...position };
        const champ = z0 => {
          const ch = z0 === null ? pointGauche : { x: xProfil(z0), z: z0 },
            cut = [
              ...(z0 === null ? [] : [{ x: ch.x + fx, z: z0 }]),
              ...densifier(profilLocal)
                .filter(p => p.z <= fr.z + 1e-6 && p.z >= ch.z - 1e-6)
                .map(p => ({ x: p.x + fx, z: p.z })),
              ...(z0 === null ? obst(ch.z, 0) : []),
            ];
          if (ouv)
            cut.push(
              ...densifier([
                { x: fr.x + fx, z: zFaceActuelle + GARDE_Z + 2 * rayonBec + 1 },
                { x: fr.x + fx, z: fr.z },
              ]),
            );
          else for (let x = fr.x + fx; x <= hautMatiere + rayonBec + 3; x += 0.1) cut.push({ x, z: fr.z });
          const H = champHauteurGauche(
            cut,
            rayonBec,
            ouv ? zFaceActuelle + GARDE_Z + rayonBec : fr.z - rayonBec,
            ch.z - (z0 === null ? G : GB.D + 2 + garde),
            plongeeMaxi,
            attaque,
            [0, fz],
            z0 === null ? null : avant(z0, 0),
          );
          ecartChamp(H, fr.z - (ouv ? 0 : rayonBec), ch.z - fz);
          return H;
        };
        const H0 = champ(null),
          g0 = gain(H0, pointGauche.z, fx + 0.05),
          essais = [],
          w0 = alertes.length;
        let mal = 0;
        const biais_ = dir_ === 'b' || dir_ === 'd';
        for (const m of dir_ ? [dir_] : ['d', 'h']) {
          let z1 = null,
            H1 = null,
            m1 = -1;
          for (const [, b] of entrees(fx, m === 'h' ? 0.2 : garde + 0.2)) {
            const H = champ(b),
              v = gain(H, b, fx + 0.05);
            if (v > m1) {
              m1 = v;
              z1 = b;
              H1 = H;
            }
          }
          if (m1 > g0 + 0.3) essais.push([m, z1, H1]);
          else {
            essais.push([m, null, H0]);
            if (m1 > 0) essais.push([m, z1, H1]);
          }
        }
        if (biais_) {
          const bm = Math.max(
            ...essais.map(e => gain(e[2], e[1] === null ? pointGauche.z : e[1], fx + 0.05)),
          );
          let mh = 0;
          for (const [, b] of entrees(fx, 0.2)) mh = Math.max(mh, gain(champ(b), b, fx + 0.05));
          if (mh > bm + 0.5) {
            erreur(
              nom + " : impossible d'approcher " + nomA[dir_] + ' ici, il y a de la matière côté mandrin',
            );
            continue;
          }
        }
        for (let ie = 0; ; ie++) {
          const [ap, zz1, H] = essais[ie];
          zEntree = zz1;
          const ch = zEntree === null ? pointGauche : { x: xProfil(zEntree), z: zEntree },
            autre = () => {
              if (ie + 1 >= essais.length) return false;
              mouvements.length = m0;
              position = { ...p0_ };
              alertes.length = w0;
              return true;
            };
          sensApproche = ap;
          if (H.gap > 0.05)
            alerteLimite(
              nom,
              H,
              outil,
              profilLocal
                .filter(p => p.z <= fr.z + 1e-6 && p.z >= ch.z - 1e-6)
                .map(p => ({ x: p.x, z: -p.z }))
                .reverse(),
              1,
            );
          const zz = H.z
              .slice()
              .reverse()
              .map(z => -z),
            hh = H.h.slice().reverse(),
            n = zz.length,
            uA = -ch.z + (ap === 'd' ? garde : 0) + rayonBec; // zz decroissant : du mandrin vers la pointe
          const tz = u => rayonBec - u,
            sx = h => signe * h,
            backX = interieur ? xRetraitInt : xSecurite,
            inz = hh.filter((h, i) => zz[i] <= -ch.z + rayonBec),
            low = Math.min(...inz) - rayonBec,
            tp2 = Math.min(hautMatiere, hiS(ch.z, Math.min(zFaceActuelle, fr.z)));
          if (!(tp2 - low > 0.02)) {
            if (autre()) continue;
            erreur(nom + " : rien à enlever ici, ou pas la place d'entrer côté mandrin");
            mal = 1;
            break;
          }
          const lis = operation.lis !== 'non',
            AH = lis ? null : new Float64Array(n).fill(1e3),
            flis = estNombre(cond.fl) ? { f: cond.fl } : {},
            dep = tp2 - low,
            N = Math.max(1, Math.ceil(dep / cond.ap - 1e-9));
          const lev = q => {
            const o = [];
            let a = null;
            for (let i = 0; i < n; i++) {
              const below = hh[i] - rayonBec < q - 1e-7;
              if (below && a === null)
                a = i
                  ? zz[i] +
                    (zz[i - 1] - zz[i]) *
                      Math.min(1, (q - (hh[i] - rayonBec)) / Math.max(1e-9, hh[i - 1] - hh[i]))
                  : zz[0];
              if (!below && a !== null) {
                o.push([
                  a,
                  zz[i - 1] +
                    (zz[i] - zz[i - 1]) *
                      Math.min(
                        1,
                        Math.max(0, (q - (hh[i - 1] - rayonBec)) / Math.max(1e-9, hh[i] - hh[i - 1])),
                      ),
                ]);
                a = null;
              }
            }
            if (a !== null) o.push([a, zz[n - 1]]);
            return o.map(v => (v[0] > uA ? [uA, v[1], 1] : v)).filter(v => v[0] - v[1] > 0.05);
          };
          let nv = [];
          for (let k = 1; k < N; k++) nv.push([tp2 - (dep * k) / N, 0]);
          if (!lis) {
            const pt = [low];
            for (let i = 0; i < n;) {
              let j = i;
              while (j + 1 < n && Math.abs(hh[j + 1] - hh[i]) < 0.004) j++;
              const v = Math.max(...hh.slice(i, j + 1)) - rayonBec;
              if (zz[i] - zz[j] > 0.4 && v > low + 0.02 && v < tp2 - 0.02 && zz[j] < -ch.z) pt.push(v);
              i = j + 1;
            }
            pt.sort((a, b) => b - a);
            nv = [];
            let a = tp2;
            for (const m of pt.filter((v, i) => !i || pt[i - 1] - v > 0.02)) {
              if (a - m < 0.005) continue;
              const j = Math.ceil((a - m) / cond.ap - 1e-9);
              for (let k = 1; k <= j; k++) nv.push([a - ((a - m) * k) / j, k === j ? 0.01 : 0]);
              a = m;
            }
          }
          deplacer(0, backX, zFaceActuelle + GARDE_Z);
          let pl = tp2,
            coince = false,
            net = 0,
            koS = 0;
          const sortir = () => deplacer(0, backX, null),
            vers = u => {
              sortir();
              deplacer(0, null, tz(u));
            },
            lim_ = x => Math.min(interieur ? -backX : 1e9, x);
            // entree par le haut ou en biais, avec la garde d'approche
          const entre_ = (x, z, f) => {
            if (
              corps(x, z) ||
              sol(z) > x + 0.65 ||
              (ap === 'b' && (corps(x + garde, z - garde) || touche(x + garde, z - garde)))
            )
              coince = true;
            const e = ap === 'b' ? -garde : 0,
              h = Math.max(garde, Math.max(sol(z), sol(z + e)) - x + 0.2);
            sortir();
            deplacer(0, null, z + e);
            deplacer(0, sx(lim_(x + h)), null);
            deplacer(1, sx(x), z, f);
          };
          // degagement au point d'arrivee : a droite seulement s'il n'y a plus de matiere
          const quitte = (x, u, ret, f, haut) => {
            const z = tz(u);
            if ((sensDegagement === 'e' || sensDegagement === 'd') && z >= fr.z - fz - 0.3) {
              if (!ouv && hiS(z + 0.05, z + ret + 0.1) > x + 0.05) koS = 1;
              return deplacer(
                1,
                sx(Math.min(sensDegagement === 'e' ? x + ret : x, interieur ? -xRetraitInt : 1e9)),
                z + ret,
                f,
              );
            }
            deplacer(
              1,
              sx(Math.min(haut, interieur ? -xRetraitInt : 1e9)),
              sensDegagement === 'h' ? null : z - ret,
              f,
            );
          };
          for (const [q, tol] of nv) {
            for (const [a, b, cl] of lev(q + tol)) {
              if (AH)
                for (let j = 0; j < n; j++)
                  if (zz[j] <= a + 1e-9 && zz[j] >= b - 1e-9) AH[j] = Math.min(AH[j], q + rayonBec);
              if (cl) net++;
              if (cl && ap !== 'd') entre_(q, tz(a));
              else if (cl) {
                vers(a);
                if (corps(q, tz(a))) coince = true;
                deplacer(0, sx(Math.max(q, Math.min(interieur ? -backX : 1e9, q + 0.5))), null);
                deplacer(1, sx(q), null);
              } else {
                let ic = zz.findIndex(v => v <= a + 1e-9);
                if (ic < 0) ic = n - 1;
                let i0 = ic;
                while (i0 > 0 && hh[i0 - 1] >= hh[i0] - 1e-9 && hh[i0] - rayonBec < pl - 1e-9) i0--;
                const ph = [];
                for (let i = i0; i < ic; i++) ph.push({ x: Math.min(hh[i] - rayonBec, pl), u: zz[i] });
                ph.push({ x: q, u: a });
                const pp = simplifierPolyligne(
                  ph.map(p => ({ x: p.x, z: p.u })),
                  0.01,
                );
                vers(pp[0].z);
                deplacer(0, sx(Math.max(pp[0].x, Math.min(pl, hautMatiere)) + (interieur ? 0 : 0.3)), null);
                pp.forEach(p => deplacer(1, sx(p.x), tz(p.z)));
              }
              deplacer(1, sx(q), tz(b));
              const air = ouv && tz(b) > zFaceActuelle + 0.5;
              if (!air)
                quitte(
                  q,
                  b,
                  degagementPasses,
                  {},
                  sensDegagement === 'h'
                    ? Math.max(q, Math.min(pl, hautMatiere)) + degagementPasses
                    : q + degagementPasses,
                );
              sortir();
            }
            pl = q;
          }
          // passe de lissage le long du profil
          if (lis) {
            const runs = [];
            let cu = [];
            for (let i = 0; i < n; i++) {
              const x = hh[i] - rayonBec;
              if (
                x < hautMatiere - 1e-4 &&
                zz[i] <= uA + 1e-6 &&
                (zz[i] <= -ch.z + rayonBec || x < hiS(tz(zz[i]) - 0.1, tz(zz[i]) + 0.1) + 3)
              )
                cu.push({ x, z: zz[i] });
              else if (cu.length) {
                cu.push({ x: Math.min(x, hautMatiere + 0.3), z: zz[i] });
                runs.push(cu);
                cu = [];
              }
            }
            if (cu.length) runs.push(cu);
            for (const w of runs) {
              if (w.length < 2 || w[0].z - w[w.length - 1].z < 0.02) continue;
              const q = simplifierPolyligne(w, 0.01),
                bord = q[0].z >= uA - 0.15;
              if (bord) net++;
              if (bord && ap !== 'd') entre_(q[0].x, tz(q[0].z), flis);
              else {
                vers(q[0].z);
                if (corps(q[0].x, tz(q[0].z))) coince = true;
                deplacer(0, sx(Math.min(q[0].x + 0.5, interieur ? -xRetraitInt : 1e9)), null);
              }
              q.forEach(p => deplacer(1, sx(p.x), tz(p.z), flis));
              const e = q[q.length - 1];
              if (tz(e.z) <= zFaceActuelle + 0.5)
                quitte(e.x, e.z, degagementArrivee, flis, e.x + degagementArrivee);
              sortir();
            }
          }
          if (coince || (biais_ && !net)) {
            if (autre()) continue;
            erreur(
              nom +
                (dir_
                  ? " : impossible d'approcher " + nomA[dir_] + ' ici, il y a de la matière côté mandrin'
                  : " : l'outil à gauche n'a pas la place d'entrer, il y a de la matière côté mandrin"),
            );
            mal = 1;
            break;
          }
          if (koS) {
            erreur(
              nom +
                ' : impossible de se dégager ' +
                (sensDegagement === 'e' ? 'en biais' : 'par le côté') +
                " ici, il y a de la matière juste après l'arrivée",
            );
            mal = 1;
            break;
          }
          if (!mouvements.some((m, i) => i >= m0 && m.g > 0)) alerte(nom + ' : rien à enlever ici.');
          {
            const z = tz(uA) + (ap === 'd' ? garde : 0);
            resultat.pts.da = ap;
            if (zEntree !== null && net)
              resultat.pts.a = { ...sommetsOp[iDepart], x: signe * ch.x, z, dep: 1 };
          }
          if (AH) {
            for (let i = 0; i < n; i++) AH[i] = Math.min(AH[i], tp2 + rayonBec);
            let mx = 0;
            for (let i = 1; i < n - 1; i++) {
              if (zz[i] > -ch.z + rayonBec || zz[i] < -fr.z + rayonBec + 0.02) continue;
              let d = AH[i] - hh[i];
              if (d <= mx) continue;
              for (const w of [-1, 1])
                for (let j = i + w; j >= 0 && j < n && Math.abs(zz[j] - zz[i]) < d; j += w)
                  d = Math.min(d, Math.hypot(zz[j] - zz[i], Math.max(0, AH[j] - hh[i])));
              mx = Math.max(mx, d);
            }
            resultat.marche = mx;
            if (mx > 0.1)
              alerte(
                nom +
                  " : sans lissage, la finition aura par endroits jusqu'à environ " +
                  formatNombre(Math.ceil(mx * 10) / 10) +
                  ' mm de plus à prendre.',
              );
          }
          deplacer(0, null, zFaceActuelle + GARDE_Z);
          creuserMatiere({ z: H.z, h: AH ? Array.from(AH).reverse() : H.h });
          break;
        }
        if (mal) continue;
      // ----- Ébauche avec un outil à droite : passes horizontales (ou verticales avec le sens ↓),
      // puis passe de lissage le long du profil.
      } else if (ebauche) {
        const fx = cond.fx / 2,
          fz = cond.fz;
        if (operation.dir === 'd' && !interieur && departAuMilieu) {
          erreur(nom + ' : avec le sens ↓, laisse le point de droite au début du profil');
          continue;
        }
        const zL = arriveeAuMilieu
            ? pointGauche.z - (sensDegagement === 'g' ? Math.min(30, hautMatiere - pointGauche.x + 3) : 0)
            : zFin,
          cut = densifier(profilLocal.map(p => ({ x: p.x + fx, z: p.z })));
          // a droite de l'arrivee
        if (!departAuMilieu)
          cut.push(
            ...densifier([
              { x: cut[0].x, z: zFaceActuelle + GARDE_Z + 3 },
              { x: cut[0].x, z: cut[0].z },
            ]),
          );
        else {
          const xa = pointDroite.x + fx,
            zz0 = [pointDroite.z + 1e-6];
          for (let k = indiceDeZ(pointDroite.z); k >= 0; k--)
            if (zDeIndice(k) > pointDroite.z + 0.05) zz0.push(zDeIndice(k));
          for (const z of zz0) {
            const cu = matiereOp[indiceDeZ(Math.max(z, pointDroite.z + 0.06))];
            cut.push({
              x:
                sensApproche === 'c'
                  ? xa
                  : sensApproche === 'b'
                    ? Math.min(xa + z - pointDroite.z, hautMatiere + rayonBec + 3)
                    : cu > -900
                      ? cu + (cu >= hautMatiere - 1e-6 ? rayonBec + 3 : 0)
                      : xa,
              z,
            });
          }
        }
        if (arriveeAuMilieu && sensDegagement === 'g') {
          for (let z = pointGauche.z; z >= zL; z -= 0.05)
            cut.push({ x: pointGauche.x + fx + pointGauche.z - z, z });
        }
        cut.forEach(p => (p.x = Math.min(p.x, hautMatiere + rayonBec + 3)));
        for (let k = cut.length - 1; k >= 0; k--) if (cut[k].z < zL - 1e-9) cut.splice(k, 1);
        cut.push({ x: hautMatiere + rayonBec + 3, z: zL + (arriveeAuMilieu ? 0 : 0) });
        cut.sort((a, b) => b.z - a.z);
        const A = zFaceActuelle + GARDE_Z + rayonBec,
          B = zL + rayonBec,
          H = champHauteur(cut, rayonBec, A, B, plongeeMaxi, attaque, [0, fz]);
        if (H.gap > 0.05) alerteLimite(nom, H, outil, profilLocal, 0);
        const zMax = departAuMilieu && sensApproche !== 'c' ? pointDroite.z + garde + rayonBec : 1e9,
          clR = departAuMilieu
            ? hiS(Math.min(pointDroite.z + 0.05, zFaceActuelle), pointDroite.z + garde + 4) + 0.05
            : 0,
          tp2 = Math.min(
            hautMatiere,
            Math.max(hiS(zL, departAuMilieu ? pointDroite.z : zFaceActuelle), -1e2),
          );
        const zChamp = H.z,
          hauteurs = H.h,
          n = zChamp.length,
          tz = z => z - rayonBec;
        const avecLissage = operation.lis !== 'non',
          hauteurSansLissage = avecLissage ? null : new Float64Array(n).fill(1e3),
          avanceLissage = estNombre(cond.fl) ? { f: cond.fl } : {};
        const lev = q => {
          const o = [];
          let a = null;
          for (let i = 0; i < n; i++) {
            const below = hauteurs[i] - rayonBec < q - 1e-7;
            if (below && a === null) {
              a = i
                ? zChamp[i] +
                  (zChamp[i - 1] - zChamp[i]) *
                    Math.min(
                      1,
                      (q - (hauteurs[i] - rayonBec)) / Math.max(1e-9, hauteurs[i - 1] - hauteurs[i]),
                    )
                : zChamp[0];
            }
            if (!below && a !== null) {
              o.push([
                a,
                zChamp[i - 1] +
                  (zChamp[i] - zChamp[i - 1]) *
                    Math.min(
                      1,
                      Math.max(
                        0,
                        (q - (hauteurs[i - 1] - rayonBec)) / Math.max(1e-9, hauteurs[i] - hauteurs[i - 1]),
                      ),
                    ),
              ]);
              a = null;
            }
          }
          if (a !== null) o.push([a, zChamp[n - 1]]);
          return o.map(v => (v[0] > zMax && q > clR ? [zMax, v[1], 1] : v)).filter(v => v[0] - v[1] > 0.05);
        };
        const niveauBas =
            Math.min(...hauteurs.filter((q, i) => zChamp[i] <= zMax || !departAuMilieu)) - rayonBec,
          profondeurTotale = tp2 - niveauBas,
          nbPasses = Math.max(1, Math.ceil(profondeurTotale / cond.ap - 1e-9)),
          open = z => z > zFaceActuelle + 0.05 + rayonBec;
        const sx = h => signe * h,
          hi = interieur ? xRetraitInt : xSecurite;
        const ret = degagementPasses,
          xRetrait = interieur ? hi : xSecurite;
        deplacer(0, xRetrait, zFaceActuelle + GARDE_Z);
        if (operation.dir === 'd' && !interieur) {
          for (let i = 1; i < n; i++)
            if (hauteurs[i] < hauteurs[i - 1] - 0.01) {
              erreur(nom + ' : le sens ↓ demande un profil qui monte toujours vers le mandrin');
              break;
            }
          const K = Math.ceil((zFaceActuelle - zL) / cond.ap - 1e-9);
          let zk = [];
          for (let k = 1; k < K; k++) zk.push(zFaceActuelle - ((zFaceActuelle - zL) * k) / K);
          if (!avecLissage) {
            // sans lissage : une passe devant chaque epaulement et au bout
            const mu = [];
            for (let i = 1; i < profilLocal.length; i++)
              if (
                Math.abs(profilLocal[i].z - profilLocal[i - 1].z) < 1e-6 &&
                profilLocal[i].x - profilLocal[i - 1].x > 0.05
              )
                mu.push(profilLocal[i].z + fz + 0.01);
            mu.push(zL + 0.01);
            zk = [];
            let a = zFaceActuelle;
            for (const m of [...new Set(mu)]
              .filter(m => m < zFaceActuelle - 0.02 && m > zL)
              .sort((a, b) => b - a)) {
              const j = Math.ceil((a - m) / cond.ap - 1e-9);
              for (let k = 1; k <= j; k++) zk.push(a - ((a - m) * k) / j);
              a = m;
            }
          }
          for (const z of zk) {
            const i = zChamp.findIndex(q => q <= z + rayonBec + 1e-9),
              x = Math.max(...hauteurs.slice(0, i + 1)) - rayonBec;
            if (x >= hautMatiere - 0.02) break;
            if (hauteurSansLissage)
              for (let j = 0; j < n; j++)
                if (zChamp[j] - rayonBec >= z - 1e-9)
                  hauteurSansLissage[j] = Math.min(hauteurSansLissage[j], x + rayonBec);
            deplacer(0, null, z);
            deplacer(1, x, null);
            deplacer(1, x + 0.3, z + 0.3);
            deplacer(0, xSecurite, null);
          }
        } else {
          let pl = tp2;
          let nv = [];
          for (let k = 1; k < nbPasses; k++) nv.push([tp2 - (profondeurTotale * k) / nbPasses, 0]);
          if (!avecLissage) {
            // sans lissage : une passe droite au O de chaque portee, et au dernier O
            const pt = [niveauBas];
            for (let i = 0; i < n;) {
              let j = i;
              while (j + 1 < n && Math.abs(hauteurs[j + 1] - hauteurs[i]) < 0.004) j++;
              const v = Math.max(...hauteurs.slice(i, j + 1)) - rayonBec;
              if (
                zChamp[i] - zChamp[j] > 0.4 &&
                v > niveauBas + 0.02 &&
                v < tp2 - 0.02 &&
                (zChamp[i] <= zMax || !departAuMilieu)
              )
                pt.push(v);
              i = j + 1;
            }
            pt.sort((a, b) => b - a);
            nv = [];
            let a = tp2;
            for (const m of pt.filter((v, i) => !i || pt[i - 1] - v > 0.02)) {
              if (a - m < 0.005) continue;
              const j = Math.ceil((a - m) / cond.ap - 1e-9);
              for (let k = 1; k <= j; k++) nv.push([a - ((a - m) * k) / j, k === j ? 0.01 : 0]);
              a = m;
            }
          }
          for (const [q, tol] of nv) {
            const L = lev(q + tol);
            for (const [a, b, cl] of L) {
              if (hauteurSansLissage)
                for (let j = 0; j < n; j++)
                  if (zChamp[j] <= a + 1e-9 && zChamp[j] >= b - 1e-9)
                    hauteurSansLissage[j] = Math.min(hauteurSansLissage[j], q + rayonBec);
              if (cl) {
                deplacer(0, xRetrait, null);
                deplacer(0, null, tz(a));
                deplacer(0, sx(q), null);
              } else if (open(a)) {
                deplacer(0, null, zFaceActuelle + GARDE_Z);
                deplacer(0, sx(q), null);
              } else {
                // poche : descend en suivant la pente admise depuis le niveau precedent
                let ia = zChamp.findIndex(v => v <= a + 1e-9);
                if (ia < 0) ia = n - 1;
                let i0 = ia;
                while (
                  i0 > 0 &&
                  hauteurs[i0 - 1] >= hauteurs[i0] - 1e-9 &&
                  hauteurs[i0] - rayonBec < pl - 1e-9
                )
                  i0--;
                const ph = [];
                for (let i = i0; i < ia; i++)
                  ph.push({ x: Math.min(hauteurs[i] - rayonBec, pl), z: zChamp[i] - rayonBec });
                ph.push({ x: q, z: a - rayonBec });
                const pp = simplifierPolyligne(ph, 0.01);
                deplacer(0, xRetrait, null);
                deplacer(0, null, pp[0].z);
                deplacer(0, sx(Math.max(pp[0].x, Math.min(pl, hautMatiere)) + (interieur ? 0 : 0.3)), null);
                pp.forEach(p => deplacer(1, sx(p.x), p.z));
              }
              deplacer(1, sx(q), tz(b)); // sortie droite : en avance travail jusqu'au-dessus de l'epaulement, pas de rapide contre la matiere
              deplacer(
                1,
                sx(
                  Math.min(
                    sensDegagement === 'h' ? Math.max(q, Math.min(pl, hautMatiere)) + ret : q + ret,
                    interieur ? -Math.max(0, hi - 0.0) : 1e9,
                  ),
                ),
                tz(b) + (sensDegagement === 'h' ? 0 : ret),
              );
              if (open(a) && !cl) deplacer(0, null, zFaceActuelle + GARDE_Z);
              else deplacer(0, xRetrait, null);
            }
            pl = q;
          }
        }
        // passe de demi-finition le long du profil
        // ne suit que les zones sous le brut
        const runs = [];
        let cur = [];
        if (avecLissage) {
          const allz = zChamp.map((z, i) => ({ x: hauteurs[i] - rayonBec, z: z - rayonBec }));
          for (const p of allz) {
            if (
              p.x < hautMatiere - 1e-4 &&
              !(
                departAuMilieu &&
                sensApproche !== 'c' &&
                p.z > pointDroite.z + (sensApproche === 'b' ? garde : 0) + 1e-6
              )
            )
              cur.push(p);
            else if (cur.length) {
              cur.push({ x: Math.min(p.x, hautMatiere + 0.3), z: p.z });
              runs.push(cur);
              cur = [];
            }
          }
          if (cur.length) runs.push(cur);
        }
        for (const u of runs) {
          if (u.length < 2 || u[0].z - u[u.length - 1].z < 0.02) continue;
          const q = simplifierPolyligne(u, 0.01),
            op = q[0].z > zFaceActuelle + 0.5;
          deplacer(0, xRetrait, op ? zFaceActuelle + GARDE_Z : position.z);
          if (op) deplacer(0, sx(q[0].x), null);
          else {
            deplacer(0, null, q[0].z);
            deplacer(1, sx(q[0].x), null, avanceLissage);
          }
          q.slice(1).forEach(p => deplacer(1, sx(p.x), p.z, avanceLissage));
          const e = q[q.length - 1];
          deplacer(
            1,
            sx(e.x + degagementArrivee),
            sensDegagement === 'h' ? null : e.z + degagementArrivee,
            avanceLissage,
          );
          if (interieur) {
            if (position.x > xRetrait) deplacer(0, xRetrait, null);
          } else deplacer(0, xRetrait, null);
        }
        if (hauteurSansLissage) {
          for (let i = 0; i < n; i++) hauteurSansLissage[i] = Math.min(hauteurSansLissage[i], tp2 + rayonBec); // marches laissees, mesurees au plus court
          let mx = 0;
          for (let i = 1; i < n - 1; i++) {
            if (
              zChamp[i] > zFaceActuelle + rayonBec ||
              (departAuMilieu && zChamp[i] > zMax) ||
              zChamp[i] > (departAuMilieu ? pointDroite.z + rayonBec : 1e9) ||
              zChamp[i] < zL + rayonBec + 0.02
            )
              continue;
            let d = hauteurSansLissage[i] - hauteurs[i];
            if (d <= mx) continue;
            for (const w of [-1, 1])
              for (let j = i + w; j >= 0 && j < n && Math.abs(zChamp[j] - zChamp[i]) < d; j += w)
                d = Math.min(
                  d,
                  Math.hypot(zChamp[j] - zChamp[i], Math.max(0, hauteurSansLissage[j] - hauteurs[i])),
                );
            mx = Math.max(mx, d);
          }
          resultat.marche = mx;
          if (mx > 0.1)
            alerte(
              nom +
                " : sans lissage, la finition aura par endroits jusqu'à environ " +
                formatNombre(Math.ceil(mx * 10) / 10) +
                ' mm de plus à prendre.',
            );
        }
        deplacer(0, null, zFaceActuelle + GARDE_Z);
        creuserMatiere({ z: zChamp, h: hauteurSansLissage || hauteurs });
      } else {
        // ----- Finition
        // finition : profil exact
        const segsFinition = decouperAuxResiduels(
            interieur ? segsInt.map(inverserSegment).reverse() : [...segsExt],
            Zu,
          ),
          pts = densifier(profilLocal);
        const hA =
          aGauche &&
          iDroite < iDernier - chute &&
          Math.abs(sommetsOp[iDroite + 1].z - pointDroite.z) < 1e-6 &&
          signe * (sommetsOp[iDroite + 1].x - sommetsOp[iDroite].x) > 0.01
            ? pointDroite.z + 2.5 * rayonBec + 0.1
            : pointDroite.z;
        const zL = zFin,
          A = 0 + rayonBec;
        let champ = aGauche
          ? ecartChamp(
              champHauteurGauche(
                [
                  ...densifier([
                    { x: profilLocal[0].x, z: profilLocal[0].z + 2 * rayonBec + 1 },
                    profilLocal[0],
                  ]),
                  ...pts,
                  ...obst(pointGauche.z, 1),
                  ...restant(pointGauche.z, pointDroite.z),
                ],
                Math.max(rayonBec, 1e-4),
                profilLocal[0].z + rayonBec,
                pointGauche.z - 10,
                plongeeMaxi,
                attaque,
                [0],
              ),
              hA,
              pointGauche.z,
              pts,
              Math.max(rayonBec, 1e-4),
            )
          : champHauteur(
              [...pts, { x: hautMatiere + rayonBec + 3, z: zL }],
              Math.max(rayonBec, 1e-4),
              A,
              zL + rayonBec,
              plongeeMaxi,
              attaque,
            );
        if (aGauche) {
          let i = champ.z.length - 1;
          while (i > 0 && (champ.z[i] < pointGauche.z - 1e-6 || champ.h[i] - champ.h0[i] > 0.6)) i--;
          const apOK = (x, z) =>
              dir_ === 'b'
                ? !corps(x + garde, z - garde) &&
                  !touche(x + garde, z - garde) &&
                  sol(z - garde) <= x + garde - 0.2
                : dir_ === 'd'
                  ? !corps(x, z - garde) && !touche(x, z - garde) && sol(z - garde) <= x + 0.65
                  : true,
            bon =
              !corps(champ.h[i] - rayonBec, champ.z[i] + rayonBec) &&
              apOK(champ.h[i] - rayonBec, champ.z[i] + rayonBec),
            biais = dir_ === 'b' || dir_ === 'd';
          if (!bon || mur || champ.gap > 0.02) {
            let m = bon && !mur ? gain(champ, champ.z[i], 0.02) - 0.05 : -1;
            for (const z0 of entrees(0, biais ? garde + 0.2 : 0).map(q =>
              biais && q[0] !== q[1] ? q[0] + garde + 0.1 : q[0],
            )) {
              const q = ecartChamp(
                champHauteurGauche(
                  [
                    ...densifier([
                      { x: profilLocal[0].x, z: profilLocal[0].z + 2 * rayonBec + 1 },
                      profilLocal[0],
                    ]),
                    { x: xProfil(z0), z: z0 },
                    ...pts.filter(p => p.z >= z0),
                  ],
                  Math.max(rayonBec, 1e-4),
                  profilLocal[0].z + rayonBec,
                  z0 - GB.D - 2,
                  plongeeMaxi,
                  attaque,
                  [0],
                  avant(z0, 1),
                ),
                hA,
                z0,
                pts,
                Math.max(rayonBec, 1e-4),
              );
              for (let j = 0; j < q.z.length; j++) if (q.z[j] < z0 - 1e-6) q.h[j] = 1e3;
              const v = gain(q, z0, 0.02);
              if (v > m) {
                m = v;
                champ = q;
                zEntree = z0;
              }
            }
            if (biais) {
              let mh = 0;
              for (const [z0] of entrees(0, 0)) {
                const q = ecartChamp(
                  champHauteurGauche(
                    [
                      ...densifier([
                        { x: profilLocal[0].x, z: profilLocal[0].z + 2 * rayonBec + 1 },
                        profilLocal[0],
                      ]),
                      { x: xProfil(z0), z: z0 },
                      ...pts.filter(p => p.z >= z0),
                    ],
                    Math.max(rayonBec, 1e-4),
                    profilLocal[0].z + rayonBec,
                    z0 - GB.D - 2,
                    plongeeMaxi,
                    attaque,
                    [0],
                    avant(z0, 1),
                  ),
                  hA,
                  z0,
                  pts,
                  Math.max(rayonBec, 1e-4),
                );
                mh = Math.max(mh, gain(q, z0, 0.02));
              }
              if (mh > Math.max(m, 0) + 0.5) {
                erreur(
                  nom + " : impossible d'approcher " + nomA[dir_] + ' ici, il y a de la matière côté mandrin',
                );
                continue;
              }
            }
          }
        }
        const cave = segsFinition.some(
          q =>
            q.t === 'a' && longueur(soustraire(q.p0, q.c)) < rayonBec - 1e-6 && (interieur ? q.ccw : !q.ccw),
        );
        const limg = champ.gap > 0.02;
        if (
          limg &&
          (aGauche ||
            (!departAuMilieu && !arriveeAuMilieu) ||
            champ.z.some(
              (z, i) =>
                z > pointGauche.z + 0.05 && z < pointDroite.z + rayonBec && champ.h[i] - champ.h0[i] > 0.02,
            ))
        )
          alerteLimite(
            nom,
            champ,
            outil,
            aGauche
              ? profilLocal
                  .filter(p => p.z <= pointDroite.z + 1e-6 && p.z >= (zEntree ?? pointGauche.z) - 1e-6)
                  .map(p => ({ x: p.x, z: -p.z }))
                  .reverse()
              : profilLocal,
            1,
          );
        if (cave)
          alerte(
            nom +
              ' : un rayon creux est plus petit que le rayon de bec (' +
              formatNombre(rayonBec) +
              '), il restera de la matière.',
          );
        const enCorrection = piece.corr !== 'calc' && !limg && !cave && zEntree === null;
        resultat.exact = enCorrection;
        const FF = aGauche ? [] : segsFace,
          xin = interieur
            ? null
            : FF.length
              ? xBasFace < 0.01
                ? -rayonBec
                : xBasFace - Math.max(0.5, rayonBec)
              : null;
        const all = interieur ? segsFinition.slice() : [...FF, ...segsFinition];
        if (!interieur && FF.length) all[0] = { ...all[0], p0: { x: xin, z: 0 } };
        const n9 = all.length,
          bx = interieur ? xRetraitInt : xSecurite,
          lx = interieur ? -bx : 1e9,
          ls = p => ({ x: signe * p.x, z: p.z }),
          sg = aRebours ? -1 : 1,
          ex0 = 1.5 * rayonBec + 0.1;
        const PT = i => ls(i === 0 ? all[0].p0 : i === iDernier ? all[n9 - 1].p1 : sommetsOp[i]),
          cr = (a, b) => sg * produitVectoriel(ls(directionAuBout(a, 1)), ls(directionAuBout(b, 0))) < -0.02;
        let pointDepart = PT(iDepart),
          pointArrivee = PT(iArrivee);
        const pe = all[n9 - 1].p1,
          wl = { t: 'l', p0: pe, p1: { x: pe.x + signe * ex0, z: pe.z }, i: -1 };
        const segsParcourus = aRebours
          ? all
              .slice(iArrivee, iDepart === iDernier ? n9 : iDepart)
              .map(inverserSegment)
              .reverse()
          : all.slice(iDepart, iArrivee === iDernier ? n9 : iArrivee);
          // angle rentrant : on part un peu avant et on finit un peu apres, pour que le rayon de bec porte des deux cotes
        const court = (q, e) => {
          const L = longueur(soustraire(q.p1, q.p0));
          return pointADistance(q, Math.min(ex0, L * 0.95), e);
        };
        if (aGauche) {
        } else if (aRebours && iDepart === iDernier) {
          segsParcourus.unshift(inverserSegment(wl));
          pointDepart = ls(wl.p1);
        } else {
          const q = aRebours ? inverserSegment(all[iDepart]) : iDepart > 0 ? all[iDepart - 1] : null;
          if (q && cr(q, segsParcourus[0])) {
            const p = court(q, 1);
            segsParcourus.unshift({ ...q, p0: p });
            pointDepart = ls(p);
          }
        }
        if (!aRebours && iArrivee === iDernier) {
          segsParcourus.push(wl);
          pointArrivee = ls(wl.p1);
        } else {
          const q = aRebours ? (iArrivee > 0 ? inverserSegment(all[iArrivee - 1]) : null) : all[iArrivee];
          if (q && cr(segsParcourus[segsParcourus.length - 1], q)) {
            const p = court(q, 0);
            segsParcourus.push({ ...q, p1: p });
            pointArrivee = ls(p);
          }
        }
        if (!aGauche && iDepart > 0 && iDepart !== iDernier && sensApproche !== 'h') {
          const d = ls(directionAuBout(segsParcourus[0], 0));
          if (d.x < -0.3) {
            const q = { x: pointDepart.x - d.x * ex0, z: pointDepart.z - d.z * ex0 };
            segsParcourus.unshift({ t: 'l', p0: ls(q), p1: ls(pointDepart), i: -1 });
            pointDepart = q;
          }
        }
        if (
          aRebours
            ? (sensDegagement === 'd' || sensDegagement === 'b') && iArrivee > 0
            : iArrivee !== iDernier && (sensDegagement === 'c' || sensDegagement === 'g')
        ) {
          const d = ls(directionAuBout(segsParcourus[segsParcourus.length - 1], 1));
          if (d.x > 0.3) {
            const q = { x: pointArrivee.x + d.x * ex0, z: pointArrivee.z + d.z * ex0 };
            segsParcourus.push({ t: 'l', p0: ls(pointArrivee), p1: ls(q), i: -1 });
            pointArrivee = q;
          }
        }
        if (
          aRebours &&
          !aGauche &&
          180 - attaque - PLAQUETTES[outil.plq][0] < 15 &&
          segsParcourus.some(q => directionAuBout(q, 0).z > 0.5)
        )
          alerte(
            nom +
              ' : de gauche à droite, la plaquette ' +
              outil.plq +
              ' coupe avec son arête arrière (' +
              formatNombre(anglePlongee(outil)) +
              '° de dégagement), elle risque de frotter. Prends plutôt DNMG, TNMG ou VNMG.',
          );
          // matiere dans la direction ou l'outil va
        const bloc = (p, dz, dx, dist) => {
            for (let k = 1; k <= Math.round(dist * 10); k++) {
              const z = p.z + (dz * k) / 10;
              if (z < zFaceActuelle && matiereOp[indiceDeZ(z)] > p.x + (dx * k) / 10 + 0.28) return true;
            }
            return densifier(profilLocal).some(q => {
              const d = (q.z - p.z) * dz;
              return d > 0.01 && d < dist && q.x > p.x + dx * d + 0.01;
            });
          },
          dd = Math.max(degagementArrivee, 0.3);
        const nrm = (q, e) => {
          const d = ls(directionAuBout(q, e));
          return { x: -sg * d.z, z: sg * d.x };
        };
        let cheminBec = null,
          stopC = false;
        const chemin = () => {
          // centre de bec : face puis champ, coupe aux deux points
          let W = champ.z
            .map((z, i) => ({ x: champ.h[i], z, g: champ.h[i] - champ.h0[i] }))
            .filter(p => p.x < hautMatiere + rayonBec + 1);
          if (!interieur && FF.length) W = [{ x: xin, z: rayonBec }, ...W];
          const c0 = ajouter(pointDepart, nrm(segsParcourus[0], 0), rayonBec),
            c1 = ajouter(pointArrivee, nrm(segsParcourus[segsParcourus.length - 1], 1), rayonBec),
            near = q => {
              let m = 1e9,
                k = 0,
                pt = q;
              for (let i = 1; i < W.length; i++) {
                const d = soustraire(W[i], W[i - 1]),
                  t = Math.max(
                    0,
                    Math.min(1, produitScalaire(soustraire(q, W[i - 1]), d) / (produitScalaire(d, d) || 1)),
                  ),
                  p = ajouter(W[i - 1], d, t),
                  e = longueur(soustraire(p, q));
                if (e < m - 1e-9) {
                  m = e;
                  k = i;
                  pt = p;
                }
              }
              return { k, pt };
            };
          let n0 = near(c0);
          const n1 = near(c1);
          if (aGauche) {
            let k = W.length - 1;
            while (k > 0 && (W[k].z < (zEntree ?? pointGauche.z) - 1e-6 || W[k].g > 0.6)) k--;
            n0 = { k: k + 1, pt: W[k] };
          }
          if (W.length < 2 || (aRebours ? n1.k > n0.k : n1.k < n0.k)) {
            erreur(nom + " : la plaquette ne peut pas aller du départ à l'arrivée");
            stopC = true;
            return;
          }
          const md = aRebours ? W.slice(n1.k, n0.k).reverse() : W.slice(n0.k, n1.k);
          cheminBec = simplifierPolyligne(
            [
              ...(segsParcourus[0].i === -1 ? [c0] : []),
              n0.pt,
              ...md,
              n1.pt,
              ...(segsParcourus[segsParcourus.length - 1].i === -1 && c1.x > n1.pt.x - 0.02 ? [c1] : []),
            ],
            0.002,
          );
        };
        if (aGauche) {
          if (!enCorrection) {
            chemin();
            if (stopC) continue;
            pointDepart = { x: cheminBec[0].x - rayonBec, z: cheminBec[0].z + rayonBec };
          }
          if (zEntree !== null || Math.abs(pointDepart.z - pointGauche.z) > 0.05)
            resultat.pts.a = { ...sommetsOp[iDepart], x: signe * pointDepart.x, z: pointDepart.z, dep: 1 };
          if (corps(pointDepart.x, pointDepart.z)) {
            erreur(nom + " : l'outil à gauche n'a pas la place d'entrer, il y a de la matière côté mandrin");
            continue;
          }
          if (
            hiS(pointDepart.z - 0.1, Math.min(pointDepart.z + 0.1, zFaceActuelle)) >
            pointDepart.x + garde - 0.2
          ) {
            erreur(nom + " : impossible d'approcher par le haut, il y a de la matière au-dessus du départ");
            continue;
          }
        }
        if (
          !aGauche &&
          sensApproche === 'h' &&
          hiS(Math.min(pointDepart.z + 0.05, zFaceActuelle), pointDepart.z + garde) >
            pointDepart.x + garde - 0.2
        ) {
          erreur(nom + " : impossible d'approcher par le haut, il y a de la matière au-dessus du départ");
          continue;
        }
        if (
          aGauche &&
          ((sensApproche === 'b' &&
            (corps(pointDepart.x + garde, pointDepart.z - garde) ||
              touche(pointDepart.x + garde, pointDepart.z - garde) ||
              sol(pointDepart.z - garde) > pointDepart.x + garde - 0.2)) ||
            (sensApproche === 'd' &&
              (corps(pointDepart.x, pointDepart.z - garde) ||
                touche(pointDepart.x, pointDepart.z - garde) ||
                sol(pointDepart.z - garde) > pointDepart.x + 0.65)))
        ) {
          erreur(
            nom +
              " : impossible d'approcher " +
              nomA[sensApproche] +
              ' ici, il y a de la matière côté mandrin',
          );
          continue;
        }
        if (
          sensApproche === 'c' &&
          pointDepart.z < -0.01 &&
          hiC(pointDepart.z + 0.01, pointDepart.z + garde) > pointDepart.x + 0.01
        ) {
          erreur(
            nom + " : impossible d'approcher par le côté, le profil est plus haut juste à droite du départ",
          );
          continue;
        }
        if (sensApproche === 'd' && bloc(pointDepart, -1, 0, garde)) {
          erreur(nom + " : impossible d'approcher par la gauche, il y a de la matière à gauche du départ");
          continue;
        }
        if (aGauche && sensApproche === 'b' && bloc(pointDepart, -1, 1, garde)) {
          erreur(nom + " : impossible d'approcher en biais ici, il y a de la matière côté mandrin");
          continue;
        }
        if (
          !aGauche &&
          sensApproche === 'b' &&
          densifier(profilLocal).some(
            p =>
              p.z > pointDepart.z + 0.01 &&
              p.z < pointDepart.z + garde &&
              p.x > pointDepart.x + (p.z - pointDepart.z) + 0.01,
          )
        ) {
          erreur(nom + " : impossible d'approcher en biais ici, le profil est trop haut à droite du départ");
          continue;
        }
        if (
          (sensDegagement === 'c' && bloc(pointArrivee, -1, 0, dd)) ||
          (aRebours && sensDegagement === 'd' && bloc(pointArrivee, 1, 0, dd))
        ) {
          erreur(nom + " : impossible de se dégager par le côté, il y a de la matière juste après l'arrivée");
          continue;
        }
        if (
          (sensDegagement === 'g' && bloc(pointArrivee, -1, 1, dd)) ||
          (aRebours && sensDegagement === 'b' && bloc(pointArrivee, 1, 1, dd))
        ) {
          erreur(nom + ' : impossible de se dégager en biais de ce côté, il y a de la matière');
          continue;
        }
        const pointApproche =
          sensApproche === 'h'
            ? { x: pointDepart.x + garde, z: pointDepart.z }
            : sensApproche === 'b'
              ? { x: pointDepart.x + garde, z: pointDepart.z + (aGauche ? -garde : garde) }
              : { x: pointDepart.x, z: pointDepart.z + (sensApproche === 'd' ? -garde : garde) };
        if (
          sensApproche === 'h' &&
          Math.max(
            hiC(pointDepart.z - 0.3, pointDepart.z + 1e-6),
            aRebours && !aGauche ? hiS(pointDepart.z - 0.3, pointDepart.z - 0.05) : -1e9,
          ) >
            pointDepart.x + garde - 0.3
        )
          pointApproche.z += 0.5;
        const hw = hiS(pointArrivee.z - 0.35, pointArrivee.z + 0.1),
          up =
            hw > pointArrivee.x + 0.3
              ? hw + Math.max(degagementArrivee, interieur ? 0.2 : 0.5)
              : pointArrivee.x + degagementArrivee,
          pointSortie =
            sensDegagement === 'h'
              ? { x: up, z: pointArrivee.z }
              : sensDegagement === 'b'
                ? { x: pointArrivee.x + degagementArrivee, z: pointArrivee.z + degagementArrivee }
                : sensDegagement === 'g'
                  ? { x: pointArrivee.x + degagementArrivee, z: pointArrivee.z - degagementArrivee }
                  : {
                      x: pointArrivee.x,
                      z: pointArrivee.z + (sensDegagement === 'd' ? degagementArrivee : -degagementArrivee),
                    };
        if (
          !aGauche &&
          !aRebours &&
          !enCorrection &&
          departAuMilieu &&
          (sensApproche === 'h' || (sensApproche === 'b' && segsParcourus[0].i !== -1))
        ) {
          if (!cheminBec) chemin();
          if (stopC) continue;
          const f = { x: cheminBec[0].x - rayonBec, z: cheminBec[0].z - rayonBec };
          if (f.x > pointDepart.x + 0.05) {
            pointApproche.z = f.z + (sensApproche === 'b' ? garde : 0);
            pointApproche.x = Math.max(
              pointApproche.x,
              f.x + garde,
              hiS(pointApproche.z - 0.1, Math.min(pointApproche.z + 0.1, zFaceActuelle)) + 0.3,
            );
            for (let d = 0.1; d <= longueurArete(outil) && pointApproche.z + d < zFaceActuelle; d += 0.1)
              pointApproche.x = Math.max(
                pointApproche.x,
                matiereOp[indiceDeZ(pointApproche.z + d)] -
                  Math.max(0, d - 2 * rayonBec - 0.15) *
                    Math.tan((Math.max(0, anglePlongee(outil)) * Math.PI) / 180) +
                  0.2,
              );
            resultat.pts.a = { ...sommetsOp[iDepart], x: signe * f.x, z: f.z, dep: 1 };
          }
        }
        pointApproche.x = Math.min(pointApproche.x, lx);
        if (pointSortie.x > lx) {
          if (pointSortie.z !== pointArrivee.z)
            pointSortie.z =
              pointArrivee.z +
              ((pointSortie.z - pointArrivee.z) * Math.max(0, lx - pointArrivee.x)) /
                Math.max(1e-6, pointSortie.x - pointArrivee.x);
          pointSortie.x = lx;
        }
        deplacer(0, bx, zFaceActuelle + GARDE_Z);
        deplacer(0, null, pointApproche.z);
        if (
          (sensApproche === 'c' || sensApproche === 'd') &&
          pointApproche.z < zFaceActuelle + 0.5 &&
          pointApproche.x + 0.8 < signe * bx
        ) {
          deplacer(0, signe * (pointApproche.x + 0.8), null);
          deplacer(1, signe * pointApproche.x, null);
        } else deplacer(0, signe * pointApproche.x, null);
        if (enCorrection) {
          deplacer(1, signe * pointDepart.x, pointDepart.z, { comp: interieur === aRebours ? 'G42' : 'G41' });
          for (const q of segsParcourus) {
            if (q.t === 'l') deplacer(1, q.p1.x, q.p1.z);
            else {
              const w = balayageArc(q),
                n = Math.abs(w) > 3.05 ? 2 : 1,
                a0 = angleAutour(q.p0, q.c),
                Rr = longueur(soustraire(q.p0, q.c));
              for (let k = 1; k <= n; k++) {
                const e =
                  k === n
                    ? q.p1
                    : {
                        x: q.c.x + Rr * Math.sin(a0 + (w * k) / n),
                        z: q.c.z + Rr * Math.cos(a0 + (w * k) / n),
                      };
                deplacer(q.ccw ? 3 : 2, e.x, e.z, { R: Rr, c: q.c });
              }
            }
          }
          deplacer(1, signe * pointSortie.x, pointSortie.z, { comp: 'G40' });
        } else {
          if (!cheminBec) chemin();
          if (stopC) continue;
          cheminBec.forEach(p =>
            deplacer(1, signe * (p.x - rayonBec), aGauche ? p.z + rayonBec : p.z - rayonBec),
          );
          const fe = cheminBec[cheminBec.length - 1],
            ft = { x: fe.x - rayonBec, z: aGauche ? fe.z + rayonBec : fe.z - rayonBec };
          if (
            aGauche &&
            ft.z > pointArrivee.z + 0.3 &&
            densifier(profilLocal).some(
              p => p.z >= pointArrivee.z - 1 && p.z <= ft.z && p.x > Math.min(pointSortie.x, ft.x) + 0.03,
            )
          ) {
            pointSortie.x = Math.min(lx, Math.max(pointSortie.x, ft.x + degagementArrivee));
            pointSortie.z = ft.z;
          } else if (
            pointSortie.x < ft.x - 0.02 &&
            Math.hypot(ft.x - pointArrivee.x, ft.z - pointArrivee.z) > 0.3
          ) {
            pointSortie.x = Math.min(lx, ft.x + degagementArrivee);
            pointSortie.z = ft.z;
          }
          if (aGauche && Math.abs(pointSortie.z - pointArrivee.z) > 0.02) {
            const h2 = hiS(pointSortie.z - 0.35, pointSortie.z + 0.1);
            if (h2 > pointSortie.x + 0.05)
              pointSortie.x = Math.min(lx, h2 + Math.max(degagementArrivee, interieur ? 0.2 : 0.5));
          }
          deplacer(1, signe * pointSortie.x, pointSortie.z);
        }
        if (interieur) {
          // ressort tout droit, ecarte de toute la paroi jusqu'a l'entree
          const pr = Math.max(
              hiC(pointArrivee.z + 1e-6, 1),
              Math.min(
                -0.01,
                hiS(Math.min(pointArrivee.z + 0.05, zFaceActuelle), zFaceActuelle) +
                  (iDroite > 0 || iGauche < iDernier ? 0.02 : -degagementArrivee),
              ),
              -1e3,
            ),
            xo = Math.min(lx, Math.max(pointSortie.x, pr + degagementArrivee));
          if (outil.dmin > 0) {
            const opp = -Math.max(pr, pointSortie.x - degagementArrivee);
            if (outil.dmin + xo > opp + 1e-6) {
              erreur(
                nom +
                  ' : en se dégageant, le dos de la barre (Ø mini ' +
                  formatNombre(outil.dmin) +
                  ") touche l'autre côté du trou",
              );
              continue;
            }
          }
          deplacer(0, -xo, null);
          resultat.xo = -xo;
        } else deplacer(0, bx, null);
        deplacer(0, null, zFaceActuelle + GARDE_Z);
        if (!interieur && !departAuMilieu && !aGauche) zFaceActuelle = Math.min(zFaceActuelle, 0);
        creuserMatiere(champ);
      }
    // ===== GORGES : plongées (directes, brise-copeaux ou débourrage), ébauche et finition des flancs
    } else if (operation.k === 'gext' || operation.k === 'gint' || operation.k === 'gface') {
      const largeurOutil = outil.w;
      if (!(largeurOutil > 0)) {
        erreur(nom + " : largeur d'outil manquante");
        continue;
      }
      resultat.w = largeurOutil;
      const sdx = operation.k === 'gext' ? 'ext' : operation.k === 'gint' ? 'int' : 'face',
        bx = interieur ? Math.max(0, rayonRetraitInterieur(trous, profilInt) - 0.5) : xSecurite;
      if (interieur) deplacer(0, bx, zFaceActuelle + GARDE_Z);
      else deplacer(0, xSecurite, zFaceActuelle + GARDE_Z);
      const gv = cond.g > 0 ? cond.g : 0.5,
        sommetsGorge = sommetsGorges(piece, contour, operation),
        fk = (k, n, d) => {
          if (!k) return d;
          const i = sommetsGorge.findIndex(v => v.k === k);
          if (i < 0) {
            alerte(nom + ' : le point ' + n + " choisi n'existe plus, je reprends toute la gorge.");
            return d;
          }
          return i;
        };
      if (!sommetsGorge.length) {
        erreur(
          nom +
            ' : pas de gorge ' +
            (sdx === 'face' ? 'de face' : sdx === 'int' ? 'intérieure' : 'extérieure') +
            ' sur le profil',
        );
        continue;
      }
      const ia = fk(operation.pa, 'de départ', 0),
        ib = fk(operation.pb, "d'arrivée", sommetsGorge.length - 1);
      if (ia === ib) {
        erreur(nom + " : le départ et l'arrivée sont au même point");
        continue;
      }
      const rvs = ib < ia,
        i0 = Math.min(ia, ib),
        i1 = Math.max(ia, ib);
      resultat.pts = { a: sommetsGorge[ia], b: sommetsGorge[ib], da: 'h', db: 'h', g: gv };
      const cvg = (couverture[operation.k] = couverture[operation.k] || {
        n: sommetsGorge.filter((v, i) => i && sommetsGorge[i - 1].g === v.g).length,
        s: new Set(),
      });
      for (let q = i0 + 1; q <= i1; q++) if (sommetsGorge[q].g === sommetsGorge[q - 1].g) cvg.s.add(q);
      const gl = [
        ...new Set(
          (rvs ? sommetsGorge.slice(i0, i1 + 1).reverse() : sommetsGorge.slice(i0, i1 + 1)).map(v => v.g),
        ),
      ];
      let stop = false;
      for (const g of gl) {
        if (outil.prof > 0 && g.d > outil.prof + 1e-6) {
          erreur('Gorge ' + (g.i + 1) + ' : profonde de ' + formatNombre(Math.round(g.d * 100) / 100) + ' mm, ' + outil.nom + ' est limité à ' + formatNombre(outil.prof) + ' mm.');
          stop = true;
          continue;
        }
        if (largeurOutil > g.w + 1e-6) {
          erreur(
            'Gorge ' +
              (g.i + 1) +
              " : l'outil (" +
              formatNombre(largeurOutil) +
              ' mm) est plus large que la gorge (' +
              formatNombre(g.w) +
              ')',
          );
          stop = true;
          continue;
        }
        {
          const m2 = g.w - (g.c[1] ? g.c[1].v : 0) - (g.c[2] ? g.c[2].v : 0);
          if (largeurOutil > m2 + 1e-6) {
            erreur(
              'Gorge ' +
                (g.i + 1) +
                ' : avec ses angles de fond, il faut un outil de ' +
                formatNombre(m2) +
                ' mm maxi',
            );
            stop = true;
            continue;
          }
        }
        // point pilote : bec cote mandrin (radiale) ou cote axe (face)
        const q = geometrieGorge(g),
          { face, cc, cv, at } = q,
          m = g.w - largeurOutil,
          D = g.d,
          nd = reperesGorge(g, q, largeurOutil),
          go = (gg, a, d, x = {}) => {
            const p = at(a, d);
            deplacer(gg, p.x, p.z, x);
          };
        const all = sommetsGorge.filter(v => v.g === g),
          se = sommetsGorge.slice(i0, i1 + 1).filter(v => v.g === g),
          tout = se.length === all.length;
        if (se.length < 2) continue;
        const prof = interieur ? profilInt : profilExt,
          clear = a => {
            if (face) return true;
            const z0 = at(a, 0).z - 0.2,
              z9 = at(a + largeurOutil, 0).z + 0.2,
              xs = at(0, 0).x;
            return (
              !densifier(prof).some(p => p.z >= z0 && p.z <= z9 && signe * (p.x - xs) > 0.02) &&
              z0 > (interieur ? zDebutInt : zFinExtTronc) - 1
            );
          };
        let a0 = m / 2;
        for (const d of [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 2, -2, largeurOutil, -largeurOutil])
          if (clear(m / 2 + d)) {
            a0 = m / 2 + d;
            break;
          }
        const hb = (() => {
            if (face) return 0;
            const K = interieur ? matiere.i : matiere.e,
              zs_ = [at(0, 0).z, at(g.w, 0).z],
              a = Math.min(...zs_) + 0.25,
              b = Math.max(...zs_) - 0.25,
              x0 = signe * at(0, 0).x;
            let m = K || interieur ? -1e9 : rayonBrut;
            if (K) for (let k = indiceDeZ(b); k <= indiceDeZ(a); k++) m = Math.max(m, K[k]);
            return m - x0 > 0.4 ? m - x0 : 0;
          })(),
          H = -0.5 - hb,
          ebg = operation.tr === 'eb',
          fin_ = operation.tr === 'fin',
          e = ebg ? 0 : 0.05,
          sf = ebg ? Math.max(0, cond.sf || 0) : 0,
          sb = ebg ? Math.max(0, cond.sb || 0) : 0,
          mid = Math.max(cv(1), Math.min(m - cv(2), m / 2)),
          fini = ebg ? cc.some(Boolean) : m > 1e-6 || cc.some(Boolean);
        let tp = cond.tmp > 0;
        if (ebg && m < 2 * sf - 1e-6) {
          erreur(
            'Gorge ' +
              (g.i + 1) +
              ' : pour laisser ' +
              formatNombre(sf) +
              ' mm sur les flancs, il faut un outil de ' +
              formatNombre(Math.round((g.w - 2 * sf) * 1e3) / 1e3) +
              ' mm maxi',
          );
          stop = true;
          continue;
        }
        {
          const m2 = g.w - cv(1) - cv(2) - 2 * sf;
          if (ebg && cc.some(Boolean) && largeurOutil > m2 + 1e-6) {
            erreur(
              'Gorge ' +
                (g.i + 1) +
                ' : avec ses angles de fond et la surépaisseur, il faut un outil de ' +
                formatNombre(Math.round(m2 * 1e3) / 1e3) +
                ' mm maxi',
            );
            stop = true;
            continue;
          }
        }
        if (ebg && sb >= D - 0.02) {
          erreur('Gorge ' + (g.i + 1) + ' : la surépaisseur au fond est plus grande que la gorge');
          stop = true;
          continue;
        }
        if (fin_ && !gorgesOuvertes.has(g.i)) {
          erreur(
            'Gorge ' +
              (g.i + 1) +
              " : finition sans ébauche avant, l'outil prendrait toute la matière d'un coup",
          );
          stop = true;
          continue;
        }
        const haut = a => {
            if (face) {
              deplacer(0, null, zFaceActuelle + GARDE_Z);
              deplacer(0, at(a, 0).x, null);
            } else {
              deplacer(0, bx, null);
              deplacer(0, null, at(a, 0).z);
            }
          },
          sort = () => {
            if (face) deplacer(0, null, zFaceActuelle + GARDE_Z);
            else deplacer(0, bx, null);
          };
        const tempo = () => {
          if (tp) {
            mouvements.push({ g: 'dw', n: cond.tmp, x: position.x, z: position.z });
            tp = false;
          }
        };
        const corner = (k, a, d, off) => {
          if (cc[k].t === 'C') {
            go(1, a, d);
            return;
          }
          const ce = {
              0: [-cv(0), cv(0)],
              1: [cv(1), D - cv(1)],
              2: [g.w - cv(2), D - cv(2)],
              3: [g.w + cv(3), cv(3)],
            }[k],
            P0 = position,
            c0 = at(ce[0] - off, ce[1]),
            p1 = at(a, d),
            cr = produitVectoriel(soustraire(P0, c0), soustraire(p1, c0));
          deplacer(cr > 0 ? 3 : 2, p1.x, p1.z, { R: cv(k), c: c0 });
        };
        // plongee : directe, brise-copeaux ou debourrage
        const cy = operation.cy || (D > largeurOutil + 1e-6 ? 'brise' : 'direct'),
          pas = Math.max(0.05, cond.pas || 1),
          rec = Math.max(0.05, cond.rec || 0.2);
        const plonge = (a, d) => {
          go(1, a, H);
          if (cy === 'direct' || d <= pas + 1e-6) go(1, a, d);
          else {
            let y = -hb;
            while (y < d - 1e-6) {
              y = Math.min(d, y + pas);
              if (d - y < 0.1) y = d;
              go(1, a, y);
              if (y < d - 1e-6) {
                if (cy === 'debour') {
                  go(0, a, H);
                  go(0, a, y - rec);
                } else go(0, a, y - rec);
              }
            }
          }
          if (!fini) tempo();
          go(fini ? 1 : 0, a, H);
        };
        const ouvre = () => {
          const pl = [],
            k = Math.ceil(m / (largeurOutil * 0.8) - 1e-9);
          const bd = Math.max(sf, Math.min(e, m / 2));
          for (let i = 0; i <= k; i++) pl.push(k ? (m * i) / k : 0);
          for (const a of pl) {
            const ax = Math.min(Math.max(a, bd), m - bd);
            let d = D - sb - (fini && !ebg ? e : 0);
            if (ax - sf < cv(1)) d = Math.min(d, D - sb - cv(1));
            if (m - sf - ax < cv(2)) d = Math.min(d, D - sb - cv(2));
            if (d > 0.01) plonge(ax, d);
          }
          gorgesOuvertes.add(g.i);
        };
        if (ebg) {
          haut(a0);
          go(0, a0, H);
          ouvre(); // ebauche : plongees, puis le contour decale des surepaisseurs s'il y a des chanfreins ou rayons
          if (fini) {
            const g0 = (a, d) => go(1, a, Math.max(H, d));
            g0(-cv(0) + sf, H);
            g0(-cv(0) + sf, -sb);
            const dec = (k, a, d, off, u) => {
              if (cc[k].t === 'C') {
                go(1, a + u, d - sb);
                return;
              }
              const ce = {
                  0: [-cv(0), cv(0)],
                  1: [cv(1), D - cv(1)],
                  2: [g.w - cv(2), D - cv(2)],
                  3: [g.w + cv(3), cv(3)],
                }[k],
                c0 = at(ce[0] - off + u, ce[1] - sb),
                p1 = at(a + u, d - sb),
                cr = produitVectoriel(soustraire(position, c0), soustraire(p1, c0));
              deplacer(cr > 0 ? 3 : 2, p1.x, p1.z, { R: cv(k), c: c0 });
            };
            if (cc[0]) dec(0, 0, cv(0), 0, sf);
            g0(sf, D - sb - cv(1));
            if (cc[1]) dec(1, cv(1), D, 0, sf);
            else g0(sf, D - sb);
            const md = Math.max(cv(1) + sf, Math.min(m - cv(2) - sf, m / 2));
            g0(md, D - sb);
            tempo();
            g0(md, H);
            g0(m + cv(3) - sf, H);
            g0(m + cv(3) - sf, -sb);
            if (cc[3]) dec(3, m, cv(3), largeurOutil, -sf);
            g0(m - sf, D - sb - cv(2));
            if (cc[2]) dec(2, m - cv(2), D, largeurOutil, -sf);
            else g0(m - sf, D - sb);
            g0(md, D - sb);
            g0(md, H);
          }
          go(1, a0, H);
          sort();
          continue;
        }
        if (tout && !(operation.pa || operation.pb)) {
          haut(a0);
          go(0, a0, H);
          if (!fin_) ouvre();
          else if (!fini) {
            go(1, a0, D);
            tempo();
          }
          if (fini) {
            go(1, -cv(0), H);
            go(1, -cv(0), 0);
            if (cc[0]) corner(0, 0, cv(0), 0);
            go(1, 0, D - cv(1));
            if (cc[1]) corner(1, cv(1), D, 0);
            else go(1, 0, D);
            go(1, mid, D);
            tempo();
            go(1, mid, H);
            go(1, m + cv(3), H);
            go(1, m + cv(3), 0);
            if (cc[3]) corner(3, m, cv(3), largeurOutil);
            go(1, m, D - cv(2));
            if (cc[2]) corner(2, m - cv(2), D, largeurOutil);
            else go(1, m, D);
            go(1, mid, D);
            go(1, mid, H);
          }
          go(1, a0, H);
          sort();
          continue;
        }
        // trace du depart vers l'arrivee
        const va = rvs ? se[se.length - 1] : se[0],
          vb = rvs ? se[0] : se[se.length - 1],
          n0 = va.n[0],
          n1 = vb.n[vb.n.length - 1],
          av = n0 < n1,
          A = av ? va.n[0] : va.n[va.n.length - 1],
          B = av ? vb.n[vb.n.length - 1] : vb.n[0],
          prof0 = Math.max(...nd.slice(Math.min(A, B), Math.max(A, B) + 1).map(k => k[1]));
        haut(a0);
        if (!gorgesOuvertes.has(g.i)) {
          if (prof0 > Math.max(cv(0), cv(3)) + 1e-6) {
            go(0, a0, H);
            ouvre();
          } else
            alerte(
              'Gorge ' +
                (g.i + 1) +
                " : elle n'est pas encore ouverte, l'outil fait le bord en pleine matière.",
            );
        }
        const cote = k => (k < 3 ? 1 : k > 4 ? -1 : 0),
          place = k =>
            cote(k) > 0 ? Math.max(0, m - cv(2) - nd[k][0]) : cote(k) < 0 ? Math.max(0, nd[k][0] - cv(1)) : 0,
          dedans = (k, c_) => nd[k][1] > (c_ || 0) + 1e-6;
        const defa = dedans(A) && cote(A) && place(A) > 0.02 ? 'b' : 'h',
          defb = dedans(B) && cote(B) && place(B) > 0.02 ? 'b' : 'h',
          da = va === sommetsGorge[ia] && ['h', 'b'].includes(operation.da) ? operation.da : defa,
          db = vb === sommetsGorge[ib] && ['h', 'b', 'c'].includes(operation.db) ? operation.db : defb;
        if (va === sommetsGorge[ia]) resultat.pts.da = da;
        if (vb === sommetsGorge[ib]) resultat.pts.db = db;
        if (
          (da === 'b' && operation.da && place(A) < 0.02 && cote(A)) ||
          (db !== 'h' && place(B) < 0.02 && cote(B))
        ) {
          erreur(
            'Gorge ' +
              (g.i + 1) +
              " : l'outil remplit toute la largeur, il n'a pas la place de s'écarter. Choisis « par le haut »",
          );
          stop = true;
          continue;
        }
        const ea = da === 'b' ? cote(A) * Math.min(Math.max(gv, 0), Math.max(0, place(A))) : 0,
          eb = db === 'h' ? 0 : cote(B) * Math.min(degagementArrivee, Math.max(0, place(B)));
        const aa = nd[A][0] + ea,
          ya = dedans(A) ? Math.max(H, nd[A][1] - Math.abs(ea)) : H;
        go(1, a0, H);
        go(1, aa, H);
        if (ya > H + 1e-6) go(1, aa, ya);
        go(1, nd[A][0], nd[A][1]);
        const st = av ? 1 : -1;
        for (let k = A; k !== B; k += st) {
          const a = nd[k],
            b = nd[k + st],
            j = Math.min(k, k + st),
            cq = { 0: 0, 2: 1, 4: 2, 6: 3 }[j];
          if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-9) continue;
          if (cq !== undefined && cc[cq]) corner(cq, b[0], b[1], cq > 1 ? largeurOutil : 0);
          else go(1, b[0], b[1]);
          if (Math.abs(b[1] - D) < 1e-9) tempo();
        }
        const ab = nd[B][0] + eb,
          yb =
            nd[B][1] -
            (db === 'c' ? 0 : db === 'b' ? Math.max(degagementArrivee, Math.abs(eb)) : degagementArrivee);
        go(1, ab, Math.max(H, yb));
        go(1, ab, H);
        go(1, clear(ab) ? ab : a0, H);
        sort();
      }
      if (stop) continue;
      if (!estGorgeDeFace(operation)) deplacer(0, null, zFaceActuelle + GARDE_Z);
      else deplacer(0, xSecurite, null);
    // ===== DÉGAGEMENTS À 45°
    } else if (operation.k === 'neck' || operation.k === 'ninn') {
      const w = outil.w;
      resultat.w = w;
      const bx = interieur ? Math.max(0, rayonRetraitInterieur(trous, profilInt) - 0.5) : xSecurite;
      deplacer(0, bx, zFaceActuelle + GARDE_Z);
      for (const n of contour.N.filter(n => (n.sd === 'int') === interieur)) {
        if (Math.abs(w - n.w) > 0.01)
          alerte(
            'Dégagement ' +
              (n.i + 1) +
              " : l'outil fait " +
              formatNombre(w) +
              ' mm, la cote demandée ' +
              formatNombre(n.w) +
              '.',
          );
        if (w > n.w + 0.01) {
          erreur('Dégagement ' + (n.i + 1) + ' : outil trop large');
          continue;
        }
        const a = ajouter(n.p, n.b, -Math.max(w, 2) - 1),
          b = ajouter(n.p, n.b, n.d);
        resultat.dir = n.b;
        deplacer(0, null, a.z);
        deplacer(0, a.x, null);
        deplacer(1, b.x, b.z, { nb: n.b });
        deplacer(1, a.x, a.z, { nb: n.b });
        deplacer(0, bx, null);
      }
      deplacer(0, null, zFaceActuelle + GARDE_Z);
    // ===== FILETAGE : passes radiales en G32/G33, profondeur répartie en racine carrée
    } else if (operation.k === 'text' || operation.k === 'tint') {
      const bx = interieur ? Math.max(0, rayonRetraitInterieur(trous, profilInt) - 0.5) : xSecurite;
      deplacer(0, bx, zFaceActuelle + GARDE_Z);
      resultat.rpm = 1;
      for (const filet of contour.T.filter(q => (q.sd === 'int') === interieur)) {
        const pit = filet.p / filet.nt,
          g = gorgeAuBoutDuFilet(contour, filet),
          fd = filetageParDefaut(contour, filet),
          mr = estNombre(cond.ral);
        const lib = mr ? cond.ral : fd.ral;
        const rangOp = piece.ops.indexOf(operation);
        if (g && !piece.ops.slice(0, rangOp).some(o => o.k === (interieur ? 'gint' : 'gext') && !o.off)) {
          erreurs.push({ m: nom + " : la gorge au bout du filetage n'est pas encore usinée. Ajoute « " + OPERATIONS[interieur ? 'gint' : 'gext'][0] + ' » avant, ou touche « Automatique ».' });
          continue;
        }
        if (!g && !(lib > 0))
          alerte(
            'Filetage ' +
              (filet.i + 1) +
              " : pas de gorge au bout, l'outil ressort au ras de la longueur filetée.",
          );
        const ap_ = estNombre(cond.app) ? cond.app : fd.app;
        if (ap_ < 2 * filet.p - 1e-9)
          alerte(
            'Filetage ' +
              (filet.i + 1) +
              ' : approche de ' +
              formatNombre(ap_) +
              ' mm, plus courte que 2 fois le pas (' +
              formatNombre(2 * filet.p) +
              '). Les premiers filets peuvent être faux.',
          );
        const za = filet.hi + ap_,
          prof = interieur ? profilInt : profilExt;
        let zb = filet.lo - lib;
        const root = interieur ? filet.x + filet.h : filet.x - filet.h,
          clr = interieur ? filet.x - 1 : filet.x + 1;
        if (interieur && clr < 0.5) {
          erreur(nom + ' : trou trop petit');
          continue;
        }
        if (densifier(prof).some(p => p.z <= za && p.z > filet.hi + 0.02 && signe * (p.x - root) > 0.01)) {
          erreurs.push({
            i: filet.i,
            m: "l'élément devant le filetage est plus gros que le fond de filet, l'outil taperait dedans",
          });
          continue;
        }
        // la plaquette dépasse de 1,25 mm après sa pointe : a-t-elle la place ?
        const tape = z =>
          (interieur
            ? z - 1.25 < zDebutInt - 1e-6 && rayonTrouA(zDebutInt - 1.2) < clr
            : z - 1.25 < zFinExtTronc - 1e-6 && rayonBrut > clr) ||
          densifier(prof).some(p => p.z >= z - 1.25 && p.z < z - 0.02 && signe * (p.x - clr) > 0.01);
        // petite gorge (M6 et moins) : sortir à la moitié ferait taper d'un cheveu, on sort un peu plus tôt
        if (!mr && g && tape(zb)) {
          const court = Math.floor((g.w - 1.26) * 100) / 100;
          if (court >= 0.6 * filet.p && !tape(filet.lo - court)) zb = filet.lo - court;
        }
        if (tape(zb)) {
          erreurs.push({
            i: filet.i,
            m:
              mr && lib > fd.ral
                ? 'la rallonge de ' + formatNombre(lib) + " mm est trop longue, l'outil taperait au bout"
                : "l'outil à fileter n'a pas la place au bout : ajoute une gorge ou raccourcis le filetage de 1,5 mm",
          });
          continue;
        }
        const fl = filet.h * 0.577; // demi-largeur du filet a la surface
        if (g && g.d < filet.h - 0.01) {
          const t_ =
            ' : la gorge au bout (' +
            formatNombre(Math.round(g.d * 1e3) / 1e3) +
            ' mm) est moins profonde que le filet (' +
            formatNombre(Math.round(filet.h * 1e3) / 1e3) +
            ' mm)';
          if (mr && lib > 0) {
            erreur('Filetage ' + (filet.i + 1) + t_ + ", l'outil taperait dans le fond");
            continue;
          }
          alerte('Filetage ' + (filet.i + 1) + t_ + '.');
        }
        if (mr && g && zb - fl < Math.min(g.o.z, g.o.z + g.t.z * g.w) - 0.01) {
          erreur(
            'Filetage ' +
              (filet.i + 1) +
              ' : la rallonge de ' +
              formatNombre(lib) +
              " mm dépasse la gorge, l'outil taperait dans le bord",
          );
          continue;
        }
        if (
          mr &&
          lib > 0 &&
          densifier(prof).some(p => p.z >= zb - fl && p.z < filet.lo - 0.02 && signe * (p.x - filet.x) > 0.02)
        ) {
          erreur(
            'Filetage ' +
              (filet.i + 1) +
              ' : la rallonge de ' +
              formatNombre(lib) +
              " mm fait taper l'outil dans l'épaulement",
          );
          continue;
        }
        // nombre de passes : choisi, ou calculé d'après la première passe (de 4 à 20)
        const n = cond.np > 0 ? Math.max(1, Math.min(60, Math.round(cond.np))) : Math.min(20, Math.max(4, Math.ceil((filet.h / cond.ap) ** 2 * 0.8)));
        resultat.passes = { n, premiere: filet.h * Math.sqrt(1 / n), derniere: filet.h * (1 - Math.sqrt((n - 1) / n)) };
        deplacer(0, bx, null);
        deplacer(0, null, za);
        deplacer(0, clr, null);
        for (let st = 0; st < filet.nt; st++)
          for (let k = 1; k <= n; k++) {
            const x = filet.x + (interieur ? 1 : -1) * filet.h * Math.sqrt(k / n),
              z = za + st * pit;
            deplacer(0, null, z);
            deplacer(0, x, null);
            deplacer(33, x, zb, { f: filet.p });
            deplacer(0, clr, null);
            deplacer(0, null, z);
          }
        deplacer(0, bx, null);
      }
      deplacer(0, null, zFaceActuelle + GARDE_Z);
    // ===== REPRISE ARRIÈRE : brut laissé derrière un épaulement, avec un outil à gorge ou à tronçonner
    } else if (operation.k === 'dext') {
      resultat.w = outil.w;
      if (!(outil.w > 0)) {
        erreur(nom + " : largeur d'outil manquante");
        continue;
      }
      if (!profilExt.length) {
        erreur(nom + ' : il faut un profil extérieur');
        continue;
      }
      const surface = matiereRestante(false, rayonBrut),
        // hauteur de matière à ce Z, sans oublier la barre au-delà de la partie tournée
        reste = z => (z < zFinExtTronc - 1e-6 ? rayonBrut : surface[indiceDeZ(z)]),
        zones = trajetReprise(profilExt, outil, reste, zFinExtTronc);
      resultat.zones = zones;
      if (!zones.length) {
        alerte(nom + ' : rien à reprendre, il ne reste pas de brut derrière un épaulement.');
        continue;
      }
      const pas = Math.max(0.05, cond.pas || 1),
        rec = Math.max(0.05, cond.rec || 0.2);
      deplacer(0, xSecurite, zFaceActuelle + GARDE_Z);
      for (const zone of zones) {
        if (zone.bloque) {
          alerte(nom + " : l'outil de " + formatNombre(outil.w) + " mm n'a pas la place vers Z" + formatNombre(Math.round(zone.droite * 10) / 10) + '.', { pt: { x: zone.haut, z: zone.droite } });
          continue;
        }
        const enHaut = Math.min(xSecurite, zone.haut + 0.5),
          aller = z => {
            if (position.x < enHaut) deplacer(0, enHaut, null);
            deplacer(0, null, z);
            deplacer(0, enHaut, null);
          };
        // d'une zone à l'autre, on passe au-dessus de toute la pièce
        if (zone !== zones[0]) deplacer(0, xSecurite, null);
        for (const p of zone.plongees) {
          aller(p.z);
          // descente rapide jusqu'à 0,5 mm de la matière, puis plongée
          let y = Math.min(enHaut, p.haut);
          deplacer(0, y, null);
          const cy = operation.cy || (y - p.x > pas ? 'brise' : 'direct');
          if (cy === 'direct') deplacer(1, p.x, null);
          else
            while (y > p.x + 1e-6) {
              y = Math.max(p.x, y - pas);
              if (y - p.x < 0.1) y = p.x;
              deplacer(1, y, null);
              if (y > p.x + 1e-6) {
                if (cy === 'debour') deplacer(0, enHaut, null);
                deplacer(0, y + rec, null);
              }
            }
          deplacer(0, enHaut, null);
        }
        aller(zone.finition[0].z);
        deplacer(0, Math.min(enHaut, zone.finition[0].x + 0.2), null);
        zone.finition.forEach(p => deplacer(1, p.x, p.z));
        const fin = position;
        deplacer(1, fin.x + 0.3, fin.z + zone.degage, { f: 0.3 });
        deplacer(0, enHaut, null);
        for (let i = 0; i < nbIndices; i++) {
          const z = zDeIndice(i);
          if (z <= zone.droite + 0.05 && z >= fin.z) surface[i] = Math.min(surface[i], Math.max(hauteurProfil(profilExt, z), z < fin.z + outil.w ? fin.x + hauteurArete(outil)(z - fin.z) : -1e9));
        }
      }
      deplacer(0, xSecurite, null);
      deplacer(0, null, zFaceActuelle + GARDE_Z);
    // ===== TRONÇONNAGE
    } else if (operation.k === 'tronc') {
      const w = outil.w;
      resultat.w = w;
      if (!segsExt.length) {
        erreur('Tronçonnage : il faut un profil extérieur');
        continue;
      }
      const h = Math.max(rayonTrouA(zFinExt - w - 0.1), alesagePlusLoin ? premierInt.p0.x : 0);
      if (outil.pointe === 'b' && penteTronc(outil) && !(h > 0))
        alerte("Tronçonnage : la pointe de l'outil est côté barre, il restera un téton sur la pièce.");
      deplacer(0, xSecurite, zFaceActuelle + GARDE_Z);
      deplacer(0, null, zFinExt - w);
      {
        // coupe inclinée : on descend de la pente en plus, pour que les deux coins traversent la paroi
        const xe = h > 0 ? Math.max(-0.2, h - 0.5 - penteTronc(outil)) : -0.2,
          xs = Math.min(rayonBrut, segsExt[segsExt.length - 1].p1.x + 1),
          pas = Math.max(0.05, cond.pas || 2),
          rec = Math.max(0.05, cond.rec || 0.2),
          cy = operation.cy || (xs - xe > w ? 'brise' : 'direct');
        resultat.descente = xs - Math.max(0, xe);
        if (outil.prof > 0 && resultat.descente > outil.prof + 1e-6)
          erreur(nom + ' : il faut descendre de ' + formatNombre(Math.round(resultat.descente * 10) / 10) + ' mm, ' + outil.nom + ' est limité à ' + formatNombre(outil.prof) + ' mm.');
        // La pièce doit tomber doucement : un peu avant qu'elle se détache, la broche passe à « nf » tr/min et
        // l'avance baisse. Avant, la vitesse de coupe demandée ne change pas.
        const nf = estNombre(cond.nf) ? cond.nf : piece.sansChute ? 0 : CHUTE.broche,
          separation = Math.max(0, h - (outil.pointe === 'b' ? penteTronc(outil) : 0)),
          xLent = separation + Math.min(CHUTE.epaisseur, Math.max(0.3, (xs - separation) / 2)),
          // déjà plus lent que ça (gros Ø) : rien à changer
          ralentir = nf > 0 && (cond.vc * 1000) / Math.PI / Math.max(1, 2 * separation) > nf,
          lent = ralentir ? { f: cond.ff > 0 ? cond.ff : Math.max(0.03, Math.round(cond.f * 60) / 100), tr: Math.round(nf) } : {};
        if (ralentir) resultat.chute = { x: xLent, tr: lent.tr };
        // plonge de y à fin, d'un coup ou par petites passes
        const plonger = (y, fin, derniere) => {
          const doux = z => (derniere && ralentir && z < xLent - 1e-6 ? lent : {});
          if (cy === 'direct') {
            if (derniere && ralentir && xLent > fin && xLent < y - 1e-6) deplacer(1, xLent, null);
            return deplacer(1, fin, null, doux(fin));
          }
          while (y > fin + 1e-6) {
            const avant = y;
            y = Math.max(fin, y - pas);
            if (y - fin < 0.2) y = fin;
            if (derniere && ralentir && avant > xLent + 1e-6 && y < xLent - 1e-6) y = xLent;
            deplacer(1, y, null, doux(y));
            if (y > fin + 1e-6) {
              if (cy === 'debour') deplacer(0, xSecurite, null);
              deplacer(0, y + rec, null, doux(y).tr ? { tr: lent.tr } : {});
            }
          }
        };
        if (bout.arriere.length) {
          // chanfrein (ou rayon) arrière avec le coin droit de l'outil : on ouvre d'abord la saignée
          // juste sous le chanfrein, on ressort, on se décale vers la pièce, puis on descend en suivant la forme
          const premier = bout.arriere[0],
            bas = bout.arriere[bout.arriere.length - 1].p1,
            sens = directionAuBout(premier, 0),
            entree = ajouter(premier.p0, sens, -0.7),
            // le chanfrein est fait par le coin côté pièce : s'il est le plus court, l'outil descend d'autant
            dx = outil.pointe === 'b' ? -penteTronc(outil) : 0,
            fond = Math.max(xe, bas.x + dx - 0.5);
          plonger(xs, fond);
          const xLibre = Math.min(rayonBrut, Math.max(xs, entree.x + dx));
          deplacer(1, xLibre, null, { f: 0.3 });
          deplacer(1, null, entree.z - w, { f: 0.3 });
          deplacer(1, entree.x + dx, null);
          for (const seg of bout.arriere) for (const p of pointsDuSegment(seg)) deplacer(1, p.x + dx, p.z - w);
          deplacer(1, fond, null);
          plonger(fond, xe, true);
        } else plonger(xs, xe, true);
        deplacer(1, xSecurite, null, ralentir ? { f: 0.8, tr: lent.tr } : { f: 0.4 });
      }
      // la broche reste lente jusqu'à la fin : la pièce est peut-être encore contre l'outil
      deplacer(0, null, zFaceActuelle + GARDE_Z, resultat.chute ? { tr: resultat.chute.tr } : {});
      resultat.part = zFinExt;
    }
    if (aGauche && interieur && mouvements.length) {
      const d = gardePlaquette(outil, anglePlongee(outil)).D,
        a = mouvements[0],
        b = mouvements[mouvements.length - 1];
      mouvements.unshift({ ...a, z: a.z + d });
      mouvements.push({ ...b, g: 0, f: undefined, z: b.z + d });
    }
    resultat.xs = Math.max(1, ...mouvements.filter(m => m.g > 0).map(m => m.x));
    resultats.push(resultat);
  }
  marquerErreurs();
  function estGorgeDeFace(o) {
    return o.k === 'gface';
  }
  // Rayon de retrait pour les gorges, dégagements et filetages intérieurs : le plus petit rayon
  // du profil intérieur (la liste des trous n'est utilisée que s'il n'y a pas de profil intérieur).
  function rayonRetraitInterieur(h, p) {
    if (p.length) return Math.min(...p.map(q => q.x));
    return Math.max(0, ...h.map(q => q.r));
  }
  // Alerte quand le profil plonge plus que la plaquette ne le permet, avec les plaquettes qui passeraient.
  function alerteLimite(name, H, t, loc, f) {
    let m = 0;
    const D = loc;
    for (let k = 1; k < D.length; k++) {
      const dz = D[k - 1].z - D[k].z,
        dx = D[k - 1].x - D[k].x;
      if (dx > 1e-4) {
        const a = (Math.atan2(dx, dz) * 180) / Math.PI;
        if (a > m) {
          m = a;
        }
      }
    }
    if (m > 0.5 && m > anglePlongee(t) - (t.marge ?? 2)) {
      const ok = Object.keys(PLAQUETTES).filter(
        q => q[3] === 'G' && 180 - PLAQUETTES[q][0] - PLAQUETTES[q][1] - 2 >= m,
      );
      alerte(
        name +
          ' : le profil plonge à ' +
          formatNombre(Math.round(m * 10) / 10) +
          '° vers Z-' +
          formatNombre(-H.gz) +
          ', la plaquette ' +
          t.plq +
          ' est limitée à ' +
          formatNombre(Math.max(0, anglePlongee(t) - (t.marge ?? 2))) +
          '°. ' +
          (ok.length
            ? 'Passerait : ' + ok.join(', ') + '.'
            : m > 88
              ? 'Fais cette zone avec une gorge.'
              : 'Aucune plaquette de la liste ne passe.'),
        { lim: 1, z: H.gz },
      );
    } else if (f)
      alerte(
        name +
          ' : la plaquette ' +
          t.plq +
          ' ne peut pas suivre tout le profil vers Z-' +
          formatNombre(-H.gz) +
          '.',
        { lim: 1, z: H.gz },
      );
  }
  return {
    C: contour,
    reporte: opTronc ? [] : bout.arriere.map(s => s.i), // bout de pièce que personne n'usine
    auTronc: opTronc && bout.chute ? [...bout.arriere, bout.chute].map(s => s.i) : [], // fait par la tronçonneuse
    E: erreurs,
    W: alertes,
    inf: infos,
    ops: resultats,
    resi: residuels,
    part: Object.keys(couverture).filter(k => couverture[k].s.size < couverture[k].n),
    L: -zFinExt,
    zs: zDebutIntPiece,
    ze: zFinExt,
    holes: trous,
    tronc: !!opTronc,
  };
}
