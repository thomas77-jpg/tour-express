// Tour Express - Calcul des cotes inconnues
//
// Le profil est saisi en éléments façon FAPT. Les cotes laissées vides sont calculées ici :
// chaque cote inconnue devient une inconnue, chaque règle (rayon, tangence, angle) une équation,
// puis un solveur numérique cherche les valeurs qui respectent tout.

// Mémoire des derniers calculs de cotes : le même profil n'est pas recalculé à chaque dessin.
const cacheResolution = new Map();

// Calcule les cotes inconnues du profil (avec la mémoire ci-dessus).
function resoudreProfil(depart, elements, boite) {
  const cle = JSON.stringify([depart, elements, boite]);
  if (cacheResolution.has(cle)) return cacheResolution.get(cle);
  const resultat = calculerResolution(depart, elements, boite);
  if (cacheResolution.size > 30) cacheResolution.clear();
  cacheResolution.set(cle, resultat);
  return resultat;
}

// Le vrai calcul des cotes.
// 1. Chaque X ou Z d'arrivée devient une variable, connue ou non.
// 2. Les rayons, tangences et angles deviennent des équations (« contraintes »).
// 3. Les inconnues liées entre elles forment un groupe, résolu à part (Levenberg-Marquardt,
//    40 départs au hasard). On garde les solutions qui suivent le sens des flèches ;
//    s'il y en a plusieurs, « Autre solution possible » permet de choisir.
// Renvoie les erreurs, les segments obtenus et l'élément où le calcul s'arrête.
function calculerResolution(depart, elements, boite) {
  const erreurs = [],
    variables = [],
    contraintes = [],
    nouvelleVariable = (v, i) => {
      const o = { v: estNombre(v) ? v : null, i };
      variables.push(o);
      return o;
    },
    oppose = v => (estNombre(v) ? -v : null),
    moitie = v => (estNombre(v) ? v / 2 : null);
  const geos = [];
  elements.forEach((e, i) => {
    if (estGeometrique(e)) geos.push({ e, i });
  });
  let xCourant = nouvelleVariable(estNombre(depart.x) ? depart.x / 2 : 0, -1),
    zCourant = nouvelleVariable(estNombre(depart.z) ? -depart.z : 0, -1);
    // longueur saisie a la place du Z : mesuree d'angle a angle le long de Z
  const enLongueur = e => estNombre(e.lg) && !estNombre(e.z) && e.t in DIRECTIONS && DIRECTIONS[e.t][1],
    zArrivee = (e, i, z0) => {
      if (!enLongueur(e)) return nouvelleVariable(oppose(e.z), i);
      const d = DIRECTIONS[e.t][1] * e.lg,
        o = nouvelleVariable(z0.v === null ? null : z0.v + d, i);
      if (z0.v === null) contraintes.push({ vs: [z0, o], i, f: () => o.v - z0.v - d });
      return o;
    };
  for (const g of geos) {
    const { e, i } = g;
    g.x0 = xCourant;
    g.z0 = zCourant;
    if (e.t === 'A') {
      g.x1 = nouvelleVariable(moitie(e.x), i);
      g.z1 = nouvelleVariable(oppose(e.z), i);
      g.cx = nouvelleVariable(moitie(e.cx), i);
      g.cz = nouvelleVariable(oppose(e.cz), i);
      g.r = nouvelleVariable(e.r > 0 ? e.r : null, i);
    } else {
      const D = DIRECTIONS[e.t];
      if (!D[0]) {
        g.x1 = xCourant;
        g.z1 = zArrivee(e, i, zCourant);
      } else if (!D[1]) {
        g.z1 = zCourant;
        g.x1 = nouvelleVariable(moitie(e.x), i);
      } else {
        g.x1 = nouvelleVariable(moitie(e.x), i);
        g.z1 = zArrivee(e, i, zCourant);
      }
    }
    xCourant = g.x1;
    zCourant = g.z1;
  }
  const directionLigne = g => {
    const D = DIRECTIONS[g.e.t];
    if (!D[0] || !D[1]) return () => ({ x: D[0], z: D[1] });
    if (g.e.a > 0 && g.e.a < 90) {
      const a = (g.e.a * Math.PI) / 180;
      return () => ({ x: D[0] * Math.sin(a), z: D[1] * Math.cos(a) });
    }
    return () => unitaire({ x: g.x1.v - g.x0.v, z: g.z1.v - g.z0.v });
  };
  geos.forEach((g, k) => {
    const e = g.e,
      vs = [g.x0, g.z0, g.x1, g.z1];
    if (e.t === 'A') {
      contraintes.push(
        {
          vs: [g.x0, g.z0, g.cx, g.cz, g.r],
          f: () => Math.hypot(g.x0.v - g.cx.v, g.z0.v - g.cz.v) - g.r.v,
          i: g.i,
        },
        {
          vs: [g.x1, g.z1, g.cx, g.cz, g.r],
          f: () => Math.hypot(g.x1.v - g.cx.v, g.z1.v - g.cz.v) - g.r.v,
          i: g.i,
        },
      );
      for (const [on, o, X, Z] of [
        [e.tl, geos[k - 1], g.x0, g.z0],
        [e.tn, geos[k + 1], g.x1, g.z1],
      ])
        if (on && o) {
          if (o.e.t === 'A')
            contraintes.push({
              vs: [X, Z, g.cx, g.cz, o.cx, o.cz],
              i: g.i,
              tan: 1,
              f: () =>
                produitVectoriel(
                  unitaire({ x: X.v - g.cx.v, z: Z.v - g.cz.v }),
                  unitaire({ x: X.v - o.cx.v, z: Z.v - o.cz.v }),
                ) * 5,
            });
          else {
            const ld = directionLigne(o);
            contraintes.push({
              vs: [
                X,
                Z,
                g.cx,
                g.cz,
                ...(DIRECTIONS[o.e.t][0] && DIRECTIONS[o.e.t][1] ? [o.x0, o.z0, o.x1, o.z1] : []),
              ],
              i: g.i,
              tan: 1,
              f: () => produitScalaire(ld(), unitaire({ x: X.v - g.cx.v, z: Z.v - g.cz.v })) * 5,
            });
          }
        }
    } else if (DIRECTIONS[e.t][0] && DIRECTIONS[e.t][1] && e.a > 0 && e.a < 90) {
      const ld = directionLigne(g);
      contraintes.push({
        vs,
        i: g.i,
        f: () => produitVectoriel(ld(), { x: g.x1.v - g.x0.v, z: g.z1.v - g.z0.v }),
      });
    }
  // Les inconnues liées par une même équation sont mises dans le même groupe (« union-find »).
  });
  // groupes d'inconnues
  const inconnues = variables.filter(o => o.v === null);
  inconnues.forEach(o => {
    o.g = o;
    o.u = 1;
  });
  const racine = o => {
    while (o.g !== o) o = o.g;
    return o;
  };
  const contraintesParInconnue = contraintes.map(c => ({ c, u: [...new Set(c.vs.filter(o => o.u))] }));
  contraintesParInconnue.forEach(({ c, u }) => {
    if (!u.length) {
      const r = Math.abs(c.f());
      if (r > (c.tan ? 0.1 : 0.02))
        erreurs.push({
          i: c.i,
          m: c.tan
            ? 'la tangence demandée est impossible avec ces cotes'
            : 'cotes incompatibles (rayon, centre ou angle)',
        });
    } else
      u.forEach(o => {
        racine(o).g = racine(u[0]);
      });
  });
  const groupes = new Map();
  inconnues.forEach(o => {
    const r = racine(o);
    if (!groupes.has(r)) groupes.set(r, []);
    groupes.get(r).push(o);
  });
  const alternatives = {};
  for (const varsGroupe of groupes.values()) {
    const C = contraintesParInconnue
        .filter(q => q.u.length && racine(q.u[0]) === racine(varsGroupe[0]))
        .map(q => q.c),
      n = varsGroupe.length,
      miss = () => {
        const own = geos.filter(g => varsGroupe.some(o => o.i === g.i)),
          l = own.filter(g => !enLongueur(g.e) || (varsGroupe.includes(g.x1) && g.x1.i === g.i)),
          lz = l.filter(
            g => g.e.t !== 'A' && g.z1.i === g.i && varsGroupe.includes(g.z1) && !enLongueur(g.e),
          ),
          g = (lz.length ? lz : l.length ? l : own).pop(),
          i = g ? g.i : Math.max(...varsGroupe.map(o => o.i));
        if (!g || g.e.t === 'A') erreurs.push({ i, m: 'il manque une cote', miss: 1 });
        else {
          const z = varsGroupe.includes(g.z1) && g.z1.i === i,
            x = varsGroupe.includes(g.x1) && g.x1.i === i;
          erreurs.push({
            i,
            miss: 1,
            f: z ? 'z' : 'x',
            deux: z && x && !(g.e.a > 0),
            m:
              z && x
                ? g.e.a > 0
                  ? "X ou Z d'arrivée manquant"
                  : "X et Z d'arrivée manquants"
                : (z ? 'Z' : 'X') + " d'arrivée manquant",
          });
        }
        varsGroupe.forEach(o => (o.bad = 1));
      };
    if (C.length < n) {
      miss();
      continue;
    }
    const touched = geos.filter(g =>
      [g.x0, g.z0, g.x1, g.z1, g.cx, g.cz, g.r].some(o => varsGroupe.includes(o)),
    );
    const R = () => C.map(c => c.f()),
      sols = [];
    let seed = 7,
      full = true;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let st = 0; st < 40; st++) {
      varsGroupe.forEach(o => {
        const g = touched.find(q => q.r === o);
        const isX = geos.some(q => q.x0 === o || q.x1 === o || q.cx === o);
        o.v = g ? 1 + rnd() * boite.r : isX ? rnd() * boite.r : -rnd() * boite.l * 1.1 + 2;
      });
      let r = R(),
        s = r.reduce((a, b) => a + b * b, 0),
        mu = 1e-3,
        J;
      for (let it = 0; it < 60 && s > 1e-22; it++) {
        J = r.map(() => Array(n));
        varsGroupe.forEach((o, j) => {
          const v = o.v;
          o.v = v + 1e-6;
          const p = R();
          o.v = v - 1e-6;
          const m = R();
          o.v = v;
          p.forEach((q, k) => (J[k][j] = (q - m[k]) / 2e-6));
        });
        const A = varsGroupe.map((_, a) =>
            varsGroupe.map((_, b) => J.reduce((t, row) => t + row[a] * row[b], 0)),
          ),
          b = varsGroupe.map((_, a) => -J.reduce((t, row, k) => t + row[a] * r[k], 0));
        let ok = false;
        for (let q = 0; q < 12; q++) {
          const d = resoudreSystemeLineaire(
            A.map((row, a) => row.map((v, c) => (a === c ? v + mu * (1 + v) : v))),
            b,
          );
          if (!d) {
            mu *= 10;
            continue;
          }
          const old = varsGroupe.map(o => o.v);
          varsGroupe.forEach((o, a) => (o.v += d[a]));
          const r2 = R(),
            s2 = r2.reduce((a, b) => a + b * b, 0);
          if (s2 < s && isFinite(s2)) {
            r = r2;
            s = s2;
            mu = Math.max(1e-12, mu / 10);
            ok = true;
            break;
          }
          varsGroupe.forEach((o, a) => (o.v = old[a]));
          mu *= 10;
        }
        if (!ok) break;
      }
      if (s > 1e-12 || touched.some(g => g.r && g.r.v <= 0)) continue;
      // rang
      J = r.map(() => Array(n));
      varsGroupe.forEach((o, j) => {
        const v = o.v;
        o.v = v + 1e-5;
        const p = R();
        o.v = v - 1e-5;
        const m = R();
        o.v = v;
        p.forEach((q, k) => (J[k][j] = (q - m[k]) / 2e-5));
      });
      const A = varsGroupe.map((_, a) =>
        varsGroupe.map((_, b) => J.reduce((t, row) => t + row[a] * row[b], 0)),
      );
      let det = true;
      {
        const M = A.map(r => [...r]);
        for (let i = 0; i < n; i++) {
          let p = i;
          for (let k = i; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k;
          [M[i], M[p]] = [M[p], M[i]];
          if (Math.abs(M[i][i]) < 1e-7) {
            det = false;
            break;
          }
          for (let k = i + 1; k < n; k++) {
            const f = M[k][i] / M[i][i];
            for (let j = i; j < n; j++) M[k][j] -= f * M[i][j];
          }
        }
      }
      if (!det && C.length <= n) {
        full = false;
      }
      let sc = 0;
      for (const g of touched) {
        const e = g.e,
          a = { x: g.x0.v, z: g.z0.v },
          b = { x: g.x1.v, z: g.z1.v };
        if (a.x < -1e-4 || b.x < -1e-4) sc += 100;
        if (e.t === 'A') {
          const q = { t: 'a', p0: a, p1: b, c: { x: g.cx.v, z: g.cz.v }, ccw: e.s !== 'h' };
          const w = Math.abs(balayageArc(q));
          if (w > Math.PI + 0.02) sc += 10;
          if (w < 0.002) sc += 100;
          const k = geos.indexOf(g);
          for (const [on, o, end] of [
            [e.tl, geos[k - 1], 0],
            [e.tn, geos[k + 1], 1],
          ])
            if (on && o) {
              const d = directionAuBout(q, end),
                h = o.e.t === 'A' ? null : directionLigne(o)();
              if (h && produitScalaire(d, h) < 0) sc += 100;
            }
        } else {
          const D = DIRECTIONS[e.t];
          if (D[1] && (b.z - a.z) * D[1] < 1e-5) sc += 100;
          if (D[0] && (b.x - a.x) * D[0] < 1e-5) sc += 100;
        }
      }
      const vals = varsGroupe.map(o => o.v);
      if (!sols.some(q => q.vals.every((v, k) => Math.abs(v - vals[k]) < 1e-3)))
        sols.push({ vals, sc, d: vals.reduce((a, b) => a + Math.abs(b), 0) });
    }
    if (!full && sols.length > 6) {
      miss();
      continue;
    }
    const good = sols.filter(q => q.sc < 100).sort((a, b) => a.sc - b.sc || a.d - b.d);
    if (!good.length) {
      const i = Math.max(...varsGroupe.map(o => o.i));
      erreurs.push({
        i,
        m: sols.length ? 'aucune solution ne suit le sens des flèches' : 'ces cotes ne se rejoignent pas',
      });
      varsGroupe.forEach(o => {
        o.v = null;
        o.bad = 1;
      });
      continue;
    }
    const key = Math.min(...touched.map(g => g.i)),
      n2 = good.length,
      pick = good[(((elements[key].alt || 0) % n2) + n2) % n2];
    varsGroupe.forEach((o, k) => (o.v = pick.vals[k]));
    if (n2 > 1) touched.forEach(g => (alternatives[g.i] = { key, n: n2 }));
  }
  // segments
  const segments = [];
  let arret = null;
  for (const g of geos) {
    if (
      [g.x0, g.z0, g.x1, g.z1].some(o => o.v === null || o.bad) ||
      (g.cx && (g.cx.v === null || g.cx.bad || g.r.bad))
    ) {
      arret = g.i;
      break;
    }
    const p0 = { x: g.x0.v, z: g.z0.v },
      p1 = { x: g.x1.v, z: g.z1.v },
      s =
        g.e.t === 'A'
          ? { t: 'a', p0, p1, c: { x: g.cx.v, z: g.cz.v }, R: g.r.v, ccw: g.e.s !== 'h', i: g.i }
          : { t: 'l', p0, p1, i: g.i };
    if (s.t === 'l') {
      const D = DIRECTIONS[g.e.t],
        d = soustraire(p1, p0);
      if ((D[0] && d.x * D[0] < 1e-5) || (D[1] && d.z * D[1] < 1e-5))
        erreurs.push({ i: g.i, m: 'la cote ne va pas dans le sens de la flèche' });
    }
    if (p1.x < -1e-6) erreurs.push({ i: g.i, m: "le profil passe sous l'axe" });
    segments.push(s);
  }
  return { E: erreurs, segs: segments, stop: arret, alts: alternatives, geo: geos };
}

