// Tour Express - Dessin et zoom
//
// Tout ce qui se dessine sur le canevas : pièce, matière restante, curseurs, simulation.
// Les couleurs du dessin sont ici, celles des écrans dans style.css.

function dessinerAngles(v) {
  if (contour.E.length) return;
  const { x, X, Y } = v;
  for (const q of calculerAngles().L) {
    const a = X(q.p.z),
      b = Y(q.p.x);
    x.beginPath();
    x.arc(a, b, 10, 0, 7);
    x.fillStyle = q.ok ? '#ff9a1f' : '#10222a';
    x.fill();
    x.lineWidth = 2.5;
    x.strokeStyle = q.ko ? '#ff5a4e' : q.ok ? '#fff' : '#9fb2ba';
    x.stroke();
    if (q.ko) {
      x.beginPath();
      x.moveTo(a - 5, b - 5);
      x.lineTo(a + 5, b + 5);
      x.moveTo(a + 5, b - 5);
      x.lineTo(a - 5, b + 5);
      x.stroke();
    }
  }
}

function dessinerPoints(v, L) {
  const { x, X, Y } = v;
  for (const q of L) {
    const a = X(q.p.z),
      b = Y(q.p.x),
      s = q.i === elementChoisi - 1 && onglet === 'profil' ? 9 : 6;
    x.beginPath();
    x.moveTo(a, b - s);
    x.lineTo(a + s, b);
    x.lineTo(a, b + s);
    x.lineTo(a - s, b);
    x.closePath();
    x.fillStyle = s > 6 ? '#ff9a1f' : '#8fd8ff';
    x.fill();
    x.lineWidth = 2;
    x.strokeStyle = '#10222a';
    x.stroke();
  }
}

function dessinerZoneRouge(v) {
  if (!zoneRouge || onglet !== 'ops') return;
  const { x, X, Y } = v,
    L = zoneRouge.b;
  x.save();
  x.setLineDash([]);
  x.lineJoin = x.lineCap = 'round';
  const tr = () => {
    for (const b of L)
      if (b.pt) {
        x.moveTo(X(b.pt.z) + Math.max(14, b.r * v.k), Y(b.pt.x));
        x.arc(X(b.pt.z), Y(b.pt.x), Math.max(14, b.r * v.k), 0, 7);
      } else
        b.p.forEach((q, i) => {
          const dx = q.n.z * 2.6,
            dy = -q.n.x * 2.6;
          x[i ? 'lineTo' : 'moveTo'](X(q.a.z) + dx, Y(q.a.x) + dy);
          x.lineTo(X(q.b.z) + dx, Y(q.b.x) + dy);
        });
  };
  x.beginPath();
  tr();
  x.strokeStyle = '#fff';
  x.lineWidth = 8;
  x.stroke();
  x.strokeStyle = '#e0201b';
  x.lineWidth = 5;
  x.stroke();
  x.restore();
}

// Rejoue le programme une fois et garde la matière au début de chaque opération.
function preparerSimulation() {
  imagesSimu = [];
  let S = nouvelleGrille(piece),
    n = -1;
  controle.mv.forEach((m, i) => {
    if (m.n !== n) {
      n = m.n;
      imagesSimu.push({ i, a: S.a.slice() });
    }
    enleverMatiere(S, m, parcours);
  });
  controle.last = S.a;
  grilleCourante = { i: controle.mv.length, S };
}

let grilleCourante = null;
let imageMatiere = document.createElement('canvas');
let imageRestante = document.createElement('canvas');
let cleRestant = '';
let grilleRestante = null;
let infosRestant = null;

// Matière qui reste avant l'opération ouverte.
function matiereAvantOperation() {
  const i = opOuverte ? piece.ops.findIndex(o => o.id === opOuverte) : -1,
    n = i < 0 ? piece.ops.length : i + (estDerniereEtape() ? 1 : 0);
  if (!(piece.brut.d > 0) || !(piece.brut.sortie > 0) || piece.brut.d0 >= piece.brut.d) return null;
  if (controle && parcours && parcours.ops.length === piece.ops.length) {
    const k = 'V' + n;
    if (cleRestant === k && grilleRestante && grilleRestante.v === controle) return grilleRestante;
    const s =
      n >= piece.ops.length
        ? controle.last
        : (imagesSimu.find(q => controle.mv[q.i].n >= n) || { a: controle.last }).a;
    cleRestant = k;
    infosRestant = null;
    const q9 = controle.mv.findIndex(m => m.n >= n);
    return (grilleRestante = {
      ...controle.S,
      a: s,
      v: controle,
      j: controle.peau ? controle.peau.bandes(q9 < 0 ? controle.mv.length : q9) : [],
    });
  }
  const key =
    'C' +
    JSON.stringify([piece.brut, piece.dep, piece.el, piece.ops.slice(0, n), piece.corr, n ? outilsDeLaPiece() : 0]);
  if (cleRestant === key) return grilleRestante;
  cleRestant = key;
  infosRestant = null;
  let S = nouvelleGrille(piece);
  if (n && !contour.E.length)
    try {
      const Q = { ...piece, ops: piece.ops.slice(0, n).filter(o => outilParId(o.tool)) },
        g = genererParcours(Q, outilsDeLaPiece());
      if (!g.ops.length) throw 0;
      const o = ecrireProgramme(Q, g, donnees.post),
        m9 = mouvementsCentreBec(relireProgramme(o.L, o.M, Q, g), g);
      m9.forEach(m => enleverMatiere(S, m, g));
      const j9 = surepaisseurs(Q, g, m9);
      S.j = j9 ? j9.bandes(m9.length) : [];
    } catch (e) {
      S = nouvelleGrille(piece);
    }
  return (grilleRestante = S);
}

