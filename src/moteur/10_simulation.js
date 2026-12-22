// Tour Express - Simulation et contrôle
//
// Relit le texte du programme, enlève la matière sur une grille avec la vraie forme de
// l'outil, et cherche collisions, entailles, matière oubliée et temps d'usinage.

// relecture du texte -> deplacements
// Relit le texte du programme et le retransforme en déplacements. La simulation
// contrôle donc le vrai programme, pas les calculs qui l'ont produit.
function relireProgramme(lignes, liens, piece, parcours) {
  const mouvements = [];
  let x = null,
    z = null,
    codeG = 0,
    correction = 0,
    opCourante = -1;
  const origine = {
    x: degagementPiece(piece).x / 2,
    z: degagementPiece(piece).z,
  };
  x = origine.x;
  z = origine.z;
  let avance = 0.1;
  lignes.forEach((ligne, i) => {
    const rangOp = liens[i][0];
    if (rangOp >= 0 && rangOp !== opCourante) {
      opCourante = rangOp;
      if (
        ligne[0] === '(' &&
        (!parcours.ops[rangOp - 1] || parcours.ops[rangOp - 1].t.id !== parcours.ops[rangOp].t.id)
      ) {
        x = origine.x;
        z = origine.z;
        correction = 0;
      }
    }
    if (
      rangOp < 0 ||
      ligne[0] === '(' ||
      ligne[0] === '%' ||
      (/^(T|N|M|O|G50|G54|G9|G80|G0G53|G53|G21)/.test(ligne) && !/^G95S/.test(ligne)) ||
      /^G9/.test(ligne)
    )
      return;
    if (/^G0?4[ XPU]/.test(ligne)) {
      mouvements.push({
        k: 'dw',
        x0: x,
        x1: x,
        z0: z,
        z1: z,
        n: rangOp,
        i,
        f: 1,
        dur: +/[XPU]([\d.]+)/.exec(ligne)[1],
      });
      return;
    }
    if (/^G84/.test(ligne)) {
      mouvements.push({
        k: 'tap',
        x0: 0,
        x1: 0,
        z0: z,
        z1: +/Z(-?[\d.]+)/.exec(ligne)[1],
        n: rangOp,
        i,
        f: +/F([\d.]+)/.exec(ligne)[1],
      });
      return;
    }
    const mots = {};
    let correctionLue = null;
    ligne.replace(/M08|M09/, '').replace(/([A-Z])(-?\d*\.?\d+|-?\d+\.)/g, (_, a, b) => {
      const v = +b;
      if (a === 'G') {
        if (v >= 40 && v <= 42) correctionLue = v;
        else mots.G = v;
      } else mots[a] = v;
    });
    if (mots.G !== undefined) codeG = mots.G;
    if (correctionLue !== null) correction = correctionLue === 40 ? 0 : correctionLue;
    if (mots.F && codeG !== 32 && codeG !== 33) avance = mots.F;
    const xLu = mots.X !== undefined ? mots.X / 2 : x,
      zLu = mots.Z !== undefined ? mots.Z : z;
    if (Math.abs(xLu - x) < 1e-7 && Math.abs(zLu - z) < 1e-7) return;
    const mouvement = {
      k: codeG === 0 ? 'rap' : codeG === 32 || codeG === 33 ? 'thr' : 'cut',
      x0: x,
      z0: z,
      x1: xLu,
      z1: zLu,
      n: rangOp,
      i,
      comp: correction || (correctionLue === 40 ? 40 : 0),
      f: codeG >= 32 ? mots.K || mots.F : avance,
    };
    if (codeG === 2 || codeG === 3) {
      const p0 = { x, z },
        p1 = { x: xLu, z: zLu };
      let C;
      if (mots.R) {
        const d = soustraire(p1, p0),
          q = longueur(d),
          h = Math.sqrt(Math.max(0, mots.R * mots.R - (q * q) / 4)),
          u = perpendiculaire(unitaire(d));
        C = ajouter(ajouter(p0, d, 0.5), u, codeG === 3 ? h : -h);
      } else C = { x: x + (mots.I || 0), z: z + (mots.K || 0) };
      const s = { t: 'a', p0, p1, c: C, ccw: codeG === 3 };
      let a = p0;
      pointsDuSegment(s, 0.003).forEach(p => {
        mouvements.push({ ...mouvement, x0: a.x, z0: a.z, x1: p.x, z1: p.z });
        a = p;
      });
    } else mouvements.push(mouvement);
    x = xLu;
    z = zLu;
  });
  return mouvements;
}