// Z provisoire : quand il manque un Z, on en propose un au milieu de la place disponible. Il n'est jamais enregistre et bloque le code
// Comme resoudreProfil, mais quand il manque seulement un Z, en propose un provisoire
// (au milieu de la place disponible) pour pouvoir dessiner la suite. Un Z provisoire n'est
// jamais enregistré et bloque la sortie du code.
function resoudreAvecZProvisoires(piece, elements, boite) {
  let resolution = resoudreProfil(piece.dep, elements, boite),
    elementsEssai = elements;
  const zProvisoires = new Map(),
    nbErreurs = S => S.E.filter(e => !e.miss).length,
    sansSolution = new Set();
  for (let it = 0; it < 20; it++) {
    const er = resolution.E.find(
      e => e.miss && e.f === 'z' && !e.deux && !zProvisoires.has(e.i) && !sansSolution.has(e.i),
    );
    if (!er) break;
    const geo = resolution.geo,
      k = geo.findIndex(g => g.i === er.i),
      D = DIRECTIONS[geo[k].e.t][1],
      ok = o => o.v !== null && !o.bad;
    let p = k - 1;
    while (p >= 0 && !ok(geo[p].z1)) p--;
    const z0 = p < 0 ? geo[0].z0.v : geo[p].z1.v;
    let q = k + 1;
    while (q < geo.length && !ok(geo[q].z1)) q++;
    const bt = geo.slice(p + 1, Math.min(q, geo.length)).filter(g => (DIRECTIONS[g.e.t] || [0, 0])[1]),
      fx = g => (estNombre(g.e.lg) ? g.e.lg : 0),
      n = bt.filter(g => !fx(g)).length,
      av = bt.slice(
        0,
        bt.findIndex(g => g.i === er.i),
      ),
      dej = av.reduce((a, g) => a + fx(g), 0),
      rg = av.filter(g => !fx(g)).length;
    let pl = q < geo.length ? (geo[q].z1.v - z0) * D - bt.reduce((a, g) => a + fx(g), 0) : -1,
      L;
    if (pl > 0.2) L = (pl * (rg + 1)) / (n + 1);
    else {
      pl = D < 0 ? boite.l + z0 : -z0;
      if (D > 0 && !(pl > 0.2)) {
        sansSolution.add(er.i);
        continue;
      }
      L = pl > 0.2 ? Math.min(20 * (rg + 1), (pl * (rg + 1)) / (n + 1)) : 10;
    }
    // place pour les chanfreins, rayons, gorges autour
    let m = 0;
    for (let j = er.i - 1; j >= 0 && !estGeometrique(elements[j]); j--)
      m += 'CR'.includes(elements[j].t)
        ? elements[j].v || 0
        : elements[j].t !== 'T' && elements[j].sur !== 'last'
          ? elements[j].w || 0
          : 0;
    for (let j = er.i + 1; j < elements.length && !estGeometrique(elements[j]); j++)
      m += 'CR'.includes(elements[j].t)
        ? elements[j].v || 0
        : elements[j].t === 'N' || (elements[j].t === 'G' && elements[j].sur === 'last')
          ? elements[j].w || 0
          : 0;
    if (L < m + 0.5) L = Math.min(m + 1, pl > 0.2 ? Math.max(L, pl * 0.95) : m + 1);
    // on essaie d'abord le milieu, puis d'autres places si une gorge, un filetage ou un rayon ne rentre pas
    let best = null;
    for (const l of [
      L,
      ...[0.6, 0.7, 0.8, 0.9, 0.35, 0.2].map(f => (pl > 0.2 ? f * pl : L + 20 * f)),
      m + 1,
    ]) {
      let zi = -(z0 + D * (dej + l));
      const ar = Math.round(zi * 2) / 2;
      if (l > 2 && Math.abs(ar + z0) > 0.4) zi = ar;
      zi = Math.round(zi * 100) / 100;
      if (zi < 0) continue;
      const t = elementsEssai.map((e, i) => (i === er.i ? { ...e, z: zi } : e)),
        S2 = resoudreProfil(piece.dep, t, boite);
      if (S2.E.some(e => e.miss && e.i === er.i) || nbErreurs(S2) > nbErreurs(resolution)) continue;
      const n = construireContour({ ...piece, el: t }, { S: S2, i: t.length - 1 }).E.filter(
        e => !e.miss,
      ).length;
      if (!best || n < best.n) best = { n, zi, t, S2 };
      if (!n) break;
    }
    if (!best) {
      sansSolution.add(er.i);
      continue;
    }
    resolution = best.S2;
    elementsEssai = best.t;
    zProvisoires.set(er.i, best.zi);
  }
  if (!zProvisoires.size) return resolution;
  // ce qui depend du Z provisoire : on le bouge un peu et on regarde ce qui suit
  const resolutionDecalee = resoudreProfil(
      piece.dep,
      elementsEssai.map((e, i) => (zProvisoires.has(i) ? { ...e, z: zProvisoires.get(i) + 0.01 } : e)),
      boite,
    ),
    dependants = new Map();
  resolution.segs.forEach((a, k) => {
    const b = resolutionDecalee.segs[k],
      f = (u, v) => Math.hypot(u.x - v.x, u.z - v.z) > 1e-4;
    const d = !b || f(a.p0, b.p0),
      e = !b || f(a.p1, b.p1);
    if (d || e) dependants.set(a.i, { d, e });
  });
  return {
    ...resolution,
    prov: zProvisoires,
    est: dependants,
    E: [
      ...resolution.E,
      ...[...zProvisoires].map(([i, z]) => ({
        i,
        miss: 1,
        f: 'z',
        prov: z,
        m: "Z d'arrivée manquant (Z" + (z ? '-' + formatNombre(z) : '0') + ' provisoire)',
      })),
    ].sort((a, b) => a.i - b.i),
  };
}