// Trait jaune : surépaisseur laissée volontairement.
function dessinerSurepaisseurs(v, L) {
  if (!L || !L.length) return;
  const { x, X, Y } = v,
    e = 2.6;
  x.save();
  x.lineJoin = x.lineCap = 'round';
  x.setLineDash([]);
  x.beginPath();
  for (const b of L)
    b.p.forEach((q, i) => {
      const dx = q.n.z * e,
        dy = -q.n.x * e;
      x[i ? 'lineTo' : 'moveTo'](X(q.a.z) + dx, Y(q.a.x) + dy);
      x.lineTo(X(q.b.z) + dx, Y(q.b.x) + dy);
    });
  x.strokeStyle = '#10222a';
  x.lineWidth = 5;
  x.stroke();
  x.strokeStyle = '#ffe600';
  x.lineWidth = 3;
  x.stroke();
  x.restore();
}

// Matière restante, en gris.
function dessinerMatiere(v) {
  const S = matiereAvantOperation();
  if (!S) return false;
  const px = v.k * S.c * (devicePixelRatio || 1),
    f = px >= 0.7 ? 1 : Math.max(1, Math.min(4, Math.floor(1 / px)));
  if (!infosRestant || infosRestant.S !== S || infosRestant.f !== f) {
    const q = peindreGrille(S, imageRestante, f);
    infosRestant = { ...q, S, f };
  }
  const { x, X, Y } = v,
    w = infosRestant.w * v.k,
    h = infosRestant.h * v.k;
  x.imageSmoothingEnabled = px < 2;
  x.drawImage(imageRestante, X(S.top - infosRestant.w), Y(0) - h, w, h);
  return true;
}

// Matière au mouvement n (f = partie du mouvement déjà faite).
function grilleAu(n, f = 0) {
  if (grilleCourante && grilleCourante.part && !f) grilleCourante = null;
  const S = grilleAuRang(n);
  if (f && controle.mv[n]) {
    const m = controle.mv[n];
    enleverMatiere(S, { ...m, b: ajouter(m.a, soustraire(m.b, m.a), f) }, parcours);
    grilleCourante.part = 1;
  }
  return S;
}

function grilleAuRang(n) {
  if (!grilleCourante || grilleCourante.i > n) {
    let k = imagesSimu.length - 1;
    while (k > 0 && imagesSimu[k].i > n) k--;
    grilleCourante = { i: imagesSimu[k].i, S: { ...controle.S, a: imagesSimu[k].a.slice() } };
  } else {
    let k = -1;
    imagesSimu.forEach((s, j) => {
      if (s.i <= n && s.i > grilleCourante.i) k = j;
    });
    if (k >= 0) grilleCourante = { i: imagesSimu[k].i, S: { ...controle.S, a: imagesSimu[k].a.slice() } };
  }
  for (; grilleCourante.i < n; grilleCourante.i++)
    enleverMatiere(grilleCourante.S, controle.mv[grilleCourante.i], parcours);
  return grilleCourante.S;
}

// Transforme la grille de matière en image.
function peindreGrille(S, cx, f_) {
  const of = cx || imageMatiere,
    { nx, nz, a } = S,
    f = f_ || (zoom.z > 1.4 ? 1 : Math.max(1, Math.floor(nz / 900))),
    w = Math.floor(nz / f),
    h = Math.floor(nx / f);
  of.width = w;
  of.height = h;
  const c = of.getContext('2d'),
    d = c.createImageData(w, h),
    b = new Uint32Array(d.data.buffer);
  for (let i = 0; i < h; i++)
    for (let j = 0; j < w; j++) if (a[(h - 1 - i) * f * nz + (w - 1 - j) * f]) b[i * w + j] = 0xffc9baad;
  c.putImageData(d, 0, 0);
  return { w: w * f * S.c, h: h * f * S.c };
}

// Loupe : agrandissement et décalage.
const zoom = { z: 1, x: 0, y: 0, key: '', auto: null, v: null };
function bornerZoom() {
  const r = $('#cv').getBoundingClientRect();
  if (zoom.z <= 1.001) {
    zoom.z = 1;
    zoom.x = zoom.y = 0;
    return;
  }
  const f = (v, w) => Math.max(w * (1 - zoom.z) - w / 2, Math.min(w / 2, v));
  zoom.x = f(zoom.x, r.width);
  zoom.y = f(zoom.y, r.height);
}

function zoomerAutour(f, px, py, centre) {
  const n = Math.max(1, Math.min(40, zoom.z * f)),
    r = $('#cv').getBoundingClientRect(),
    k = n / zoom.z;
  zoom.x = px - k * (px - zoom.x);
  zoom.y = py - k * (py - zoom.y);
  zoom.z = n;
  if (centre && n > 1) {
    zoom.x += r.width / 2 - px;
    zoom.y += r.height / 2 - py;
  }
  bornerZoom();
  zoom.auto = null;
}

function zoomerSur(p, z) {
  const v = zoom.v;
  if (!v) return;
  const r = v.r,
    bx = (v.X(p.z) - zoom.x) / zoom.z,
    by = (v.Y(p.x) - zoom.y) / zoom.z;
  zoom.z = Math.max(1, Math.min(40, z));
  zoom.x = r.width / 2 - bx * zoom.z;
  zoom.y = r.height / 2 - by * zoom.z;
  bornerZoom();
}

function majBoutonsZoom() {
  const on = zoom.z > 1;
  $('#zo').hidden = $('#z1').hidden = !on;
  $('#cotes').hidden = on; // les cotes ne sont dessinées qu'en vue entière
  $('#zt').textContent = on ? '×' + nombreTexte(Math.round(zoom.z * 10) / 10) : '';
}

