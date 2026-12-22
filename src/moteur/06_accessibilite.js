// Tour Express - Ce que la plaquette peut atteindre
//
// « Champ de hauteur » : pour chaque Z, la position la plus basse possible du centre du bec
// sans que la plaquette (rayon, angle d'attaque, angle de plongée) ne touche le profil.

// Champ de hauteur d'un outil à droite. points : profil (x au rayon, côté matière en bas),
// rangé par z décroissant. Pour chaque z entre zDebut et zFin, donne la position la plus basse
// du centre du bec sans toucher le profil, en tenant compte :
// - du rayon de bec,
// - de l'angle de plongée possible (on ne peut pas descendre plus raide),
// - de l'angle d'attaque (on ne peut pas monter plus raide),
// - d'un obstacle éventuel (matière encore là derrière la plaquette).
// Renvoie aussi le plus gros écart avec le profil (gap) et son z (gz).
function champHauteur(points, rayonBec, zDebut, zFin, plongeeMaxi, attaque, decalages = [0], obstacle) {
  // pts {x,z} decroissants en z ; zA>zB
  const pointsDecales = [];
  for (const d of decalages) points.forEach(p => pointsDecales.push({ x: p.x, z: p.z + d }));
  const listeZ = new Set(),
    ajouterZ = z => {
      if (z <= zDebut + 1e-9 && z >= zFin - 1e-9) listeZ.add(Math.round(z * 1e6) / 1e6);
    };
  for (let z = zDebut; z > zFin; z -= 0.1) ajouterZ(z);
  ajouterZ(zFin);
  for (const p of points)
    for (const d of decalages) {
      ajouterZ(p.z + d);
      for (const s of [1, -1]) {
        ajouterZ(p.z + d + s * rayonBec);
        ajouterZ(p.z + d + s * (rayonBec + 2e-6));
      }
    }
  const sommetsVifs = points.filter(
    (p, i) =>
      i === 0 ||
      i === points.length - 1 ||
      Math.abs(
        produitVectoriel(unitaire(soustraire(p, points[i - 1])), unitaire(soustraire(points[i + 1], p))),
      ) > 0.15,
  );
  if (obstacle) for (const p of obstacle.p) ajouterZ(p.z);
  for (const p of sommetsVifs)
    for (const d of decalages)
      for (let a = 8; a < 90; a += 8)
        for (const s of [1, -1]) ajouterZ(p.z + d + s * rayonBec * Math.sin((a * Math.PI) / 180));
  const zTries = [...listeZ].sort((a, b) => b - a),
    pointsTries = pointsDecales.sort((a, b) => b.z - a.z);
  let premier = 0; // points du profil, rangés du côté face vers le mandrin
  const pointsProfil = pointsTries;
  const hauteurProfil = zTries.map(z => {
    let m = -1e9;
    while (premier < pointsProfil.length && pointsProfil[premier].z > z + rayonBec + 1e-9) premier++;
    for (let i = premier; i < pointsProfil.length && pointsProfil[i].z >= z - rayonBec - 1e-9; i++) {
      const q = rayonBec * rayonBec - (pointsProfil[i].z - z) ** 2,
        v = pointsProfil[i].x + (q > 0 ? Math.sqrt(q) : 0);
      if (v > m) m = v;
    }
    return m;
  });
  let hauteurObstacle = null;
  if (obstacle) {
    const q = obstacle.p;
    let l = 0;
    hauteurObstacle = zTries.map(z => {
      let m = -1e9;
      while (l < q.length && q[l].z > z + rayonBec + 1e-9) l++;
      for (let i = l; i < q.length && q[i].z >= z - rayonBec - 1e-9; i++) {
        const c = rayonBec * rayonBec - (q[i].z - z) ** 2,
          v = q[i].x + (c > 0 ? Math.sqrt(c) : 0);
        if (v > m) m = v;
      }
      return m;
    });
  }
  const hauteurAtteinte = hauteurProfil.slice(),
    pentePlongee = Math.tan((Math.max(0, plongeeMaxi) * Math.PI) / 180);
  for (let i = 1; i < hauteurAtteinte.length; i++)
    hauteurAtteinte[i] = Math.max(
      hauteurAtteinte[i],
      hauteurAtteinte[i - 1] - pentePlongee * (zTries[i - 1] - zTries[i]),
    );
  if (attaque < 89.9) {
    const tk = Math.tan((attaque * Math.PI) / 180);
    for (let i = hauteurAtteinte.length - 2; i >= 0; i--)
      hauteurAtteinte[i] = Math.max(
        hauteurAtteinte[i],
        hauteurAtteinte[i + 1] - tk * (zTries[i] - zTries[i + 1]),
      );
  }
  if (hauteurObstacle)
    for (let i = 0; i < hauteurAtteinte.length; i++)
      for (let j = i; j >= 0; j--) {
        const d = zTries[j] - zTries[i];
        if (d > obstacle.g.D) break;
        if (hauteurObstacle[j] > -1e8)
          hauteurAtteinte[i] = Math.max(hauteurAtteinte[i], hauteurObstacle[j] - obstacle.g.f(d));
      }
  let ecartMaxi = 0,
    zEcartMaxi = 0;
  for (let i = 0; i < hauteurAtteinte.length; i++)
    if (hauteurAtteinte[i] - hauteurProfil[i] > ecartMaxi) {
      ecartMaxi = hauteurAtteinte[i] - hauteurProfil[i];
      zEcartMaxi = zTries[i];
    }
  return { z: zTries, h: hauteurAtteinte, h0: hauteurProfil, gap: ecartMaxi, gz: zEcartMaxi };
}

