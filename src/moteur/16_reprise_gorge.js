// Tour Express - Reprise du brut avec un outil à gorge ou à tronçonner
//
// Derrière un épaulement, une plaquette de tournage à droite laisse toujours un coin de brut : elle ne
// peut pas plonger assez raide. L'outil à tronçonner, lui, descend tout droit le long de la face arrière.
// L'opération « Reprise arrière » (code dext) fait ce que fait un tourneur :
//   1. dégrossir par plongées, en laissant un peu partout ;
//   2. descendre le long de la face arrière, suivre le pied (piquage, rayon, chanfrein), puis tirer vers
//      le mandrin pour manger le reste du brut.
//
// Convention du moteur : le Z d'un outil à gorge est celui de son bord côté mandrin. Son X est celui du
// coin le plus long (coupe inclinée à 15° par exemple).

// Hauteur de l'arête au-dessus du point piloté, à la distance s du bord côté mandrin.
const hauteurArete = outil => {
  const pente = penteTronc(outil);
  return s => (outil.pointe === 'b' ? (pente * s) / outil.w : pente * (1 - s / outil.w));
};

// Hauteur d'un profil (liste de points de la face vers le mandrin) à un Z. Sur une paroi droite : le plus haut.
function hauteurProfil(profil, z) {
  let x = -1e9;
  for (let k = 1; k < profil.length; k++) {
    const a = profil[k - 1],
      b = profil[k],
      haut = Math.max(a.z, b.z),
      bas = Math.min(a.z, b.z);
    if (z > haut + 1e-9 || z < bas - 1e-9) continue;
    x = Math.max(x, haut - bas < 1e-9 ? Math.max(a.x, b.x) : a.x + ((b.x - a.x) * (a.z - z)) / (a.z - b.z));
  }
  return x;
}

// X le plus bas permis quand le bord gauche de l'outil est à « z », sans toucher au profil.
function fondPermis(profil, outil, arete, z) {
  const w = outil.w,
    L = [z + 1e-6, z + w - 1e-6, ...profil.map(p => p.z).filter(q => q > z + 1e-6 && q < z + w - 1e-6)];
  // les arêtes et le profil sont des droites entre ces points : le contact est forcément sur l'un d'eux
  return Math.max(...L.map(q => hauteurProfil(profil, q) - arete(q - z)));
}

// Zones où il reste du brut : [{ droite, gauche, epais }]. « reste(z) » = hauteur de matière à ce Z.
function zonesAReprendre(profil, reste, zMini) {
  const zones = [];
  let cur = null;
  // tout au bout, contre la barre, le rayon de bec laisse toujours un petit congé : ce n'est pas un oubli
  for (let z = -0.05; z > zMini + 1; z -= 0.05) {
    const e = reste(z) - hauteurProfil(profil, z);
    if (e > 0.06) {
      if (!cur) zones.push((cur = { droite: z, gauche: z, epais: e, haut: 0 }));
      cur.gauche = z;
      cur.epais = Math.max(cur.epais, e);
      cur.haut = Math.max(cur.haut, reste(z));
    } else if (cur && cur.gauche - z > 0.4) cur = null;
  }
  // seulement derrière un épaulement : le profil doit descendre dans la zone. Le petit congé laissé par le
  // rayon de bec au pied d'un épaulement qui monte ne se reprend pas.
  const descend = q => {
    let bas = 1e9;
    for (let z = q.droite; z >= q.gauche; z -= 0.05) bas = Math.min(bas, hauteurProfil(profil, z));
    return Math.max(hauteurProfil(profil, q.droite + 0.1), hauteurProfil(profil, q.droite + 0.4)) > bas + 0.15;
  };
  return zones.filter(q => (q.droite - q.gauche > 0.15 || q.epais > 0.2) && descend(q));
}