// point vise par le bouton + : curseur actif, angle de gorge, element choisi ou outil
function pointAAgrandir() {
  if (vuePoints) return vuePoints.Q.v[curseurActif === 'a' ? vuePoints.Q.a : vuePoints.Q.b];
  if (onglet === 'sim' && controle && mouvementCourant()) {
    const m = mouvementCourant();
    return { x: m.x1, z: m.z1 };
  }
  if (onglet === 'profil') {
    const g = gorgeChoisie();
    if (g) return coinDeGorge(g, angleGorge);
    const pq = contour.turn.filter(q => q.i === elementChoisi - 1 && q.pq);
    if (pq.length)
      return { x: (pq[0].p0.x + pq[pq.length - 1].p1.x) / 2, z: (pq[0].p0.z + pq[pq.length - 1].p1.z) / 2 };
    const n9 = contour.N.find(q => q.i === elementChoisi - 1),
      p9 = contour.pts.find(q => q.i === elementChoisi - 1);
    if (n9 || p9) return (n9 || p9).p;
    const s = segmentDe(elementChoisi - 1);
    if (s) return s.p1;
    const t = contour.T.find(q => q.i === elementChoisi - 1);
    if (t) return { x: t.x, z: (t.hi + t.lo) / 2 };
  }
  if (onglet === 'ops') {
    const o = piece.ops.find(o => o.id === opOuverte),
      g = o && GORGES[o.k] && contour.G.find(g => g.sd === GORGES[o.k]);
    if (g) return ajouter(ajouter(g.o, g.t, g.w / 2), g.n, g.d / 2);
  }
  const F = contour.full;
  return F.length ? { x: (F[0].x + F[F.length - 1].x) / 2, z: (F[0].z + F[F.length - 1].z) / 2 } : null;
}

// Échelle et position du dessin (X et Y convertissent les millimètres en pixels).
function calculerVue(half, fit) {
  const b = vueDeBase(half, fit),
    key = [onglet, piece.id, fit ? opOuverte : '', half ? 1 : 0].join();
  if (key !== zoom.key) {
    zoom.key = key;
    zoom.z = 1;
    zoom.x = zoom.y = 0;
    zoom.auto = null;
  }
  const z = zoom.z,
    v = { ...b, k: b.k * z, X: q => b.X(q) * z + zoom.x, Y: q => b.Y(q) * z + zoom.y, oy: b.oy * z + zoom.y };
  zoom.v = v;
  majBoutonsZoom();
  return v;
}

function dessinerCoins(v, g) {
  const { x, X, Y } = v,
    e = piece.el[g.i];
  for (const n of [1, 2, 3, 4].filter(n => n !== angleGorge).concat(angleGorge)) {
    const p = coinDeGorge(g, n),
      on = n === angleGorge,
      k = e['k' + n] && e['k' + n] !== '-' && e['v' + n] > 0 ? e['k' + n] + nombreTexte(e['v' + n]) : '',
      a = X(p.z),
      b = Y(p.x);
    x.beginPath();
    x.arc(a, b, on ? 12 : 8, 0, 7);
    x.fillStyle = on ? '#ff9a1f' : '#10222a';
    x.fill();
    x.lineWidth = on ? 3 : 2.5;
    x.strokeStyle = on ? '#fff' : '#ff9a1f';
    x.stroke();
    if (k) {
      const o = coinDeGorge(g, n === 1 ? 4 : n === 4 ? 1 : n === 2 ? 3 : 2),
        sx = Math.sign(a - X(o.z)) || 1,
        sy = n === 1 || n === 4 ? -1 : 1;
      x.font = '700 14px system-ui';
      const w = x.measureText(k).width + 10,
        cx = a + sx * (w / 2 + (g.sd === 'face' ? 10 : 4)),
        cy = b + sy * 26;
      x.fillStyle = on ? '#ff9a1f' : '#ffffff';
      x.fillRect(cx - w / 2, cy - 11, w, 21);
      x.fillStyle = '#10222a';
      x.textAlign = 'center';
      x.fillText(k, cx, cy + 5);
    }
  }
}

function zoomerGorge() {
  const g = gorgeChoisie();
  if (!g) {
    if (zoom.auto) {
      zoom.z = 1;
      zoom.x = zoom.y = 0;
      zoom.auto = null;
    }
    return;
  }
  const id = piece.el[g.i].id;
  if (zoom.auto === id || zoom.vu === id) return;
  const v = zoom.v;
  if (!v) return;
  const r = v.r,
    k = v.k / zoom.z,
    a = coinDeGorge(g, 1),
    b = coinDeGorge(g, 3),
    L = Math.abs(a.z - b.z),
    H = Math.abs(a.x - b.x);
  zoomerSur(
    { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
    Math.min((0.4 * r.width) / (L * k), (0.38 * r.height) / (H * k)),
  );
  zoom.auto = id;
  zoom.vu = id;
}

// Couleur de chaque genre d'outil.
const ORANGE_CHOIX = '#e8590c'; // trait choisi dans le profil
const COULEURS_OUTILS = {
  tour: '#e06c00',
  gorge: '#d6336c',
  filet: '#0f8a4a',
  foret: '#7048e8',
  degag: '#0b7285',
};

let memoireVisible = null;

// Onglet Profil : la pièce entière, avec l'élément choisi en orange.
// Tant qu'il y a une erreur, on montre seulement ce qui est construit jusqu'à l'élément choisi.
function contourVisible() {
  if (
    tousAngles ||
    onglet !== 'profil' ||
    !contour.E.length ||
    elementChoisi < 1 ||
    elementChoisi >= piece.el.length ||
    !contour.S
  )
    return contour;
  if (!memoireVisible || memoireVisible.C !== contour || memoireVisible.s !== elementChoisi)
    memoireVisible = {
      C: contour,
      s: elementChoisi,
      v: construireContour(piece, { S: contour.S, i: elementChoisi - 1 }),
    };
  return memoireVisible.v;
}

// Dessin des onglets Profil et Usinage.
// Traits qui se dessinent : le profil quand on arrive sur l'écran, le trait choisi quand il change.
const DUREE_PROFIL = 500,
  DUREE_CHOIX = 200;
const traces = { profil: -1e9, choix: -1e9, cle: '', attente: 0 };
const mouvementReduit = matchMedia('(prefers-reduced-motion: reduce)');
const partTracee = (debut, duree) => (mouvementReduit.matches ? 1 : Math.min(1, (performance.now() - debut) / duree));

// Ne trace que le début d'une ligne : un seul tiret, de la longueur voulue. P = points en pixels.
function tiretPartiel(x, P, part) {
  if (part >= 1) return;
  const L = P.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0), 0);
  x.setLineDash([L * part, L + 20]);
}