// trajectoire du centre de bec pour un profil programme avec G41/G42
// Trajet du centre du bec quand la machine fait la correction G41/G42 (simulation).
function trajetCentreBec(points, rayon, cote) {
  const densifies = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      n = Math.max(2, Math.ceil(longueur(soustraire(b, a)) / 0.2));
    for (let k = 1; k <= n; k++)
      densifies.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  const sortie = [];
  for (let i = 1; i < densifies.length; i++) {
    const d = unitaire(soustraire(densifies[i], densifies[i - 1])),
      n = perpendiculaire(d);
    sortie.push(ajouter(densifies[i - 1], n, cote * rayon), ajouter(densifies[i], n, cote * rayon));
    if (i + 1 < densifies.length) {
      const d2 = unitaire(soustraire(densifies[i + 1], densifies[i])),
        t = produitVectoriel(d, d2);
      if (t * cote > 1e-6) {
        const n2 = perpendiculaire(d2);
        sortie.push(ajouter(densifies[i], ajouter(n, n2), (cote * rayon) / (1 + produitScalaire(n, n2))));
      }
      if (t * cote < -1e-6) {
        const a0 = Math.atan2(cote * n.x, cote * n.z),
          w = Math.asin(Math.max(-1, Math.min(1, t)));
        const W = produitScalaire(d, d2) < 0 ? Math.sign(t) * Math.PI - w : w,
          m = Math.ceil(Math.abs(W) / 0.15);
        for (let k = 1; k < m; k++)
          sortie.push({
            x: densifies[i].x + rayon * Math.sin(a0 + (W * k) / m),
            z: densifies[i].z + rayon * Math.cos(a0 + (W * k) / m),
          });
      }
    }
  }
  const gardes = sortie.filter(q => {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        d = soustraire(points[i], a),
        t = Math.max(0, Math.min(1, produitScalaire(soustraire(q, a), d) / (produitScalaire(d, d) || 1)));
      if (longueur(soustraire(q, ajouter(a, d, t))) < rayon - 2e-3) return false;
    }
    return true;
  });
  return gardes;
}

// Polygone convexe qui entoure tous les points (forme balayée par l'outil).
function enveloppeConvexe(points) {
  points = points.slice().sort((a, b) => a.z - b.z || a.x - b.x);
  const enveloppe = [];
  for (const s of [points, points.slice().reverse()]) {
    const n = enveloppe.length;
    for (const q of s) {
      while (
        enveloppe.length >= n + 2 &&
        produitVectoriel(
          soustraire(enveloppe[enveloppe.length - 1], enveloppe[enveloppe.length - 2]),
          soustraire(q, enveloppe[enveloppe.length - 1]),
        ) <= 0
      )
        enveloppe.pop();
      enveloppe.push(q);
    }
    enveloppe.pop();
  }
  return enveloppe;
}

// Grille de la simulation : environ 700 000 cases sur le demi-brut, 1 = matière.
function nouvelleGrille(piece, nbCellules = 700000) {
  const rayon = piece.brut.d / 2,
    zHaut = piece.brut.sur || 0,
    longueurGrille = piece.brut.sortie + 6 + zHaut,
    cellule = Math.max(0.03, Math.sqrt((rayon * longueurGrille) / nbCellules)),
    nx = Math.ceil(rayon / cellule),
    nz = Math.ceil(longueurGrille / cellule),
    cases = new Uint8Array(nx * nz),
    grille = { c: cellule, nx, nz, top: zHaut, a: cases, R: rayon };
  const rayonPercage = (piece.brut.d0 || 0) / 2;
  for (let i = 0; i < nx; i++) {
    const x = (i + 0.5) * cellule;
    if (x > rayonPercage && x < rayon) cases.fill(1, i * nz, (i + 1) * nz);
  }
  return grille;
}

// Pour chaque ligne de la grille, la partie couverte par le polygone.
function parcourirLignes(grille, polygone, action) {
  let lo = 1e9,
    hi = -1e9;
  for (const p of polygone) {
    if (p.x < lo) lo = p.x;
    if (p.x > hi) hi = p.x;
  }
  const n = polygone.length;
  for (
    let i = Math.max(0, Math.ceil(lo / grille.c - 0.5)),
      e = Math.min(grille.nx - 1, Math.floor(hi / grille.c - 0.5));
    i <= e;
    i++
  ) {
    const x = (i + 0.5) * grille.c;
    let a = 1e9,
      b = -1e9;
    for (let k = 0; k < n; k++) {
      const p = polygone[k],
        q = polygone[(k + 1) % n];
      if (p.x <= x !== q.x <= x) {
        const z = p.z + ((x - p.x) / (q.x - p.x)) * (q.z - p.z);
        if (z < a) a = z;
        if (z > b) b = z;
      }
    }
    if (b < a) continue;
    const j0 = Math.max(0, Math.ceil((grille.top - b) / grille.c - 0.5)),
      j1 = Math.min(grille.nz - 1, Math.floor((grille.top - a) / grille.c - 0.5));
    if (j1 >= j0) action(i, j0, j1);
  }
}

