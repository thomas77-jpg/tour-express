// Tour Express - Géométrie de base
//
// Petits calculs sur les points du plan de tournage : vecteurs, arcs, polylignes.
// Un point est noté {x, z} : x = rayon (pas le diamètre), z = axe machine (négatif vers le mandrin).

// points {x: rayon, z: machine (negatif vers le mandrin)} ; saisie : x au diametre, z positif vers le mandrin
// Nombre arrondi au millième, avec une virgule (pour les messages).
const formatNombre = n => String(Math.round(n * 1000) / 1000).replace('.', ',');

// Sens de chaque flèche du profil : [sens en X, sens en Z].
// r = vers la face (Z+), l = vers le mandrin (Z-), u = monter, d = descendre, et les 4 cônes.
const DIRECTIONS = {
  r: [0, 1],
  l: [0, -1],
  u: [1, 0],
  d: [-1, 0],
  ur: [1, 1],
  ul: [1, -1],
  dr: [-1, 1],
  dl: [-1, -1],
};

// Symbole affiché pour chaque type d'élément du profil.
const SYMBOLES = {
  r: '→',
  l: '←',
  u: '↑',
  d: '↓',
  ur: '↗',
  ul: '↖',
  dr: '↘',
  dl: '↙',
  A: '⌒',
  C: 'C',
  R: 'R',
  T: 'T',
  G: 'G',
  N: 'N',
  P: '◆',
};

// Vrai pour un élément qui avance le long du profil (flèche, cône ou arc),
// faux pour un élément posé sur un angle ou une flèche (chanfrein, rayon, gorge, filetage...).
const estGeometrique = e => e.t in DIRECTIONS || e.t === 'A';

// Vrai si v est un vrai nombre (pas vide, pas NaN, pas infini).
const estNombre = v => typeof v === 'number' && isFinite(v);

// Vecteur de b vers a.
const soustraire = (a, b) => ({ x: a.x - b.x, z: a.z - b.z });

// Longueur d'un vecteur.
const longueur = a => Math.hypot(a.x, a.z);

// Produit vectoriel : son signe dit si on tourne à gauche ou à droite.
const produitVectoriel = (a, b) => a.z * b.x - a.x * b.z;

// Produit scalaire : positif si les deux vecteurs vont dans le même sens.
const produitScalaire = (a, b) => a.x * b.x + a.z * b.z;

// Même direction, longueur 1.
const unitaire = a => {
  const l = longueur(a) || 1;
  return { x: a.x / l, z: a.z / l };
};

// a + k × b.
const ajouter = (a, b, k = 1) => ({ x: a.x + b.x * k, z: a.z + b.z * k });

// Vecteur tourné de 90° vers la gauche du sens de parcours.
const perpendiculaire = d => ({ z: -d.x, x: d.z });

// Angle du point p vu depuis le centre c.
const angleAutour = (p, c) => Math.atan2(p.x - c.x, p.z - c.z);

// Angle parcouru par un arc (positif en anti-horaire G3, négatif en horaire G2).
function balayageArc(s) {
  let d = angleAutour(s.p1, s.c) - angleAutour(s.p0, s.c);
  if (s.ccw) {
    while (d <= 1e-9) d += 2 * Math.PI;
  } else while (d >= -1e-9) d -= 2 * Math.PI;
  return d;
}

// Direction d'un segment (droite ou arc) à son début, ou à sa fin si auBout est vrai.
const directionAuBout = (seg, auBout) => {
  if (seg.t === 'l') return unitaire(soustraire(seg.p1, seg.p0));
  const p = auBout ? seg.p1 : seg.p0,
    r = unitaire(soustraire(p, seg.c)),
    l = perpendiculaire(r);
  return seg.ccw ? l : { x: -l.x, z: -l.z };
};

// Points qui suivent un segment : le bout pour une droite, des points serrés pour un arc
// (écart à l'arc inférieur à la tolérance).
function pointsDuSegment(seg, tolerance = 0.004) {
  if (seg.t === 'l') return [seg.p1];
  const w = balayageArc(seg),
    R = longueur(soustraire(seg.p0, seg.c)),
    n = Math.max(3, Math.ceil(Math.abs(w) / (2 * Math.acos(Math.max(0.5, 1 - tolerance / R))))),
    a = angleAutour(seg.p0, seg.c),
    o = [];
  for (let i = 1; i <= n; i++)
    o.push(
      i === n
        ? seg.p1
        : { x: seg.c.x + R * Math.sin(a + (w * i) / n), z: seg.c.z + R * Math.cos(a + (w * i) / n) },
    );
  return o;
}

// Tous les points d'une suite de segments, du premier au dernier.
const polyligne = segments =>
  segments.length ? [segments[0].p0, ...segments.flatMap(s => pointsDuSegment(s))] : []; // Résout un petit système d'équations linéaires (méthode de Gauss).
// Renvoie null si le système n'a pas de solution unique.
function resoudreSystemeLineaire(matrice, secondMembre) {
  const n = secondMembre.length;
  matrice = matrice.map((r, i) => [...r, secondMembre[i]]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i; k < n; k++) if (Math.abs(matrice[k][i]) > Math.abs(matrice[p][i])) p = k;
    [matrice[i], matrice[p]] = [matrice[p], matrice[i]];
    if (Math.abs(matrice[i][i]) < 1e-10) return null;
    for (let k = i + 1; k < n; k++) {
      const f = matrice[k][i] / matrice[i][i];
      if (f) for (let j = i; j <= n; j++) matrice[k][j] -= f * matrice[i][j];
    }
  }
  const x = Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = matrice[i][n];
    for (let j = i + 1; j < n; j++) s -= matrice[i][j] * x[j];
    x[i] = s / matrice[i][i];
  }
  return x;
}

// Le même segment parcouru dans l'autre sens.
const inverserSegment = seg => ({
  ...seg,
  p0: seg.p1,
  p1: seg.p0,
  ccw: seg.t === 'a' ? !seg.ccw : undefined,
});

// champ de hauteur : position du centre de bec en fonction de z (repere local, matiere en bas)
// Ajoute des points le long de la polyligne, tous les « pas » en Z.
function densifier(points, pas = 0.05) {
  const sortie = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i],
      n = Math.ceil(Math.abs(b.z - a.z) / pas);
    for (let k = 1; k < n; k++)
      sortie.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
    sortie.push(b);
  }
  return sortie;
}

// Enlève les points inutiles d'une polyligne (méthode de Douglas-Peucker) :
// on garde la forme à « tolérance » près.
function simplifierPolyligne(points, tolerance) {
  if (points.length < 3) return points;
  const garder = new Uint8Array(points.length);
  garder[0] = garder[points.length - 1] = 1;
  const pile = [[0, points.length - 1]];
  while (pile.length) {
    const [a, b] = pile.pop();
    let m = 0,
      k = -1;
    const d = soustraire(points[b], points[a]),
      L = longueur(d);
    for (let i = a + 1; i < b; i++) {
      const q = soustraire(points[i], points[a]),
        e = L < 1e-9 ? longueur(q) : Math.abs(produitVectoriel(d, q)) / L;
      if (e > m) {
        m = e;
        k = i;
      }
    }
    if (m > tolerance) {
      garder[k] = 1;
      pile.push([a, k], [k, b]);
    }
  }
  return points.filter((_, i) => garder[i]);
}

// Vrai si deux points sont confondus (à 0,1 µm près).
const presDe = (a, b) => Math.hypot(a.x - b.x, a.z - b.z) < 1e-4;