function dessiner() {
  if (!dessinVisible()) return;
  if (onglet === 'sim' && controle) return dessinerSimulation();
  const C = contourVisible(),
    OP = operationAuCurseur(),
    Q = OP && pointsDe(OP),
    pk_ = Q && Q.v.length > 1,
    entiere = onglet === 'profil',
    v = calculerVue(entiere ? 2 : 1, pk_ ? Q.v : null);
  const cleChoix = piece.id + (piece.el[elementChoisi - 1] || { id: 0 }).id;
  if (entiere && traces.cle !== cleChoix) {
    traces.cle = cleChoix;
    traces.choix = performance.now();
  }
  const partProfil = entiere ? partTracee(traces.profil, DUREE_PROFIL) : 1,
    partChoix = entiere ? partTracee(traces.choix, DUREE_CHOIX) : 1;
  if ((partProfil < 1 || partChoix < 1) && !traces.attente)
    traces.attente = requestAnimationFrame(() => {
      traces.attente = 0;
      dessiner();
    });
  fondQuadrille(v);
  vuePoints = pk_ ? { ...v, Q, OP } : null;
  $('#cv').style.touchAction = pk_ || zoom.z > 1 ? 'none' : 'pan-y';
  const { x, X, Y, B, r, sur, oy } = v;
  const avR = onglet === 'ops' && dessinerMatiere(v);
  x.fillStyle = avR ? '#cfe3fbd9' : '#dcebfd';
  const F = C.full;
  if (F.length > 1) {
    const a = F[0],
      b = F[F.length - 1],
      hI = a.x > 0.001 && a.z < -0.001;
    for (const m of entiere ? [1, -1] : [1]) {
      x.beginPath();
      F.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.z), Y(m * p.x)));
      if (b.z < -0.001) {
        x.lineTo(X(b.z), Y(hI ? m * a.x : 0));
        if (hI) x.lineTo(X(Math.min(a.z, b.z)), Y(m * a.x));
      } else if (hI) x.lineTo(X(a.z), Y(m * b.x));
      x.fill();
    }
  }
  x.strokeStyle = '#93a1b5';
  x.lineWidth = 1;
  x.setLineDash([5, 4]);
  x.strokeRect(X(-v.L - 50), Y(B), X(sur) - X(-v.L - 50), (B - (piece.brut.d0 || 0) / 2) * v.k);
  if (entiere)
    x.strokeRect(
      X(-v.L - 50),
      Y(-(piece.brut.d0 || 0) / 2),
      X(sur) - X(-v.L - 50),
      (B - (piece.brut.d0 || 0) / 2) * v.k,
    );
  x.setLineDash([14, 4, 3, 4]);
  x.beginPath();
  x.moveTo(0, oy);
  x.lineTo(r.width, oy);
  x.stroke();
  x.setLineDash([]);
  const si = pk_ || onglet === 'ops' ? -9 : elementChoisi - 1,
    e = piece.el[si];
  x.lineWidth = avR ? 1.1 : 2.2;
  x.strokeStyle = '#0b4fc4';
  if (F.length > 1 && !C.prov) {
    x.lineJoin = 'round';
    for (const m of entiere ? [-1, 1] : [1]) {
      x.beginPath();
      F.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.z), Y(m * p.x)));
      tiretPartiel(x, F.map(p => [X(p.z), Y(m * p.x)]), partProfil);
      x.stroke();
      x.setLineDash([]);
    }
  }
  if (entiere && partProfil === 1) traitsEpaulements(v, C); // partie qui depend d'un Z provisoire : en pointilles
  if (C.prov) {
    const av = i => {
      for (let k = i - 1; k >= 0; k--) if (estGeometrique(piece.el[k])) return C.est.get(k);
    };
    for (const t of C.turn) {
      const m = estGeometrique(piece.el[t.i]) ? C.est.has(t.i) : (av(t.i) || {}).e;
      x.setLineDash(m ? [7, 6] : []);
      x.beginPath();
      [t.p0, ...pointsDuSegment(t)].forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.z), Y(p.x)));
      x.stroke();
    }
    x.setLineDash([]);
    for (const g of C.G) {
      x.beginPath();
      pointsGorge(g).forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.z), Y(p.x)));
      x.stroke();
    }
  }
  for (const t of C.T) {
    x.strokeStyle = '#0f8a4a';
    x.lineWidth = 1.5;
    const sg = t.sd === 'int' ? 1 : -1;
    x.beginPath();
    for (let z = t.hi; z > t.lo + 1e-6; z -= Math.max(t.p, 3 / v.k)) {
      x.moveTo(X(z), Y(t.x));
      x.lineTo(X(z) - 3, Y(t.x + sg * t.h));
    }
    x.moveTo(X(t.hi), Y(t.x + sg * t.h));
    x.lineTo(X(t.lo), Y(t.x + sg * t.h));
    x.stroke();
  }
  x.strokeStyle = x.fillStyle = ORANGE_CHOIX;
  x.lineWidth = 6;
  x.lineCap = 'round'; // un petit chanfrein reste visible
  const s =
    e && (C.turn.find(q => q.i === si && (e.t === 'C' || e.t === 'R')) || C.raw.find(q => q.i === si));
  let a = null,
    b = null;
  if (s) {
    const p = [s.p0, ...pointsDuSegment(s)];
    if (C.est && C.est.has(si)) x.setLineDash([9, 7]);
    else tiretPartiel(x, p.map(q => [X(q.z), Y(q.x)]), partChoix);
    x.beginPath();
    p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](X(q.z), Y(q.x)));
    x.stroke();
    x.setLineDash([]);
    x.lineCap = 'butt';
    a = p[p.length - 2];
    b = p[p.length - 1];
    if (estGeometrique(e) && partChoix === 1) {
      const an = Math.atan2(Y(b.x) - Y(a.x), X(b.z) - X(a.z));
      x.beginPath();
      x.moveTo(X(b.z), Y(b.x));
      for (const w of [0.45, -0.45]) x.lineTo(X(b.z) - 13 * Math.cos(an + w), Y(b.x) - 13 * Math.sin(an + w));
      x.fill();
    }
  }
  const g = C.G.find(q => q.i === si);
  if (g) {
    x.beginPath();
    pointsGorge(g).forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](X(q.z), Y(q.x)));
    tiretPartiel(x, pointsGorge(g).map(q => [X(q.z), Y(q.x)]), partChoix);
    x.stroke();
    x.setLineDash([]);
  }
  const t = C.T.find(q => q.i === si);
  if (t) {
    x.beginPath();
    x.moveTo(X(t.hi), Y(t.x));
    x.lineTo(X(t.lo), Y(t.x));
    tiretPartiel(x, [[X(t.hi), Y(t.x)], [X(t.lo), Y(t.x)]], partChoix);
    x.stroke();
    x.setLineDash([]);
  }
  x.lineCap = 'butt';
  const nn = C.N.find(q => q.i === si);
  if (nn) {
    x.beginPath();
    x.arc(X(nn.p.z), Y(nn.p.x), 9, 0, 7);
    x.lineWidth = 3;
    x.stroke();
  }
  if (avR && grilleRestante && !pk_) {
    dessinerSurepaisseurs(v, grilleRestante.j);
    dessinerZoneRouge(v);
  }
  if (pk_) return dessinerDepartArrivee(v, Q, OP, avR && grilleRestante ? grilleRestante.j : null);
  if (
    entiere &&
    zoom.z === 1 &&
    donnees.cotes !== false &&
    partProfil === 1 &&
    !tousAngles &&
    !C.E.length &&
    C.raw.length &&
    C.raw.length === contourEntier().raw.length
  )
    dessinerCotes(v, C);
  if (C.pts.length) dessinerPoints(v, C.pts);
  if (tousAngles && onglet === 'profil') dessinerAngles(v);
  else {
    const pq = e && e.t === 'N' ? C.turn.filter(q => q.i === si && q.pq) : [];
    if (pq.length) {
      x.strokeStyle = ORANGE_CHOIX;
      x.lineWidth = 5;
      x.beginPath();
      [pq[0].p0, ...pq.flatMap(q => pointsDuSegment(q))].forEach((q, i) =>
        x[i ? 'lineTo' : 'moveTo'](X(q.z), Y(q.x)),
      );
      x.stroke();
    }
  }
  const gs_ = tousAngles ? null : gorgeChoisie();
  if (gs_) dessinerCoins(v, gs_);
  const p0 = { x: (piece.dep.x || 0) / 2, z: -(piece.dep.z || 0) };
  x.fillStyle = '#ff5a36';
  x.beginPath();
  x.arc(X(p0.z), Y(p0.x), 5, 0, 7);
  x.fill();
  if (C.prov && onglet === 'profil') {
    let yv = -1e9;
    for (const [i, z] of C.prov) {
      const q = C.raw.find(q => q.i === i);
      if (!q) continue;
      const t = texteZ(z) + ' provisoire';
      x.font = '700 14px system-ui';
      x.textAlign = 'center';
      const w = x.measureText(t).width + 12,
        cx = Math.max(w / 2 + 4, Math.min(r.width - w / 2 - 4, X(q.p1.z)));
      let cy = Math.max(70, Y(Math.max(q.p0.x, q.p1.x, B)) - 18);
      if (Math.abs(cy - yv) < 24) cy = yv + 24;
      yv = cy;
      x.strokeStyle = '#93a1b5';
      x.lineWidth = 1;
      x.setLineDash([3, 4]);
      x.beginPath();
      x.moveTo(X(q.p1.z), cy + 11);
      x.lineTo(X(q.p1.z), Y(q.p1.x));
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = '#fff0cc';
      x.fillRect(cx - w / 2, cy - 12, w, 23);
      x.fillStyle = '#6f4b00';
      x.fillText(t, cx, cy + 5);
    }
  }
  if (zoom.z > 1) {
    x.fillStyle = '#ffffffe6';
    x.fillRect(0, r.height - 30, r.width, 30);
  }
  x.fillStyle = '#33435a';
  x.font = '600 13px system-ui';
  x.textAlign = 'left';
  const q = C.raw[C.raw.length - 1],
    w = q ? q.p1 : p0,
    ss = e && segmentDe(si),
    h = ss ? ss.p1 : si < 0 ? p0 : w;
  x.fillText(
    onglet === 'ops'
      ? opOuverte
        ? estDerniereEtape()
          ? 'Après cette opération (gris : brut restant)'
          : 'Avant cette opération (gris : brut restant)'
        : piece.ops.length
          ? 'Gris : brut restant après toutes les opérations'
          : 'Gris : brut de départ'
      : `${ss || si < 0 ? 'Point' : C !== contour ? 'Fin affichée' : 'Fin du profil'} : X${nombreTexte(2 * h.x) || 0} (rayon ${nombreTexte(h.x) || 0})  Z${h.z < -1e-6 ? nombreTexte(h.z) : '0'}`,
    10,
    r.height - 10,
  );
}