// Forme de l'outil autour de son point piloté : vraie plaquette, outil à gorge, foret...
function formeOutil(op) {
  // forme autour du point pilote (pointe programmee)
  const outil = op.t,
    interieur = OPERATIONS[op.kind][2] === 'int',
    signe = interieur ? -1 : 1;
  if (outil.k === 'tour') {
    const r = Math.max(0.02, outil.r || 0),
      kr = outil.kr || PLAQUETTES[outil.plq][1],
      ep = PLAQUETTES[outil.plq][0],
      a1 = ((180 - kr) * Math.PI) / 180,
      a2 = a1 - (ep * Math.PI) / 180,
      L = longueurArete(outil),
      d = a => ({ x: Math.sin(a), z: Math.cos(a) }),
      p = [];
    for (let k = 0; k < 24; k++)
      p.push({ x: r * Math.sin((k * Math.PI) / 12), z: r * Math.cos((k * Math.PI) / 12) });
    const u = d(a1),
      v = d(a2);
    p.push(
      ajouter({ x: r * Math.cos(a1) * 1, z: -r * Math.sin(a1) * 1 }, u, L),
      ajouter({ x: -r * Math.cos(a2), z: r * Math.sin(a2) }, v, L),
    );
    const W = outil.plq[0] === 'T' || outil.plq[0] === 'W';
    if (!W) p.push(ajouter(ajouter({ x: 0, z: 0 }, u, L), v, L));
    const m = estOutilAGauche(outil) ? -1 : 1;
    return {
      pts: enveloppeConvexe(enveloppeConvexe(p).map(q => ({ x: signe * q.x, z: m * q.z }))),
      cx: signe * r,
      cz: m * r,
      r,
      s: signe,
    };
  }
  if (outil.k === 'gorge') {
    const w = outil.w,
      h = interieur ? 4 : 12;
    if (op.kind === 'gface')
      return {
        pts: [
          { x: 0, z: 0 },
          { x: w, z: 0 },
          { x: w, z: h },
          { x: 0, z: h },
        ],
        cx: 0,
        cz: 0,
      };
    const pente = signe * penteTronc(outil),
      longPiece = outil.pointe !== 'b';
    return {
      pts: [
        { x: longPiece ? pente : 0, z: 0 },
        { x: longPiece ? 0 : pente, z: w },
        { x: signe * h, z: w },
        { x: signe * h, z: 0 },
      ],
      cx: 0,
      cz: 0,
    };
  }
  if (outil.k === 'degag') {
    const b = op.dir || { x: -0.7071 * signe, z: -0.7071 },
      n = perpendiculaire(b),
      w = outil.w / 2,
      h = 8;
    return {
      pts: [
        ajouter({ x: 0, z: 0 }, n, w),
        ajouter({ x: 0, z: 0 }, n, -w),
        ajouter(ajouter({ x: 0, z: 0 }, n, -w), b, -h),
        ajouter(ajouter({ x: 0, z: 0 }, n, w), b, -h),
      ],
      cx: 0,
      cz: 0,
    };
  }
  if (outil.k === 'foret') {
    const R = outil.dia / 2,
      tp = op.hole ? op.hole.tip : 0;
    return {
      pts: [
        { x: 0, z: 0 },
        { x: R, z: tp },
        { x: R, z: tp + 200 },
        { x: 0, z: tp + 200 },
      ],
      cx: 0,
      cz: 0,
      drill: 1,
    };
  }
  return {
    pts: [
      { x: 0, z: 0 },
      { x: signe * 2, z: -1.15 },
      { x: signe * 2, z: 1.15 },
    ],
    cx: 0,
    cz: 0,
    thr: 1,
  };
}

