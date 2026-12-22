// Tour Express - Cotation, échelle du dessin et schéma du brut
//
// Le dessin coté de l'onglet Profil (cotes posées automatiquement), le quadrillage,
// le calcul de l'échelle, et le schéma de l'onglet Brut.

const BLEU_COTE = '#1d4ed8';

// Le contour complet, même quand l'onglet Profil n'en montre qu'une partie.
const contourEntier = () => contour;

// Onglets où le dessin est affiché. Brut, Outils, Code et la liste des usinages prennent tout l'écran.
const dessinVisible = () =>
  onglet === 'profil' || (onglet === 'sim' && !!controle) || (onglet === 'ops' && (!!opOuverte || !!zoneRouge));

// Échelle de base, avant la loupe.
// mode : 2 = pièce entière cotée (Profil), 1 = demi-pièce (Usinage), 0 = simulation.
// cadrer : liste de points à montrer en gros (réglage du départ et de l'arrivée).
function vueDeBase(mode, cadrer) {
  const canevas = $('#cv'),
    r = canevas.getBoundingClientRect(),
    densite = devicePixelRatio || 1;
  canevas.width = r.width * densite;
  canevas.height = r.height * densite;
  const x = canevas.getContext('2d');
  x.scale(densite, densite);
  const B = piece.brut.d > 0 ? piece.brut.d / 2 : 25, // rayon du brut
    points = contour.full,
    R = Math.max(B, ...points.map(p => p.x)),
    sur = piece.brut.sur || 0;

  if (cadrer) {
    const zs = cadrer.map(p => p.z),
      xs = cadrer.map(p => p.x),
      z0 = Math.min(...zs),
      z1 = Math.max(...zs),
      x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      marge = 64,
      k = Math.min((r.width - 2 * marge) / Math.max(z1 - z0, 3), (r.height - 2 * marge) / Math.max(x1 - x0, 3), 60),
      ox = r.width / 2 - (k * (z0 + z1)) / 2,
      oy = r.height / 2 + (k * (x0 + x1)) / 2;
    return { x, r, k, B, R, sur, L: 0, X: z => ox + z * k, Y: v => oy - v * k, oy };
  }

  const L = mode
      ? Math.max(12, piece.dep.z || 0, ...piece.el.map(e => e.z || 0), ...points.map(p => -p.z)) * 1.03 + 1
      : (piece.brut.sortie > 0 ? piece.brut.sortie : 100) + 6,
    devant = mode === 2 ? sur + 1 : Math.max(3, L * 0.08) + sur;
  if (mode === 2) {
    // place pour les cotes : à gauche le Ø maxi, en haut la longueur (sous les boutons), en bas la chaîne et la ligne de texte
    const gauche = 40,
      droite = 18,
      haut = 74,
      bas = 58,
      k = Math.min((r.width - gauche - droite) / (L + devant), (r.height - haut - bas) / (2 * R)),
      ox = gauche + (r.width - gauche - droite - k * (L + devant)) / 2 + k * L,
      oy = haut + (r.height - haut - bas) / 2;
    return { x, r, k, B, R, sur, L, X: z => ox + z * k, Y: v => oy - v * k, oy };
  }
  const k = Math.min((r.width - 24) / (L + devant), mode ? (r.height - 62) / R : (r.height - 18) / (2 * R + 5)),
    ox = (r.width - k * (devant - L)) / 2,
    oy = mode ? r.height - 34 : r.height / 2;
  return { x, r, k, B, R, sur, L, X: z => ox + z * k, Y: v => oy - v * k, oy };
}

// Papier quadrillé : un carreau = 1, 5, 10 ou 50 mm selon l'échelle.
function fondQuadrille(v) {
  const { x, r } = v,
    pas = [1, 5, 10, 50, 100].find(p => p * v.k >= 14) || 100;
  x.fillStyle = '#fafcff';
  x.fillRect(0, 0, r.width, r.height);
  x.strokeStyle = '#e6edf7';
  x.lineWidth = 1;
  x.beginPath();
  const e = pas * v.k;
  for (let a = ((v.X(0) % e) + e) % e; a < r.width; a += e) {
    x.moveTo(a, 0);
    x.lineTo(a, r.height);
  }
  for (let b = ((v.Y(0) % e) + e) % e; b < r.height; b += e) {
    x.moveTo(0, b);
    x.lineTo(r.width, b);
  }
  x.stroke();
}