let vuePoints = null;

// Départ (vert), arrivée (rouge) et parcours de l'opération.
function dessinerDepartArrivee(v, Q, o, J) {
  const { x, X, Y, r } = v,
    g = parcours && parcours.ops.find(q => q.o === o),
    int = OPERATIONS[o.k][2] === 'int',
    s = int ? -1 : 1;
  x.save();
  if (g) {
    const gg = Q.v[Q.a].g,
      far = q => q.n && Math.min(...q.n) > 3,
      dz = gg && (o.pa || o.pb) && far(Q.v[Q.a]) && far(Q.v[Q.b]) ? geometrieGorge(gg).u : { x: 0, z: 0 },
      tw = g.w || 0;
    let a = null;
    for (const m of g.M) {
      if (m.g === 'dw') continue;
      const p = { x: X(m.z + dz.z * tw), y: Y(m.x + dz.x * tw) };
      if (a && m.g !== 'tap') {
        x.strokeStyle = m.g ? '#e06c00' : '#6b7a90';
        x.lineWidth = m.g ? 1.4 : 1;
        x.setLineDash(m.g ? [] : [3, 4]);
        x.beginPath();
        x.moveTo(a.x, a.y);
        x.lineTo(p.x, p.y);
        x.stroke();
      }
      a = p;
    }
    x.setLineDash([]);
  }
  if (zonesRouges.length) {
    x.strokeStyle = '#ff3b30';
    x.lineWidth = Math.max(1.2, 0.1 * v.k + 0.6);
    x.beginPath();
    for (const q of zonesRouges) {
      x.moveTo(X(q.z), Y(q.a));
      x.lineTo(X(q.z), Y(q.b));
    }
    x.globalAlpha = 0.85;
    x.stroke();
    x.globalAlpha = 1;
  }
  x.strokeStyle = '#0b6cf0';
  x.lineWidth = 5;
  x.beginPath();
  const q0 = Math.min(Q.a, Q.b),
    q1 = Math.max(Q.a, Q.b);
  x.moveTo(X(Q.v[q0].z), Y(Q.v[q0].x));
  for (let i = q0; i < q1; i++) {
    const a = Q.v[i],
      b = Q.v[i + 1],
      e = (p, k) => Math.hypot(p.x - k.x, p.z - k.z) < 1e-6,
      t = contour.turn.find(t => (e(t.p0, a) && e(t.p1, b)) || (e(t.p0, b) && e(t.p1, a)));
    (t && t.t === 'a' ? pointsDuSegment(e(t.p0, a) ? t : inverserSegment(t)) : [b]).forEach(p =>
      x.lineTo(X(p.z), Y(p.x)),
    );
  }
  x.globalAlpha = 0.75;
  x.stroke();
  x.globalAlpha = 1;
  dessinerSurepaisseurs(v, J);
  Q.v.forEach((p, i) => {
    x.beginPath();
    x.arc(X(p.z), Y(p.x), p.res ? 7 : 5, 0, 7);
    x.fillStyle = p.res ? '#ffe600' : '#10222a';
    x.fill();
    x.lineWidth = 2;
    x.strokeStyle = p.res ? '#10222a' : '#f2f7f9';
    x.stroke();
  });
  const w = (p, c, dir, into, on, l) => {
    const px = X(p.z),
      py = Y(p.x),
      e = vecteurSens(o, p, into ? 'a' : 'b', dir, Q.gl),
      dx = e.z,
      dy = -e.x,
      A = { x: px + dx * 56, y: py + dy * 56 },
      B = { x: px + dx * 15, y: py + dy * 15 },
      f = into ? A : B,
      t = into ? B : A,
      an = Math.atan2(t.y - f.y, t.x - f.x);
    x.strokeStyle = x.fillStyle = c;
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(f.x, f.y);
    x.lineTo(t.x - 9 * Math.cos(an), t.y - 9 * Math.sin(an));
    x.stroke();
    x.beginPath();
    x.moveTo(t.x, t.y);
    for (const q of [0.5, -0.5]) x.lineTo(t.x - 16 * Math.cos(an + q), t.y - 16 * Math.sin(an + q));
    x.fill();
    x.beginPath();
    x.arc(px, py, on ? 13 : 10, 0, 7);
    x.fill();
    x.lineWidth = 3;
    x.strokeStyle = on ? '#fff' : '#10222a';
    x.stroke();
    x.fillStyle = '#10222a';
    x.font = '800 13px system-ui';
    x.textAlign = 'center';
    x.fillText(l, px, py + 5);
    if (!into) {
      const e = nombreTexte(o.c && o.c.rs > 0 ? o.c.rs : 0.2),
        q = { x: px + dx * 74, y: py + dy * 70 };
      x.font = '700 14px system-ui';
      const tw = x.measureText(e).width + 10;
      q.x = Math.max(tw / 2 + 2, Math.min(r.width - tw / 2 - 2, q.x));
      x.fillStyle = c;
      x.fillRect(q.x - tw / 2, q.y - 11, tw, 21);
      x.fillStyle = '#10222a';
      x.fillText(e, q.x, q.y + 5);
    }
  };
  const pp = (g && g.pts) || {},
    L = [
      [pp.a && pp.a.dep ? pp.a : Q.v[Q.a], '#35c46a', pp.da || o.da || 'h', 1, curseurActif === 'a', 'D'],
      [Q.v[Q.b], '#ff7a5c', pp.db || o.db || 'h', 0, curseurActif === 'b', 'A'],
    ];
  if (curseurActif === 'a') L.reverse();
  L.forEach(q => w(...q));
  x.restore();
  x.fillStyle = '#ffffffe6';
  x.fillRect(0, r.height - 28, r.width, 28);
  x.fillStyle = '#33435a';
  x.font = '600 13px system-ui';
  x.textAlign = 'left';
  x.fillText('Avant cette opération   D : départ   A : arrivée', 10, r.height - 8);
}