// Ajoute à chaque déplacement la position de référence de la forme (centre du bec).
function mouvementsCentreBec(mouvements, parcours) {
  // ajoute la position de reference de la forme (centre de bec)
  const sortie = [];
  for (let i = 0; i < mouvements.length; i++) {
    const m = mouvements[i],
      o = parcours.ops[m.n],
      sh = o.sh || (o.sh = formeOutil(o));
    const k = (x, z) => ({ x: x + sh.cx, z: z + sh.cz });
    if (m.comp === 41 || m.comp === 42) {
      let j = i;
      while (
        j < mouvements.length &&
        mouvements[j].n === m.n &&
        (mouvements[j].comp === 41 || mouvements[j].comp === 42)
      )
        j++;
      const pts = [{ x: m.x1, z: m.z1 }, ...mouvements.slice(i + 1, j).map(q => ({ x: q.x1, z: q.z1 }))],
        path = trajetCentreBec(pts, sh.r, m.comp === 42 ? -1 : 1);
      let last = { x: m.x0 + sh.cx, z: m.z0 + sh.cz };
      const st = path[0] || k(m.x1, m.z1);
      sortie.push({ ...m, a: last, b: st });
      last = st;
      // repartit sur les lignes : au plus pres du profil
      let q = i + 1;
      path.slice(1).forEach(p => {
        while (q < j - 1) {
          const d = soustraire(
            { x: mouvements[q].x1, z: mouvements[q].z1 },
            { x: mouvements[q].x0, z: mouvements[q].z0 },
          );
          if (
            produitScalaire(soustraire(p, { x: mouvements[q].x0, z: mouvements[q].z0 }), d) >
            produitScalaire(d, d) + 1e-6
          )
            q++;
          else break;
        }
        sortie.push({ ...mouvements[Math.min(q, j - 1)], a: last, b: p });
        last = p;
      });
      const nx = mouvements[j];
      if (nx && nx.n === m.n) {
        sortie.push({ ...nx, a: last, b: k(nx.x1, nx.z1) });
        i = j;
      } else i = j - 1;
      continue;
    }
    sortie.push({ ...m, a: k(m.x0, m.z0), b: k(m.x1, m.z1) });
  }
  return sortie;
}

// Enlève la matière balayée par un déplacement. En rapide, compte les cases touchées
// (collision) au lieu de les enlever.
function enleverMatiere(grille, mouvement, parcours) {
  const forme = parcours.ops[mouvement.n].sh;
  if (mouvement.k === 'thr' || mouvement.k === 'dw') return 0;
  let touches = 0;
  if (forme.thr && (mouvement.k !== 'rap' || Math.abs(mouvement.z1 - mouvement.z0) < 1e-6)) return 0;
  const zone = enveloppeConvexe([
      ...forme.pts.map(p => ajouter(p, mouvement.a)),
      ...forme.pts.map(p => ajouter(p, mouvement.b)),
    ]),
    rapide = mouvement.k === 'rap',
    nz = grille.nz,
    cases = grille.a;
  parcourirLignes(grille, zone, (i, j0, j1) => {
    const o = i * nz;
    if (rapide) {
      for (let j = j0 + 1; j < j1; j++) if (cases[o + j]) touches++;
    } else cases.fill(0, o + j0, o + j1 + 1);
  });
  return touches;
}

// Remplit la grille avec un polygone.
function rasteriser(grille, polygone, v) {
  const n = polygone.length,
    nz = grille.nz,
    cases = new Uint8Array(grille.nx * nz);
  for (let i = 0; i < grille.nx; i++) {
    const x = (i + 0.5) * grille.c,
      q = [];
    for (let k = 0; k < n; k++) {
      const p = polygone[k],
        r = polygone[(k + 1) % n];
      if (p.x <= x !== r.x <= x) q.push(p.z + ((x - p.x) / (r.x - p.x)) * (r.z - p.z));
    }
    q.sort((a, b) => b - a);
    for (let k = 0; k + 1 < q.length; k += 2) {
      const j0 = Math.max(0, Math.ceil((grille.top - q[k]) / grille.c - 0.5)),
        j1 = Math.min(nz - 1, Math.floor((grille.top - q[k + 1]) / grille.c - 0.5));
      if (j1 >= j0) cases.fill(1, i * nz + j0, i * nz + j1 + 1);
    }
  }
  return cases;
}

// Grille de la pièce finie voulue.
function grilleCible(grille, piece, parcours) {
  const profil = parcours.C.full,
    debut = profil[0],
    fin = profil[profil.length - 1],
    rayon = piece.brut.d / 2,
    rayonPercage = (piece.brut.d0 || 0) / 2,
    zLoin = -1e3,
    aInterieur = parcours.zs < -1e-6;
  const xAxe = Math.min(rayonPercage, aInterieur ? debut.x : 1e9);
  return rasteriser(grille, [
    ...profil,
    { x: rayon + 1, z: fin.z },
    { x: rayon + 1, z: zLoin },
    { x: xAxe, z: zLoin },
    { x: xAxe, z: debut.z },
  ]);
}