// meme calcul pour un outil a gauche : on retourne la piece comme dans un miroir, puis on remet a l'endroit
// Même calcul pour un outil à gauche : on retourne la pièce comme dans un miroir,
// on calcule, puis on remet à l'endroit.
function champHauteurGauche(points, rayonBec, zHaut, zBas, plongeeMaxi, attaque, decalages, obstacle) {
  const miroir = L => L.map(p => ({ x: p.x, z: -p.z })).sort((a, b) => b.z - a.z),
    champ = champHauteur(
      miroir(points),
      rayonBec,
      -zBas,
      -zHaut,
      plongeeMaxi,
      attaque,
      decalages,
      obstacle && { p: miroir(obstacle.p), g: obstacle.g },
    ),
    inverser = a => Array.from(a).reverse();
  return {
    z: inverser(champ.z).map(z => -z),
    h: inverser(champ.h),
    h0: inverser(champ.h0),
    gap: champ.gap,
    gz: -champ.gz,
  };
}

// ecart entre ce que la plaquette atteint et le profil, seulement entre deux Z
// Plus gros écart entre ce que la plaquette atteint et le profil, seulement entre deux Z.
function ecartChamp(champ, zHaut, zBas, profil, rayonBec) {
  champ.gap = 0;
  if (profil) {
    let k0 = 0;
    for (let i = 0; i < champ.z.length; i++) {
      const z = champ.z[i];
      let m = -1e9;
      while (k0 < profil.length && profil[k0].z > z + rayonBec + 1e-9) k0++;
      for (let k = k0; k < profil.length && profil[k].z >= z - rayonBec - 1e-9; k++) {
        const q = rayonBec * rayonBec - (profil[k].z - z) ** 2,
          v = profil[k].x + (q > 0 ? Math.sqrt(q) : 0);
        if (v > m) m = v;
      }
      champ.h0[i] = m;
    }
  }
  for (let i = 0; i < champ.z.length; i++)
    if (champ.z[i] <= zHaut + 1e-6 && champ.z[i] >= zBas - 1e-6 && champ.h[i] - champ.h0[i] > champ.gap) {
      champ.gap = champ.h[i] - champ.h0[i];
      champ.gz = champ.z[i];
    }
  return champ;
}

// partie du profil que la plaquette ne peut pas atteindre (bandes {z,a,b} au rayon)
// Bandes du profil que la plaquette ne peut pas atteindre (tracées en rouge).
function zonesInaccessibles(piece, contour, operation, outil) {
  contour = contourTournage(piece, contour);
  if (operation.k[0] === 'r') contour = contourEbauche(contour);
  if (
    !outil ||
    outil.k !== 'tour' ||
    !OPS_AVEC_POINTS.includes(operation.k) ||
    !outilCompatible(operation, outil)
  )
    return [];
  const interieur = OPERATIONS[operation.k][2] === 'int',
    signe = interieur ? -1 : 1,
    segs = contour.turn.filter(q => coteDuSegment(contour, q) === (interieur ? 'int' : 'ext'));
  if (!segs.length) return [];
  let pts = polyligne(segs).map(q => ({ x: signe * q.x, z: q.z }));
  if (interieur) pts.reverse();
  const rayonBec = Math.max(0.02, outil.r || 0),
    fin = pts[pts.length - 1],
    plongeeMaxi = anglePlongee(outil) - (outil.marge ?? 2),
    attaque = outil.kr || PLAQUETTES[outil.plq][1],
    champ = estOutilAGauche(outil)
      ? champHauteurGauche(
          [...densifier([{ x: pts[0].x, z: pts[0].z + 2 * rayonBec + 1 }, pts[0]]), ...densifier(pts)],
          rayonBec,
          pts[0].z + rayonBec,
          fin.z - rayonBec,
          plongeeMaxi,
          attaque,
          [0],
        )
      : champHauteur(
          [...densifier(pts), { x: fin.x + rayonBec + 3, z: fin.z - 1e-7 }],
          rayonBec,
          rayonBec,
          fin.z + rayonBec,
          plongeeMaxi,
          attaque,
        ),
    bandes = [];
  if (champ.gap < 0.03) return [];
  let q0 = 0;
  for (let z = 0; z >= fin.z; z -= 0.1) {
    while (q0 < champ.z.length && champ.z[q0] > z + rayonBec + 1e-9) q0++;
    let a = 1e9,
      b = 1e9;
    for (let q = q0; q < champ.z.length && champ.z[q] >= z - rayonBec - 1e-9; q++) {
      const d = Math.sqrt(Math.max(0, rayonBec * rayonBec - (champ.z[q] - z) ** 2));
      a = Math.min(a, champ.h0[q] - d);
      b = Math.min(b, champ.h[q] - d);
    }
    if (b - a > 0.05 && b < 1e8) bandes.push({ z, a: signe * a, b: signe * b });
  }
  return bandes;
}

// filetage : approche proposee = 2 pas (3 mm mini), rallonge proposee = moitie de la gorge au bout