// Déplace le départ ou l'arrivée sur le point i.
function deplacerCurseur(i) {
  const { Q, OP } = vuePoints,
    n = Q.v.length,
    me = curseurActif === 'a' ? Q.a : Q.b,
    ot = curseurActif === 'a' ? Q.b : Q.a,
    d = Math.sign(i - me) || 1;
  if (i === ot) i += d;
  if (i < 0 || i >= n || i === me) return;
  if (Q.gl && (curseurActif === 'a' ? i < ot : i > ot)) return;
  const dA = Q.gl ? n - 1 : 0,
    dB = Q.gl ? 0 : n - 1;
  const av = Math.sign(ot - me),
    ap = Math.sign(ot - i);
  if (curseurActif === 'a') {
    OP.pa = i !== dA ? Q.v[i].k : null;
    if (!Q.gl) OP.da = null;
  } else {
    OP.pb = i !== dB ? Q.v[i].k : null;
    if (!Q.gl) OP.db = null;
  }
  if (av !== ap && !Q.gl) OP.da = OP.db = null;
  recalculerLeger();
  afficherMessages();
  afficherPage();
}

const positionDoigt = e => {
  const r = $('#cv').getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
const distanceAuPoint = (p, q) => Math.hypot(vuePoints.X(q.z) - p.x, vuePoints.Y(q.x) - p.y);
const pointLePlusProche = p => {
  let m = 1e9,
    k = 0;
  vuePoints.Q.v.forEach((q, i) => {
    const d = distanceAuPoint(p, q);
    if (d < m) {
      m = d;
      k = i;
    }
  });
  return { k, m };
};

// Doigts posés sur le dessin.
const doigts = new Map();
let geste = null;
const coinSousLeDoigt = p => {
  let b = null;
  if (onglet === 'profil')
    for (const g of contourVisible().GV)
      for (let n = 1; n < 5; n++) {
        const c = coinDeGorge(g, n),
          d = Math.hypot(zoom.v.X(c.z) - p.x, zoom.v.Y(c.x) - p.y);
        if (d < 30 && (!b || d < b.d)) b = { d, g, n };
      }
  return b;
};

const finDuGeste = e => {
  if (!doigts.delete(e.pointerId)) return;
  const g = geste;
  if (doigts.size) {
    geste = { t: 'rien' };
    return;
  }
  geste = null;
  if (!g || g.t !== 'tap' || e.type === 'pointercancel') return;
  if (vuePoints) {
    if (g.cur) {
      if (curseurActif !== g.cur) {
        curseurActif = g.cur;
        afficherPage();
      }
    } else {
      const n = pointLePlusProche(g.p);
      if (n.m < 44) deplacerCurseur(n.k);
    }
  } else if (onglet === 'profil' && tousAngles) {
    if (!contour.E.length) {
      let b = null;
      for (const q of calculerAngles().L) {
        const d = Math.hypot(zoom.v.X(q.p.z) - g.p.x, zoom.v.Y(q.p.x) - g.p.y);
        if (d < 28 && (!b || d < b.d)) b = { d, q };
      }
      if (b) {
        tousAngles.ex.has(b.q.id) ? tousAngles.ex.delete(b.q.id) : tousAngles.ex.add(b.q.id);
        afficherPage();
      }
    }
  } else if (onglet === 'profil' && piece.el[elementChoisi - 1] && piece.el[elementChoisi - 1].t === 'P') {
    const v = zoom.v,
      m = { x: v.X(0) - v.X(-1), o: v.X(0) },
      p = { z: (g.p.x - m.o) / m.x, x: (v.Y(0) - g.p.y) / v.k };
    let b = null;
    for (const s of contourVisible().raw) {
      if (s.t !== 'l') continue;
      const d = soustraire(s.p1, s.p0),
        t = Math.max(0, Math.min(1, produitScalaire(soustraire(p, s.p0), d) / produitScalaire(d, d))),
        w = longueur(soustraire(ajouter(s.p0, d, t), p)) * v.k;
      if (w < 30 && (!b || w < b.w)) b = { w, s };
    }
    if (b) {
      memoriser();
      const e = piece.el[elementChoisi - 1],
        id = piece.el[b.s.i].id;
      if (flecheDuPoint(elementChoisi - 1) !== b.s.i) {
        piece.el.splice(elementChoisi - 1, 1);
        const j = piece.el.findIndex(q => q.id === id);
        piece.el.splice(j + 1, 0, e);
        elementChoisi = j + 2;
        contour = construireContour(piece);
      }
      poserPoint(
        elementChoisi - 1,
        piece.el.findIndex(q => q.id === id),
        p,
      );
      toutAfficher();
    }
  } else if (onglet === 'profil') {
    const c = coinSousLeDoigt(g.p);
    if (c) {
      elementChoisi = c.g.i + 1;
      angleGorge = c.n;
      afficherPage();
    }
  }
};

// Mouvement en cours, coupé là où en est la lecture.
const mouvementCourant = () => {
  const q = fraction > 0 && controle.mv[rangMouvement];
  if (q) {
    const b = ajouter(q.a, soustraire(q.b, q.a), fraction),
      s = parcours.ops[q.n].sh;
    return { ...q, b, x1: b.x - s.cx, z1: b.z - s.cz, part: 1 };
  }
  return rangMouvement ? controle.mv[rangMouvement - 1] : null;
};

// Onglet Simulation : brut, outil et trajets.
function dessinerSimulation() {
  vuePoints = null;
  let v = calculerVue(0);
  if (zoom.z > 1 && (rangMouvement || fraction) && enLecture) {
    const m = mouvementCourant(),
      a = v.X(m.z1),
      b = v.Y(m.x1),
      w = v.r.width,
      h = v.r.height;
    if (a < w * 0.12 || a > w * 0.88 || b < h * 0.2 || b > h * 0.85) {
      zoomerSur({ x: Math.min(m.x1, piece.brut.d / 2 + 3), z: Math.min(m.z1, 5) }, zoom.z);
      v = calculerVue(0);
    }
  }
  $('#cv').style.touchAction = zoom.z > 1 ? 'none' : 'pan-y';
  fondQuadrille(v);
  const { x, X, Y, R, k } = v,
    so = piece.brut.sortie;
  x.fillStyle = '#8b97a8';
  x.fillRect(X(-so) - 3000, Y(piece.brut.d / 2), 3000, piece.brut.d * k);
  x.fillStyle = '#657286';
  x.fillRect(X(-so) - 3000, Y(piece.brut.d / 2 + 2.5), 3000, 2.5 * k);
  x.fillRect(X(-so) - 3000, Y(-piece.brut.d / 2), 3000, 2.5 * k);
  const mc = mouvementCourant(),
    S = grilleAu(rangMouvement, mc && mc.part ? fraction : 0),
    q = peindreGrille(S),
    x0 = X(S.top - q.w),
    w = q.w * k,
    h = q.h * k;
  x.imageSmoothingEnabled = zoom.z < 4;
  x.drawImage(imageMatiere, x0, Y(0) - h, w, h);
  x.save();
  x.translate(0, Y(0));
  x.scale(1, -1);
  x.drawImage(imageMatiere, x0, -h, w, h);
  x.restore();
  x.strokeStyle = '#93a1b5';
  x.setLineDash([14, 4, 3, 4]);
  x.beginPath();
  x.moveTo(0, Y(0));
  x.lineTo(v.r.width, Y(0));
  x.stroke();
  x.setLineDash([]);
  const F = contour.full;
  x.strokeStyle = '#1c6b3c';
  x.lineWidth = 1.2;
  x.beginPath();
  F.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.z), Y(p.x)));
  x.stroke();
  if (!mc) return;
  if (controle.peau) dessinerSurepaisseurs(v, controle.peau.bandes(rangMouvement, mc.part ? mc : null));
  const m = mc,
    o = parcours.ops[m.n];
  for (let i = m.part ? rangMouvement : rangMouvement - 1; i >= 0 && controle.mv[i].n === m.n; i--) {
    const c = m.part && i === rangMouvement ? m : controle.mv[i],
      rp = c.k === 'rap';
    x.strokeStyle = rp ? '#6b7a90aa' : COULEURS_OUTILS[o.t.k];
    x.lineWidth = rp ? 1 : 1.5;
    x.setLineDash(rp ? [3, 4] : []);
    x.beginPath();
    x.moveTo(X(c.a.z - o.sh.cz), Y(c.a.x - o.sh.cx));
    x.lineTo(X(c.b.z - o.sh.cz), Y(c.b.x - o.sh.cx));
    x.stroke();
  }
  x.setLineDash([]);
  x.fillStyle = '#f6bf3bee';
  x.strokeStyle = '#6b4700';
  x.lineWidth = 1;
  const H = o.sh.drill
    ? [
        ...o.sh.pts.slice(0, 3),
        { x: o.t.dia / 2, z: 60 },
        { x: -o.t.dia / 2, z: 60 },
        { x: -o.sh.pts[1].x, z: o.sh.pts[1].z },
      ]
    : o.sh.pts;
  x.beginPath();
  H.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p.z + m.b.z), Y(p.x + m.b.x)));
  x.closePath();
  x.fill();
  x.stroke();
}