// Enlève les points inutiles d'un trajet (alignés à 2 microns près).
function simplifierTrajet(P) {
  const garde = [0];
  const couper = (a, b) => {
    let pire = 0.002,
      k = -1;
    const d = soustraire(P[b], P[a]),
      l = longueur(d);
    for (let i = a + 1; i < b; i++) {
      const e = l < 1e-9 ? longueur(soustraire(P[i], P[a])) : Math.abs(produitVectoriel(d, soustraire(P[i], P[a]))) / l;
      if (e > pire) {
        pire = e;
        k = i;
      }
    }
    if (k > 0) {
      couper(a, k);
      couper(k, b);
    } else garde.push(b);
  };
  if (P.length > 1) couper(0, P.length - 1);
  return garde.map(i => P[i]);
}

// Où plonger pour dégrossir, du côté pièce vers le mandrin. Trois règles :
//   - devant une paroi qui descend ou qui monte, l'outil se met juste à côté (à « laisser » mm) ;
//   - sur une pente, il avance par petits pas, pour ne pas laisser de grosses marches à la finition ;
//   - ailleurs, il avance de 0,8 fois sa largeur.
function positionsPlongees(fond, zDepart, zArret, w, laisser) {
  const L = [zDepart - laisser];
  let z = L[0];
  while (z > zArret) {
    const x0 = fond(z);
    let suivant = z - 0.8 * w,
      reprise = suivant;
    for (let u = z; u > z - 0.8 * w - laisser; u -= 0.05) {
      const ici = fond(u),
        apres = fond(u - 0.05);
      if (ici - apres > 0.3) {
        // paroi qui descend : premier Z franchement de l'autre côté
        suivant = reprise = u - 0.05 - laisser;
        break;
      }
      if (apres - ici > 0.3) {
        // paroi qui monte : dernière plongée contre elle, puis on repart au-dessus
        suivant = u + laisser;
        reprise = u - 0.05 - laisser;
        break;
      }
      if (Math.abs(apres - x0) > 1.5) {
        suivant = reprise = u - 0.05;
        break;
      }
    }
    if (suivant < z - 0.1) L.push(suivant);
    if (reprise < suivant - 1e-9) L.push(reprise);
    z = Math.min(reprise, z - 0.05);
  }
  return L;
}