// Traits verticaux de la pièce vue de l'extérieur, à chaque changement de diamètre.
function traitsEpaulements(v, C) {
  if (!C.raw.length || C.prov) return;
  const { x, X, Y } = v;
  x.strokeStyle = '#0b4fc4';
  x.lineWidth = 1;
  x.beginPath();
  C.turn.forEach((s, k) => {
    if (coteDuSegment(C, s) !== 'ext') return;
    const avant = C.turn[k - 1],
      bas = p => (C.full.some(q => q.z < -0.001) && C.raw[0].p0.z < -0.001 ? rayonAlesageA(C, p.z) : 0);
    if (avant && Math.abs(produitVectoriel(directionAuBout(avant, 1), directionAuBout(s, 0))) > 0.05) {
      const p = s.p0,
        b = bas(p);
      for (const m of [1, -1]) {
        x.moveTo(X(p.z), Y(m * p.x));
        x.lineTo(X(p.z), Y(m * b));
      }
    }
  });
  x.globalAlpha = 0.35;
  x.stroke();
  x.globalAlpha = 1;
}

// Rayon de l'alésage à un Z donné (0 si la pièce est pleine à cet endroit).
function rayonAlesageA(C, z) {
  let rayon = 0;
  C.raw.forEach((s, k) => {
    if (C.side(k) !== 'int') return;
    if (z >= Math.min(s.p0.z, s.p1.z) - 1e-6 && z <= Math.max(s.p0.z, s.p1.z) + 1e-6)
      rayon = Math.max(rayon, s.p0.x, s.p1.x);
  });
  return rayon;
}

// Portées cylindriques d'un côté (« ext » ou « int »), les morceaux de même Ø qui se suivent étant réunis.
function porteesCylindriques(C, cote) {
  const L = [];
  C.raw.forEach((s, k) => {
    if (s.t !== 'l' || C.side(k) !== cote || Math.abs(s.p0.x - s.p1.x) > 1e-6) return;
    const z0 = Math.min(s.p0.z, s.p1.z),
      z1 = Math.max(s.p0.z, s.p1.z),
      d = L[L.length - 1];
    if (d && Math.abs(d.x - s.p0.x) < 1e-6 && (Math.abs(d.z0 - z1) < 1e-6 || Math.abs(d.z1 - z0) < 1e-6)) {
      d.z0 = Math.min(d.z0, z0);
      d.z1 = Math.max(d.z1, z1);
    } else L.push({ x: s.p0.x, z0, z1 });
  });
  return L;
}