// lecture : l'outil avance a vitesse constante a l'ecran, rapides 4 fois plus vite
let fraction = 0;
let instantPrecedent = 0;
let longueurTrajet = null;
const VITESSES = [0.25, 0.5, 1, 2, 5];

// Durée relative d'un mouvement à l'écran (rapides 4 fois plus vite).
const poidsMouvement = m => Math.max(1e-4, longueur(soustraire(m.b, m.a))) * (m.k === 'rap' ? 0.25 : 1);
function lancerLecture() {
  instantPrecedent = 0;
  requestAnimationFrame(avancerLecture);
}

// Une image de la lecture.
function avancerLecture(t) {
  if (!enLecture || !controle || onglet !== 'sim') return;
  if (rangMouvement >= controle.mv.length) fraction = 0;
  if (!longueurTrajet || longueurTrajet.V !== controle)
    longueurTrajet = { V: controle, L: controle.mv.reduce((a, m) => a + poidsMouvement(m), 0) };
  const dt = instantPrecedent ? Math.min(0.1, (t - instantPrecedent) / 1000) : 0;
  instantPrecedent = t;
  let d = ((dt * longueurTrajet.L) / 24) * (donnees.vit || 1);
  while (rangMouvement < controle.mv.length) {
    const r = poidsMouvement(controle.mv[rangMouvement]) * (1 - fraction);
    if (d < r) {
      fraction += d / poidsMouvement(controle.mv[rangMouvement]);
      break;
    }
    d -= r;
    fraction = 0;
    rangMouvement++;
  }
  if (rangMouvement >= controle.mv.length) {
    enLecture = false;
    fraction = 0;
  }
  dessiner();
  afficherAvancement();
  if (enLecture) requestAnimationFrame(avancerLecture);
}

// Copie dans le presse-papiers.
function copierTexte(t, b) {
  const done = o => {
      b.textContent = o ? 'Code copié' : 'Copie refusée : sélectionne le texte';
      setTimeout(() => {
        if (b.isConnected) b.textContent = 'Copier le code';
      }, 2000);
    },
    old = () => {
      const a = document.createElement('textarea');
      a.value = t;
      document.body.append(a);
      a.select();
      let o = false;
      try {
        o = document.execCommand('copy');
      } catch (e) {}
      a.remove();
      done(o);
    };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => done(true), old);
  else old();
}

// Enregistre un fichier texte.
function telecharger(n, t) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' }));
  a.download = n;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