// Trajet de reprise. Rend [{ droite, gauche, plongees: [{ z, x, haut }], finition: [{x, z}], haut }].
// profil : contour extérieur à respecter ; zMini : fin de la partie tournée (au-delà, c'est la barre).
function trajetReprise(profil, outil, reste, zMini, laisser = 0.1) {
  const w = outil.w,
    arete = hauteurArete(outil),
    fond = z => fondPermis(profil, outil, arete, z),
    // le coin le plus long est côté pièce : c'est lui qui finit, il doit passer partout
    coinDroit = penteTronc(outil) > 0 && outil.pointe !== 'b';
  return zonesAReprendre(profil, reste, zMini).map(zone => {
    // haut de l'épaulement : le point le plus haut juste à droite de la zone
    const pres = profil.filter(p => p.z <= zone.droite + 0.4 && p.z >= zone.droite - 0.15),
      sommet = pres.reduce((a, p) => (!a || p.x > a.x + 1e-6 || (p.x > a.x - 1e-6 && p.z < a.z) ? p : a), null) || { x: hauteurProfil(profil, zone.droite), z: zone.droite },
      zDepart = sommet.z - w,
      zFin = Math.max(zMini + 0.05, Math.min(zDepart, zone.gauche - 0.3 - (coinDroit ? w : 0))),
      haut = Math.max(zone.haut, sommet.x) + 0.5,
      plongees = [];
    if (zDepart < zMini) return { ...zone, bloque: true, plongees, finition: [], haut };
    // --- dégrossir : une plongée tous les 0,8 x largeur, là où il reste plus de 0,25 mm sous l'outil
    const epaisSous = z => {
      let e = 0;
      for (let s = 0.05; s < w; s += 0.1) e = Math.max(e, reste(z + s) - (fond(z) + arete(s)));
      return e;
    };
    // matière la plus haute sous l'outil, quand son bord gauche va de z0 à z1
    const sommetSous = (z0, z1) => {
      let x = 0;
      for (let z = z0 - 0.3; z < z1 + w + 0.3; z += 0.1) x = Math.max(x, reste(z));
      return x;
    };
    for (const z of positionsPlongees(fond, zDepart, Math.max(zMini, zone.gauche - w), w, laisser)) {
      if (z <= zMini || z + w < zone.gauche) break;
      if (epaisSous(z) > laisser + 0.25) {
        // le fond est laissé, y compris quand l'outil est décalé de la paroi
        const x = Math.max(fond(z), fond(Math.min(zDepart, z + laisser) - 1e-6), fond(Math.max(zMini, z - laisser + 1e-6))) + laisser;
        if (x < haut - 0.05) plongees.push({ z, x, haut: sommetSous(z, z) + 0.5 });
      }
    }
    // --- finir : paroi, pied, puis tirer vers le mandrin
    const reperes = new Set([zDepart, zFin]);
    for (const p of profil)
      for (const q of [p.z, p.z - w]) for (const d of [-1e-5, 0, 1e-5]) if (q + d < zDepart && q + d > zFin) reperes.add(q + d);
    for (let z = zDepart; z > zFin; z -= 0.02) reperes.add(z);
    const brut = [...reperes].sort((a, b) => b - a).map(z => ({ x: fond(z), z }));
    // gorge entre deux parois : on remonte le long de la paroi côté mandrin, et on s'arrête en haut
    const mur = brut.findIndex((p, i) => i && p.z < zone.gauche + 0.4 && brut[i - 1].z - p.z < 3e-5 && p.x - brut[i - 1].x > 0.3);
    if (mur > 0) brut.length = mur + 1;
    const finition = simplifierTrajet(brut);
    // entrée dans le prolongement : droit le long d'une face, ou dans l'axe d'un chanfrein
    const a = finition[0],
      b = finition[1] || a,
      d = longueur(soustraire(b, a)) > 1e-6 ? unitaire(soustraire(b, a)) : { x: -1, z: 0 },
      recul = d.x < -0.3 ? 0.5 / -d.x : 0;
    finition.unshift(recul ? { x: a.x - d.x * recul, z: a.z - d.z * recul } : { x: a.x + 0.5, z: a.z });
    if (a.x < sommet.x - 0.01) finition[0] = { x: sommet.x + 0.5, z: a.z }; // la paroi commence plus haut
    // hauteur de passage : au-dessus de tout ce que l'outil survole, l'épaulement d'après compris
    const Z = [...plongees, ...finition].map(p => p.z);
    // décollement final : 0,1 mm vers la droite, sauf si la paroi est juste là
    const fin = finition.at(-1),
      degage = fond(Math.min(zDepart, fin.z + 0.1)) <= fin.x + 0.3 + 1e-6 && fin.z + 0.1 <= zDepart ? 0.1 : 0;
    // coupe inclinée contre une paroi : le coin court laisse un petit triangle au pied (« coin » : épaisseur et étendue)
    const pente = penteTronc(outil),
      descendDroit = finition.some((p, i) => i > 1 && Math.abs(p.z - finition[i - 1].z) < 3e-5 && finition[i - 1].x - p.x > 0.3),
      zCoin = !(pente > 0.1) ? null : coinDroit ? (mur > 0 ? fin.z : null) : descendDroit ? zDepart : null,
      coin = zCoin === null ? null : { v: pente, z: [zCoin + w, zCoin] };
    return { ...zone, plongees, finition, degage, coin, haut: Math.max(haut, sommetSous(Math.min(...Z), Math.max(...Z)) + 0.5, ...finition.map(p => p.x)) };
  });
}