// Cotes automatiques : longueur totale, chaîne des longueurs, diamètres, chanfreins et rayons.
function dessinerCotes(v, C) {
  const { x, X, Y, k } = v,
    ext = porteesCylindriques(C, 'ext'),
    int = porteesCylindriques(C, 'int'),
    segsExt = C.raw.filter((s, i) => C.side(i) !== 'int');
  if (!segsExt.length) return;
  const zs = segsExt.flatMap(s => [s.p0.z, s.p1.z]),
    zMin = Math.min(...zs),
    zMax = Math.max(...zs),
    rMax = Math.max(...segsExt.flatMap(s => [s.p0.x, s.p1.x]));
  if (zMax - zMin < 0.01) return;
  const zGauche = Math.min(...C.raw.flatMap(s => [s.p0.z, s.p1.z])), // l'alésage peut aller plus loin que l'extérieur
    cote = L => nombreTexte(Math.round(L * 100) / 100),
    rDessin = Math.max(rMax, v.B),
    occupe = []; // rectangles déjà pris par un texte
  const libre = (cx, cy, w, h) => {
    const q = { a: cx - w / 2 - 2, b: cx + w / 2 + 2, c: cy - h / 2 - 1, d: cy + h / 2 + 1 };
    if (q.a < 0 || q.b > v.r.width || occupe.some(o => q.a < o.b && q.b > o.a && q.c < o.d && q.d > o.c)) return false;
    occupe.push(q);
    return true;
  };
  x.save();
  x.strokeStyle = x.fillStyle = BLEU_COTE;
  x.lineWidth = 1;
  x.font = '600 12px system-ui';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const largeur = t => x.measureText(t).width;
  const trait = (a, b, c, d) => {
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(c, d);
    x.stroke();
  };
  const pointe = (a, b, angle) => {
    x.beginPath();
    x.moveTo(a, b);
    for (const s of [0.35, -0.35]) x.lineTo(a - 7 * Math.cos(angle + s), b - 7 * Math.sin(angle + s));
    x.fill();
  };
  const texte = (t, a, b, vertical, fond = '#fafcff') => {
    x.save();
    x.translate(a, b);
    if (vertical) x.rotate(-Math.PI / 2);
    x.lineWidth = 4;
    x.strokeStyle = fond;
    x.lineJoin = 'round';
    x.strokeText(t, 0, 0);
    x.fillText(t, 0, 0);
    x.restore();
  };

  // longueur totale, au-dessus
  const yHaut = Y(rDessin) - 18;
  trait(X(zMin), yHaut, X(zMax), yHaut);
  pointe(X(zMin), yHaut, Math.PI);
  pointe(X(zMax), yHaut, 0);
  trait(X(zMin), yHaut - 5, X(zMin), Y(rDessin) - 3);
  trait(X(zMax), yHaut - 5, X(zMax), Y(rDessin) - 3);
  texte(cote(zMax - zMin), (X(zMin) + X(zMax)) / 2, yHaut);
  libre((X(zMin) + X(zMax)) / 2, yHaut, X(zMax) - X(zMin), 14);

  // chaîne des longueurs, en dessous : une borne à chaque épaulement
  const bornes = [...new Set([zMin, zMax, ...ext.flatMap(q => [q.z0, q.z1])].map(z => Math.round(z * 1000) / 1000))].sort((a, b) => a - b),
    yBas = Y(-rDessin) + 18;
  if (bornes.length > 2)
    bornes.forEach((z, i) => {
      trait(X(z), Y(-rDessin) + 3, X(z), yBas + 5);
      if (!i) return;
      const a = X(bornes[i - 1]),
        b = X(z),
        t = cote(z - bornes[i - 1]);
      trait(a, yBas, b, yBas);
      if (b - a > 16) {
        pointe(a, yBas, Math.PI);
        pointe(b, yBas, 0);
      }
      if (b - a > largeur(t) + 4) texte(t, (a + b) / 2, yBas + 1);
    });

  // Ø maxi, à gauche
  const xg = X(zGauche) - 20;
  trait(xg, Y(rMax), xg, Y(-rMax));
  pointe(xg, Y(rMax), -Math.PI / 2);
  pointe(xg, Y(-rMax), Math.PI / 2);
  trait(xg - 4, Y(rMax), X(zMin) - 3, Y(rMax));
  trait(xg - 4, Y(-rMax), X(zMin) - 3, Y(-rMax));
  texte('Ø' + nombreTexte(2 * rMax), xg, Y(0), true);

  // Ø de chaque portée : en travers si la pièce est pleine à cet endroit, sinon juste sous la surface
  for (const q of ext) {
    const a = (X(q.z0) + X(q.z1)) / 2,
      t = 'Ø' + nombreTexte(2 * q.x),
      l = X(q.z1) - X(q.z0),
      h = 2 * q.x * k;
    if (Math.abs(q.x - rMax) < 1e-6 && ext.length > 1) continue; // déjà coté à gauche
    if (!int.length) {
      if (l < 18 || h < largeur(t) + 20 || !libre(a, Y(0), 14, largeur(t))) continue;
      trait(a, Y(q.x), a, Y(-q.x));
      pointe(a, Y(q.x), -Math.PI / 2);
      pointe(a, Y(-q.x), Math.PI / 2);
      texte(t, a, Y(0), true, '#dcebfd');
    } else if (l > largeur(t) + 4 && libre(a, Y(q.x) + 10, largeur(t), 13)) texte(t, a, Y(q.x) + 10, false, '#dcebfd');
  }
  for (const q of int) {
    const a = (X(q.z0) + X(q.z1)) / 2,
      t = 'Ø' + nombreTexte(2 * q.x),
      l = X(q.z1) - X(q.z0);
    if (l < 18 || 2 * q.x * k < largeur(t) + 16 || !libre(a, Y(0), 14, largeur(t))) continue;
    trait(a, Y(q.x), a, Y(-q.x));
    pointe(a, Y(q.x), -Math.PI / 2);
    pointe(a, Y(-q.x), Math.PI / 2);
    texte(t, a, Y(0), true);
  }

  // chanfreins et rayons de l'extérieur, avec un petit renvoi
  x.font = '600 11px system-ui';
  for (const s of C.turn) {
    const e = piece.el[s.i];
    if (!e || !'CR'.includes(e.t) || coteDuSegment(C, s) === 'int') continue;
    const t = e.t + nombreTexte(e.v),
      px = X((s.p0.z + s.p1.z) / 2),
      py = Y((s.p0.x + s.p1.x) / 2);
    for (const [dx, dy] of [[14, -14], [-14, -14], [20, -24], [-20, -24]]) {
      const w = largeur(t),
        cx = px + dx + Math.sign(dx) * (w / 2);
      if (py + dy < yHaut + 12 || !libre(cx, py + dy, w, 12)) continue;
      trait(px, py, px + dx, py + dy);
      texte(t, cx + Math.sign(dx) * 2, py + dy);
      break;
    }
  }
  x.restore();
}

