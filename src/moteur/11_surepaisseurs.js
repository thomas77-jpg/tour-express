// Tour Express - Surépaisseurs restantes
//
// Épaisseur exacte de matière laissée sur le profil, calculée avec la forme de l'outil
// (plus précis que la grille de la simulation). Sert au trait jaune et aux alertes.

// Distance de p, dans la direction n, jusqu'à l'entrée dans le polygone convexe (null si plus loin que M).
function distanceEntree(enveloppe, point, sens, distanceMaxi) {
  // distance de p, dans le sens n, jusqu'a l'entree dans le polygone convexe H (null si > M)
  let a = 0,
    b = distanceMaxi;
  const c = enveloppe.length;
  for (let k = 0; k < c; k++) {
    const q = enveloppe[k],
      e = soustraire(enveloppe[(k + 1) % c], q),
      w = produitVectoriel(e, soustraire(point, q)),
      d = produitVectoriel(e, sens);
    if (Math.abs(d) < 1e-9) {
      if (w < 1e-6) return null;
      continue;
    }
    const t = -w / d;
    if (d > 0) {
      if (t > a) a = t;
    } else if (t < b) b = t;
    if (a > b + 1e-9) return null;
  }
  return a;
}

// Découpe le profil en petits morceaux et mesure, après chaque déplacement, l'épaisseur
// de matière restante au-dessus de chacun. Sert au trait jaune et aux alertes de matière oubliée.
function surepaisseurs(piece, parcours, mouvements) {
  const contour = parcours.C,
    tournage = contour.turn,
    segsResolus = contour.raw,
    rayonBrut = piece.brut.d / 2,
    rayonPercage = (piece.brut.d0 || 0) / 2,
    surFace = piece.brut.sur || 0,
    limites = [];
  parcours.ops.forEach((o, j) => {
    if (o.kind === 'rext' || o.kind === 'rint' || o.kind === 'face')
      limites.push({
        j,
        sd: o.kind === 'face' ? 'face' : OPERATIONS[o.kind][2],
        x: o.kind === 'face' ? 0 : (o.c.fx || 0) / 2,
        z: o.c.fz || 0,
      });
    else if (GORGES[o.kind] && o.o.tr === 'eb')
      limites.push({ j, sd: 'G' + GORGES[o.kind], x: Math.max(0, o.c.sf || 0), z: Math.max(0, o.c.sb || 0) });
  });
  if (!tournage.length) return null;
  const longueurTotale = tournage.reduce(
      (a, s) =>
        a +
        (s.t === 'l'
          ? longueur(soustraire(s.p1, s.p0))
          : Math.abs(balayageArc(s)) * longueur(soustraire(s.p0, s.c))),
      0,
    ),
    pas = Math.max(0.1, Math.min(0.4, longueurTotale / 900)),
    morceaux = [],
    rayonFinition = Math.max(
      0,
      ...parcours.ops.filter(o => o.kind === 'fext' || o.kind === 'fint').map(o => o.t.r || 0),
    );
    // angle rentrant vif : le rayon de bec y laisse toujours un conge, ce n'est pas un oubli
  const conge = (d, q) => {
    const w = Math.PI - Math.abs(Math.asin(Math.min(1, Math.abs(q)))),
      D = rayonFinition / Math.tan(w / 2);
    return d < D
      ? rayonFinition - Math.sqrt(Math.max(0, rayonFinition * rayonFinition - (D - d) ** 2)) + 0.03
      : 0;
  };
  const dernier = tournage[tournage.length - 1],
    chute =
      !parcours.tronc &&
      tournage.length > 1 &&
      coteDuSegment(contour, dernier) === 'ext' &&
      dernier.t === 'l' &&
      Math.abs(dernier.p0.z - dernier.p1.z) < 1e-6 &&
      dernier.p1.x < dernier.p0.x - 0.01
        ? dernier
        : null;
  tournage.forEach((s, q) => {
    const sd = coteDuSegment(contour, s),
      pr = tournage[q - 1],
      nx = tournage[q + 1] === chute ? null : tournage[q + 1],
      c0 = pr ? -produitVectoriel(directionAuBout(pr, 1), directionAuBout(s, 0)) : sd === 'int' ? 1 : 0,
      c1 = nx
        ? -produitVectoriel(directionAuBout(s, 1), directionAuBout(nx, 0))
        : sd === 'ext' && !parcours.tronc
          ? 1
          : 0,
      pts = [s.p0, ...pointsDuSegment(s)];
    const gs = contour.G.filter(g => segsResolus[g.k].i === s.i),
      ns = contour.N.filter(n => segsResolus[n.a].i === s.i || segsResolus[n.k].i === s.i);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        L = longueur(soustraire(b, a)),
        d = unitaire(soustraire(b, a)),
        m = Math.max(1, Math.ceil(L / pas));
      if (L < 1e-9) continue;
      for (let k = 0; k < m; k++) {
        const p = ajouter(a, d, (L * k) / m),
          e = ajouter(a, d, (L * (k + 1)) / m),
          c = ajouter(p, d, L / m / 2),
          n = { x: -d.z, z: d.x };
        const off =
          s === chute ||
          (parcours.reporte || []).includes(s.i) || // laissé à une autre opération
          gs.some(g => {
            const u = produitScalaire(soustraire(c, g.o), g.t);
            return u > -(g.c[0] ? g.c[0].v : 0) && u < g.w + (g.c[3] ? g.c[3].v : 0);
          }) ||
          ns.some(g => longueur(soustraire(c, g.p)) < (segsResolus[g.a].i === s.i ? g.la : g.lb));
        const t0 = Math.min(
          n.x > 1e-9 ? (rayonBrut - c.x) / n.x : 1e9,
          n.x < -1e-9 && rayonPercage > 0 ? (c.x - rayonPercage) / -n.x : 1e9,
          n.z > 1e-9 ? (surFace - c.z) / n.z : 1e9,
        );
        morceaux.push({
          a: p,
          b: e,
          c,
          n,
          sd,
          tronc: (parcours.auTronc || []).includes(s.i),
          L: L / m,
          off,
          pq: s.pq || 0,
          t0: Math.max(0, t0),
          ev: [],
          bec: rayonFinition
            ? Math.max(
                c0 > 0.02 ? conge(longueur(soustraire(c, s.p0)), c0) : 0,
                c1 > 0.02 ? conge(longueur(soustraire(c, s.p1)), c1) : 0,
              )
            : 0,
        });
      }
    }
  });
  for (const g of contour.G) {
    const pts = pointsGorge(g);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        b = pts[i],
        L = longueur(soustraire(b, a)),
        d = unitaire(soustraire(b, a)),
        m = Math.max(1, Math.ceil(L / Math.min(pas, 0.25)));
      if (L < 1e-9) continue;
      for (let k = 0; k < m; k++) {
        const p = ajouter(a, d, (L * k) / m),
          e = ajouter(a, d, (L * (k + 1)) / m),
          c = ajouter(p, d, L / m / 2),
          n = { x: -d.z, z: d.x };
        morceaux.push({
          a: p,
          b: e,
          c,
          n,
          sd: 'G' + g.sd,
          g,
          L: L / m,
          off: false,
          t0: Math.max(0.2, g.d / 2),
          ev: [],
          bec: 0,
        });
      }
    }
  }
  const distanceMaxi =
    Math.max(0, ...limites.map(l => 1.5 * (l.x + l.z) + 0.1)) +
    0.5 +
    Math.max(0, ...morceaux.map(q => q.pq || 0));
  const pourChaqueCoupe = (m, fn) => {
    const sh = parcours.ops[m.n].sh;
    if (m.k === 'rap' || m.k === 'thr' || m.k === 'dw' || sh.thr) return;
    const H = enveloppeConvexe([...sh.pts.map(p => ajouter(p, m.a)), ...sh.pts.map(p => ajouter(p, m.b))]);
    if (H.length < 3) return;
    let x0 = 1e9,
      x1 = -1e9,
      z0 = 1e9,
      z1 = -1e9;
    for (const p of H) {
      if (p.x < x0) x0 = p.x;
      if (p.x > x1) x1 = p.x;
      if (p.z < z0) z0 = p.z;
      if (p.z > z1) z1 = p.z;
    }
    for (const q of morceaux) {
      if (q.off) continue;
      const ex = q.c.x + q.n.x * distanceMaxi,
        ez = q.c.z + q.n.z * distanceMaxi;
      if (
        Math.min(q.c.x, ex) > x1 ||
        Math.max(q.c.x, ex) < x0 ||
        Math.min(q.c.z, ez) > z1 ||
        Math.max(q.c.z, ez) < z0
      )
        continue;
      const t = distanceEntree(H, q.c, q.n, distanceMaxi);
      if (t !== null) fn(q, t);
    }
  };
  mouvements.forEach((m, i) =>
    pourChaqueCoupe(m, (q, t) => {
      const l = q.ev[q.ev.length - 1];
      if (!l || t < l[1] - 1e-6) q.ev.push([i, t]);
    }),
  );
  // bandes encore a finir apres n deplacements (part = deplacement en cours)
  const bandes = (n, part) => {
    const op = part ? part.n : n ? mouvements[n - 1].n : -1,
      act = limites.filter(l => l.j <= op),
      now = new Map();
    if (part) pourChaqueCoupe(part, (q, t) => now.set(q, t));
    const out = [];
    let cur = null;
    for (const q of morceaux) {
      let t = q.t0;
      for (let k = q.ev.length - 1; k >= 0; k--)
        if (q.ev[k][0] < n) {
          t = Math.min(t, q.ev[k][1]);
          break;
        }
      if (now.has(q)) t = Math.min(t, now.get(q));
      const s = q.off
        ? 0
        : Math.max(
            0,
            ...act
              .filter(l => l.sd === q.sd)
              .map(l =>
                q.g
                  ? l.x * Math.abs(produitScalaire(q.n, q.g.t)) + l.z * Math.abs(produitScalaire(q.n, q.g.n))
                  : l.x * Math.abs(q.n.x) + l.z * Math.abs(q.n.z),
              ),
          );
      q.t = t;
      q.s = s;
      q.j = false;
      if (
        s > 0.004 &&
        t > Math.min(0.05, Math.max(0.015, 0.4 * s)) &&
        t > q.bec &&
        t <= 1.5 * s + 0.1 + (q.pq || 0)
      ) {
        q.j = true;
        if (cur && longueur(soustraire(cur.p[cur.p.length - 1].b, q.a)) > 1e-6) cur = null;
        if (!cur) out.push((cur = { p: [], L: 0 }));
        cur.p.push(q);
        cur.L += q.L;
      } else cur = null;
    }
    return out;
  };
  const groupe = f => {
    const out = [];
    let cur = null;
    for (const q of morceaux) {
      if (q.off || !f(q)) {
        cur = null;
        continue;
      }
      if (cur && longueur(soustraire(cur.p[cur.p.length - 1].b, q.a)) > 1e-6) cur = null;
      if (!cur) out.push((cur = { p: [], L: 0 }));
      cur.p.push(q);
      cur.L += q.L;
    }
    return out;
  };
  // matiere oubliee : finitions et gorges a la fin de tout, ebauches incompletes juste apres la derniere ebauche
  const restes = () => {
    const R = [],
      aj = (k, f, n, mini) => {
        const j = parcours.ops.map(o => o.kind).lastIndexOf(k);
        if (j < 0) return;
        if (n) n = mouvements.findIndex(m => m.n > j);
        bandes(n === 0 || n < 0 ? mouvements.length : n);
        const b = groupe(f(parcours.ops[j])).filter(b => b.L > mini);
        if (b.length) R.push({ m: OPERATIONS[k][0] + ' : il reste de la matière', op: j, b });
      },
      reste = sd => () => q => sd.includes(q.sd) && (q.j || q.t > Math.max(0.06, q.bec));
    for (const k of ['rext', 'rint'])
      if (parcours.part.includes(k))
        aj(k, o => q => q.sd === OPERATIONS[k][2] && q.t > q.s + (o.c.ap || 0) + 0.3 && q.t > q.bec, 1, 1);
    aj('fext', reste(['ext', 'face']), 0, 0.15);
    aj('fint', reste(['int']), 0, 0.15);
    for (const k in GORGES) aj(k, reste(['G' + GORGES[k]]), 0, 0.15);
    return R;
  };
  return { Q: morceaux, bandes, groupe, restes };
}