// Épaisseur la plus grande d'une zone d'écart (entaille ou reste), et où elle se trouve.
function epaisseurMaxi(grille, ecarts, jMaxi) {
  // epaisseur maxi d'un ecart, en cellules
  const nz = grille.nz,
    nx = grille.nx;
  let maxi = 0,
    wi = 0,
    wj = 0;
  const distances = new Uint16Array(nx * nz);
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < jMaxi; j++) {
      const o = i * nz + j;
      if (ecarts[o]) {
        const v =
          1 +
          Math.min(
            i ? distances[o - nz] : maxi ? 99 : 99,
            j ? distances[o - 1] : 0,
            i && j ? distances[o - nz - 1] : j ? 99 : 0,
          );
        distances[o] = Math.min(v, 999);
        if (distances[o] > maxi) {
          maxi = distances[o];
          wi = i;
          wj = j;
        }
      }
    }
  return {
    t: maxi * grille.c,
    x: (wi + 0.5 - maxi / 2) * grille.c,
    z: grille.top - (wj + 0.5 - maxi / 2) * grille.c,
  };
}

// Simule tout le programme et contrôle : collisions en rapide, outil dans le mandrin,
// entailles dans la pièce, matière oubliée, temps par opération.
function controlerProgramme(piece, parcours, programme) {
  const mouvements = mouvementsCentreBec(
      relireProgramme(programme.L, programme.M, piece, parcours),
      parcours,
    ),
    grille = nouvelleGrille(piece),
    cible = grilleCible(grille, piece, parcours),
    erreurs = [],
    alertes = [],
    infos = {},
    pointBec = (m, q) => {
      const h = parcours.ops[m.n].sh;
      return { x: q.x - h.cx, z: q.z - h.cz };
    };
  let mouvementZMini = null;
  const temps = parcours.ops.map(() => [0, 0]);
  let zMini = 0;
  const percee = new Uint8Array(grille.a.length);
  for (const m of mouvements) {
    const o = parcours.ops[m.n],
      L = longueur(soustraire(m.b, m.a));
    let before = null;
    if (o.kind === 'perc' && m.k !== 'rap') before = grille.a.slice();
    const h = enleverMatiere(grille, m, parcours);
    if (before) for (let i = 0; i < before.length; i++) if (before[i] && !grille.a[i]) percee[i] = 1;
    if (h > 6 && !o.col) {
      o.col = 1;
      erreurs.push('Collision en avance rapide : ' + o.lib + ', ligne « ' + programme.L[m.i] + ' »');
      infos[erreurs[erreurs.length - 1]] = { op: o.o.id, li: [pointBec(m, m.a), pointBec(m, m.b)] };
    }
    if (m.k === 'dw') {
      temps[m.n][0] += m.dur;
      continue;
    }
    if (m.k === 'rap') temps[m.n][1] += (L / 15000) * 60;
    else {
      const x = Math.max(0.5, Math.abs((m.x0 + m.x1) / 2)),
        impose = (o.M[(programme.M[m.i] || [])[1]] || {}).tr,
        n = impose ? impose : o.rpm ? o.n0 : Math.min(o.nmax, (o.c.vc * 1000) / Math.PI / 2 / x);
      temps[m.n][0] += (((m.k === 'tap' ? 2 : 1) * L) / Math.max(1e-6, (m.f || 0.1) * n)) * 60;
    }
    const mz0 = zMini;
    if (o.kind !== 'perc' && OPERATIONS[o.kind][2] !== 'int') zMini = Math.min(zMini, m.z0, m.z1);
    if (estOutilAGauche(o.t) && OPERATIONS[o.kind][2] !== 'int')
      for (const c of [m.a, m.b])
        o.sh.pts.forEach((p, k, A) => {
          const q = A[(k + 1) % A.length];
          for (let u = 0; u < 1; u += 0.1) {
            const x = c.x + p.x + (q.x - p.x) * u,
              z = c.z + p.z + (q.z - p.z) * u;
            if (x < piece.brut.d / 2 + 2) zMini = Math.min(zMini, z);
          }
        });
    if (zMini < mz0) mouvementZMini = m;
  }
  if (zMini < -piece.brut.sortie + 0.5) {
    erreurs.push('Un outil arrive dans le mandrin (Z' + formatNombre(zMini) + ').');
    const b =
      mouvementZMini &&
      pointBec(mouvementZMini, mouvementZMini.b.z < mouvementZMini.a.z ? mouvementZMini.b : mouvementZMini.a);
    infos[erreurs[erreurs.length - 1]] = {
      op: mouvementZMini && parcours.ops[mouvementZMini.n].o.id,
      pt: b || { x: piece.brut.d / 2, z: zMini },
    };
  // --- Écarts avec la pièce voulue
  }
  // quel usinage a enleve ce point
  const quiCoupe = p => {
    for (const m of mouvements) {
      const o = parcours.ops[m.n];
      if (m.k === 'rap' || m.k === 'dw' || m.k === 'thr' || o.kind === 'perc' || o.sh.thr) continue;
      const H = enveloppeConvexe([
        ...o.sh.pts.map(q => ajouter(q, m.a)),
        ...o.sh.pts.map(q => ajouter(q, m.b)),
      ]);
      if (
        (H.length > 2 &&
          H.every((q, i) => produitVectoriel(soustraire(H[(i + 1) % H.length], q), soustraire(p, q)) >= 0)) ||
        (H.length > 2 &&
          H.every((q, i) => produitVectoriel(soustraire(H[(i + 1) % H.length], q), soustraire(p, q)) <= 0))
      )
        return o.o.id;
    }
    return null;
  };
  // ecart avec le profil voulu
  const entaille = new Uint8Array(grille.a.length),
    reste = new Uint8Array(grille.a.length);
  const jE = parcours.ze < -1e-6 ? Math.floor((grille.top - parcours.ze) / grille.c) - 1 : 0,
    jI = parcours.zs < -1e-6 ? Math.floor((grille.top - parcours.zs) / grille.c) - 1 : 0,
    jm = Math.min(grille.nz, Math.max(jE, jI));
  for (let i = 0; i < grille.nx; i++)
    for (let j = 0; j < jm; j++) {
      const o = i * grille.nz + j;
      if (cible[o] && !grille.a[o] && !percee[o]) entaille[o] = 1;
      else if (!cible[o] && grille.a[o]) reste[o] = 1;
    }
  const pireEntaille = epaisseurMaxi(grille, entaille, jm),
    pireReste = epaisseurMaxi(grille, reste, jm);
  if (pireEntaille.t > Math.max(0.12, 3.2 * grille.c))
    (erreurs.push(
      "L'usinage entame la pièce de " +
        formatNombre(Math.round(pireEntaille.t * 100) / 100) +
        ' mm vers X' +
        formatNombre(Math.round(2 * pireEntaille.x)) +
        ' Z' +
        formatNombre(Math.round(pireEntaille.z * 10) / 10) +
        '.',
    ),
      (infos[erreurs[erreurs.length - 1]] = {
        op: quiCoupe(pireEntaille),
        pt: { x: pireEntaille.x, z: pireEntaille.z },
        r: pireEntaille.t / 2,
      }));
  const peau = surepaisseurs(piece, parcours, mouvements),
    restes = peau ? peau.restes() : [];
  if (pireReste.t > Math.max(0.3, 3.2 * grille.c)) {
    const pr = q => Math.hypot(q.c.x - pireReste.x, q.c.z - pireReste.z) < pireReste.t + 1.5;
    if (!restes.some(x => x.b.some(b => b.p.some(pr)))) {
      let b = [];
      if (peau) {
        peau.bandes(mouvements.length);
        b = peau.groupe(q => pr(q) && q.t > 0.06);
      }
      restes.push({
        m:
          'Il reste de la matière : ' +
          formatNombre(Math.round(pireReste.t * 100) / 100) +
          ' mm vers X' +
          formatNombre(Math.round(2 * pireReste.x)) +
          ' Z' +
          formatNombre(Math.round(pireReste.z * 10) / 10),
        op: parcours.ops.length - 1,
        b: b.length
          ? b
          : [{ p: [], L: pireReste.t, pt: { x: pireReste.x, z: pireReste.z }, r: pireReste.t / 2 }],
      });
    }
  }
  alertes.push(...restes.map(x => x.m));
  return {
    E: erreurs,
    W: alertes,
    inf: infos,
    mv: mouvements,
    S: grille,
    T: cible,
    tm: temps,
    A: pireEntaille,
    B: pireReste,
    peau: peau,
    restes: restes,
  };
}