// Schéma du brut (onglet Brut) : mors, barre, pièce finie dedans, cotes principales.
function schemaBrut() {
  const b = piece.brut,
    d = b.d > 0 ? b.d : 50,
    sortie = b.sortie > 0 ? b.sortie : 60,
    sur = b.sur > 0 ? b.sur : 0,
    W = 360,
    H = 210,
    xMors = 74,
    k = Math.min((W - xMors - 74) / (sortie + sur), 112 / d),
    h = (d * k) / 2,
    cy = 104,
    x0 = xMors + sortie * k, // Z0
    x1 = x0 + sur * k, // face du brut
    rx = Math.min(13, h * 0.3),
    c = BLEU_COTE;
  const fleches = (xa, ya, xb, yb) =>
    `<path d="M${xa} ${ya}L${xb} ${yb}" stroke="${c}" marker-start="url(#fl)" marker-end="url(#fl)"/>`;
  const F = contour.full;
  const profil = F.length > 1 && !contour.E.length
    ? [1, -1].map(m => `<path d="${F.map((p, i) => (i ? 'L' : 'M') + (x0 + p.z * k).toFixed(1) + ' ' + (cy - m * p.x * k).toFixed(1)).join('')}" fill="none" stroke="#0b6cf0" stroke-width="1.4" stroke-dasharray="5 3"/>`).join('')
    : '';
  const trou = b.d0 > 0 ? (b.d0 * k) / 2 : 0;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Schéma du brut dans le mandrin">
<defs><linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f9bab"/><stop offset=".3" stop-color="#eef2f7"/><stop offset=".62" stop-color="#b3bdca"/><stop offset="1" stop-color="#76828f"/></linearGradient>
<marker id="fl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 1.5L10 5 0 8.5z" fill="${c}"/></marker></defs>
<rect x="14" y="${cy - h}" width="${x1 - 14}" height="${2 * h}" fill="url(#metal)"/>
<rect x="8" y="${cy - h - 26}" width="${xMors - 8}" height="26" rx="3" fill="#5b6779"/><rect x="8" y="${cy + h}" width="${xMors - 8}" height="26" rx="3" fill="#5b6779"/>
<ellipse cx="${x1}" cy="${cy}" rx="${rx}" ry="${h}" fill="#dfe5ec" stroke="#76828f"/>
${trou ? `<ellipse cx="${x1}" cy="${cy}" rx="${(rx * trou) / h}" ry="${trou}" fill="#4a5564"/><path d="M14 ${cy - trou}H${x1}M14 ${cy + trou}H${x1}" stroke="#4a5564" stroke-dasharray="6 4"/>` : ''}
${sur ? `<rect x="${x0}" y="${cy - h}" width="${Math.max(1.5, x1 - x0)}" height="${2 * h}" fill="#f07c0077"/>` : ''}
<path d="M4 ${cy}H${W - 30}" stroke="#64748b" stroke-dasharray="12 4 3 4"/>${profil}
<g fill="none" stroke="${c}"><path d="M${x1 + 4} ${cy - h}H${W - 34}M${x1 + 4} ${cy + h}H${W - 34}M${xMors} ${cy + h + 28}V${H - 8}M${x0} ${cy + h + 4}V${H - 8}"/></g>
${fleches(W - 40, cy - h, W - 40, cy + h)}${fleches(xMors, H - 14, x0, H - 14)}
<g font-family="system-ui" font-size="13" font-weight="600" fill="${c}" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="5" stroke-linejoin="round">
<text x="${W - 40}" y="${cy + 5}" transform="rotate(-90 ${W - 40} ${cy})">Ø${b.d > 0 ? nombreTexte(b.d) : '?'}</text>
<text x="${(xMors + x0) / 2}" y="${H - 10}">sortie ${b.sortie > 0 ? nombreTexte(b.sortie) : '?'}</text>
<text x="${x0}" y="${Math.max(12, cy - h - 8)}">Z0${sur ? ' (+' + nombreTexte(sur) + ')' : ''}</text></g></svg>`;
}

// Ce que le schéma apprend : matière à enlever sur le Ø, et contrôle de la longueur de barre.
function infosBrut() {
  const b = piece.brut,
    L = [],
    rMax = contour.turn.length ? Math.max(...contour.full.map(p => p.x)) : 0;
  if (rMax && b.d > 0) {
    const reste = b.d - 2 * rMax;
    L.push(
      reste < -1e-6
        ? `<p class="mal">La pièce fait Ø${nombreTexte(2 * rMax)} : le brut est trop petit.</p>`
        : `<p>Surépaisseur sur le plus gros Ø : <b>${nombreTexte(reste)} mm</b></p>`,
    );
  }
  if (b.lg > 0 && b.sortie > 0 && b.lg <= b.sortie + (b.sur || 0))
    L.push(`<p class="mal">La barre (${nombreTexte(b.lg)} mm) est trop courte : rien ne reste dans le mandrin.</p>`);
  else if (b.lg > 0 && b.sortie > 0)
    L.push(`<p>Serrage dans le mandrin : <b>${nombreTexte(b.lg - b.sortie - (b.sur || 0))} mm</b></p>`);
  return L.join('');
}
// Ce que donne la rallonge : jusqu'où les outils de tournage descendent.
function infosBout() {
  const F = contour.turn,
    fin = F.length ? Math.min(...F.map(s => Math.min(s.p0.z, s.p1.z))) : null,
    v = piece.brut.rallonge;
  return fin !== null && v > 0
    ? `<p class="hint">La pièce finit à Z${nombreTexte(fin)}, le Ø extérieur est tourné jusqu'à <b>Z${nombreTexte(Math.round((fin - v) * 1000) / 1000)}</b>.</p>`
    : `<p class="hint">Vide : l'appli compte la largeur de l'outil à tronçonner plus 1 mm.</p>`;
}
function majBrut() {
  const f = $('#infosBout');
  if (f) f.innerHTML = infosBout();
  const s = $('#schema');
  if (s) s.innerHTML = schemaBrut();
  const i = $('#infosBrut');
  if (i) i.innerHTML = infosBrut();
}
