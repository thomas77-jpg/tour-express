// Tour Express - Construction du contour
//
// À partir des cotes résolues : chanfreins, rayons, gorges, dégagements, filetages et points,
// puis le profil complet et le profil de tournage.

// Vrai si le point est entre les deux bouts du segment.
function estSurSegment(seg, point) {
  if (seg.t === 'l') {
    const d = soustraire(seg.p1, seg.p0),
      t = produitScalaire(soustraire(point, seg.p0), d) / produitScalaire(d, d);
    return t > -1e-6 && t < 1 + 1e-6;
  }
  const w = balayageArc(seg),
    q = balayageArc({ ...seg, p1: point });
  return Math.abs(q) <= Math.abs(w) + 1e-6 || Math.hypot(point.x - seg.p0.x, point.z - seg.p0.z) < 1e-5;
}

// Centre d'un rayon de raccordement entre deux segments (droites ou arcs) :
// le point à la distance « rayon » des deux, du bon côté.
function centreDuRayon(segA, segB, rayon, cote, pointProche) {
  // centre a distance r de a et b, cote sg (gauche=+1)
  const decalerLigne = s => {
      const d = directionAuBout(s, 0);
      return { d, p: ajouter(s.p0, perpendiculaire(d), cote * rayon) };
    },
    decalerCercle = s => ({
      c: s.c,
      R: Math.abs(longueur(soustraire(s.p0, s.c)) - cote * rayon * (s.ccw ? 1 : -1)),
    });
  let c = [];
  const interLigneCercle = (l, k) => {
    const m = soustraire(l.p, k.c),
      B = produitScalaire(m, l.d),
      C = produitScalaire(m, m) - k.R * k.R,
      D = B * B - C;
    if (D < 0) return [];
    const q = Math.sqrt(D);
    return [ajouter(l.p, l.d, -B + q), ajouter(l.p, l.d, -B - q)];
  };
  if (segA.t === 'l' && segB.t === 'l') {
    const A = decalerLigne(segA),
      B = decalerLigne(segB),
      k = produitVectoriel(A.d, B.d);
    if (Math.abs(k) < 1e-9) return null;
    c = [ajouter(A.p, A.d, produitVectoriel(soustraire(B.p, A.p), B.d) / k)];
  } else if (segA.t === 'l') c = interLigneCercle(decalerLigne(segA), decalerCercle(segB));
  else if (segB.t === 'l') c = interLigneCercle(decalerLigne(segB), decalerCercle(segA));
  else {
    const A = decalerCercle(segA),
      B = decalerCercle(segB),
      v = soustraire(B.c, A.c),
      D = longueur(v);
    if (D < 1e-9 || D > A.R + B.R || D < Math.abs(A.R - B.R)) return null;
    const t = (D * D + A.R * A.R - B.R * B.R) / (2 * D),
      h = Math.sqrt(Math.max(0, A.R * A.R - t * t)),
      u = unitaire(v),
      m = ajouter(A.c, u, t);
    c = [ajouter(m, perpendiculaire(u), h), ajouter(m, perpendiculaire(u), -h)];
  }
  return (
    c.sort((p, q) => longueur(soustraire(p, pointProche)) - longueur(soustraire(q, pointProche)))[0] || null
  );
}

// Point du segment (droite ou cercle) le plus proche de p.
const piedPerpendiculaire = (seg, point) =>
  seg.t === 'l'
    ? ajouter(
        seg.p0,
        directionAuBout(seg, 0),
        produitScalaire(soustraire(point, seg.p0), directionAuBout(seg, 0)),
      )
    : ajouter(seg.c, unitaire(soustraire(point, seg.c)), longueur(soustraire(seg.p0, seg.c))); // Point situé à la distance donnée du début du segment (ou de sa fin).
function pointADistance(seg, distance, depuisFin) {
  // point a la distance v du bout
  if (seg.t === 'l')
    return depuisFin
      ? ajouter(seg.p1, directionAuBout(seg, 1), -distance)
      : ajouter(seg.p0, directionAuBout(seg, 0), distance);
  const R = longueur(soustraire(seg.p0, seg.c)),
    w = 2 * Math.asin(Math.min(1, distance / 2 / R)) * (seg.ccw ? 1 : -1),
    a = depuisFin ? angleAutour(seg.p1, seg.c) - w : angleAutour(seg.p0, seg.c) + w;
  return { x: seg.c.x + R * Math.sin(a), z: seg.c.z + R * Math.cos(a) };
}

// Construit le contour complet de la pièce.
// - jusqua = {S, i} : seulement ce qui est construit jusqu'à l'élément i (onglet Profil).
// Résultat : erreurs (E), segments résolus (raw), profil de tournage (turn), profil pour
// l'ébauche sans les piquages E (turnR), gorges (G), dégagements (N), filetages (T),
// points (pts), profil complet avec gorges (full).
function construireContour(piece, jusqua) {
  // jusqua = {S, i} : seulement ce qui est construit jusqu'a l'element i
  // profil complet + profil de tournage + gorges, degagements, filetages
  const elements = piece.el,
    resolution = jusqua
      ? jusqua.S
      : resoudreAvecZProvisoires(piece, elements, {
          r: (piece.brut.d > 0 ? piece.brut.d : 50) / 2,
          l: piece.brut.sortie > 0 ? piece.brut.sortie : 100,
        }),
    erreurs = [...resolution.E],
    alertes = [];
  const segsResolus = resolution.segs,
    segsAjustes = segsResolus.map(s => ({ ...s })),
    rangDuSegment = new Map(segsResolus.map((s, k) => [s.i, k])),
    gorges = [],
    degagements = [],
    filetages = [],
    points = [];
  const gorgesVues = [],
    resultat = {
      E: erreurs,
      W: alertes,
      raw: segsResolus,
      GV: gorgesVues,
      alts: resolution.alts,
      stop: resolution.stop,
      G: gorges,
      N: degagements,
      T: filetages,
      turn: [],
      turnR: [],
      pts: [],
      full: [],
      geo: resolution.geo,
      S: resolution,
      prov: resolution.prov,
      est: resolution.est,
    };
  if (!segsResolus.length) return resultat;
  // partage interieur / face / exterieur
  const zFace = Math.max(...segsResolus.flatMap(s => [s.p0.z, s.p1.z]));
  resultat.zf = zFace;
  const coteDe = k => {
    const s = segsResolus[k];
    if (s.t === 'l' && Math.abs(s.p0.z - zFace) < 1e-6 && Math.abs(s.p1.z - zFace) < 1e-6) return 'face';
    const first = segsResolus.findIndex(q => Math.abs(q.p0.z - zFace) < 1e-6);
    return first < 0 || k < first ? 'int' : 'ext';
  };
  resultat.side = coteDe;
  const angleOccupe = [];
  elements.forEach((el, i) => {
    if (estGeometrique(el) || (jusqua && i > jusqua.i)) return;
    let iAvant = -1,
      iApres = -1;
    for (let k = i - 1; k >= 0 && iAvant < 0; k--)
      if (estGeometrique(elements[k])) iAvant = rangDuSegment.has(k) ? rangDuSegment.get(k) : -2;
    for (let k = i + 1; k < elements.length && iApres < 0; k++)
      if (estGeometrique(elements[k])) iApres = rangDuSegment.has(k) ? rangDuSegment.get(k) : -2;
    if (iAvant === -2 || iApres === -2) return;
    const segAvant = segsAjustes[iAvant],
      segApres = segsAjustes[iApres];
    if ('CRN'.includes(el.t)) {
      if (iAvant < 0 || iApres < 0) {
        if (iAvant < 0) erreurs.push({ i, m: 'il faut une flèche avant' });
        else erreurs.push({ i, m: 'continue avec une flèche après', miss: 1 });
        return;
      }
      if (el.t === 'N' && el.fo === 'E') {
        const f = !(el.r > 0)
          ? ['rayon manquant', 'r']
          : !(el.d > 0)
            ? ['profondeur manquante', 'd']
            : !(el.w > 0)
              ? ['largeur manquante', 'w']
              : null;
        if (f) {
          erreurs.push({ i, m: f[0], miss: 1, f: f[1] });
          return;
        }
      } else if (!(el.t === 'N' ? el.w > 0 && el.d > 0 : el.v > 0)) {
        erreurs.push(
          el.t === 'N'
            ? { i, m: (el.w > 0 ? 'profondeur' : 'largeur') + ' manquante', miss: 1, f: el.w > 0 ? 'd' : 'w' }
            : { i, m: (el.t === 'C' ? 'chanfrein' : 'rayon') + ' manquant', miss: 1, f: 'v' },
        );
        return;
      }
      const p = segsResolus[iAvant].p1,
        d0 = directionAuBout(segsResolus[iAvant], 1),
        d1 = directionAuBout(segsResolus[iApres], 0),
        tu = produitVectoriel(d0, d1);
      if (Math.abs(tu) < 1e-4) {
        erreurs.push({ i, m: "pas d'angle à cet endroit" });
        return;
      }
      if (angleOccupe[iApres]) {
        erreurs.push({ i, m: 'deux éléments sur le même angle' });
        return;
      }
      angleOccupe[iApres] = 1;
      if (el.t === 'N') {
        if (tu > 0) {
          erreurs.push({ i, m: "le dégagement se met au pied d'un épaulement, pas sur une arête" });
          return;
        }
        if (el.fo === 'E') {
          // piquage E : creuse le O seulement, rayon contre l'epaulement, sortie en pente
          const hz = s => s.t === 'l' && Math.abs(s.p0.x - s.p1.x) < 1e-6,
            vt = s => s.t === 'l' && Math.abs(s.p0.z - s.p1.z) < 1e-6,
            ha = hz(segsResolus[iAvant]) && vt(segsResolus[iApres]),
            hb = vt(segsResolus[iAvant]) && hz(segsResolus[iApres]);
          if (!ha && !hb) {
            erreurs.push({ i, m: 'le piquage E se met entre un Ø et un épaulement droit' });
            return;
          }
          const dc = ha ? { x: -d0.x, z: -d0.z } : d1,
            dw = ha ? d1 : { x: -d0.x, z: -d0.z },
            an = ((el.a > 0 && el.a < 90 ? el.a : 15) * Math.PI) / 180,
            lr = el.d / Math.tan(an),
            mini = lr + el.r; // dc : du coin vers le O ; dw : du coin vers le haut de l'epaulement
          if (el.w < mini - 1e-6) {
            erreurs.push({
              i,
              m:
                'largeur trop petite : ' +
                formatNombre(Math.ceil(mini * 100) / 100) +
                ' mm mini avec ce rayon et cette profondeur',
            });
            return;
          }
          const pt = (u, v) => ajouter(ajouter(p, dc, u), dw, v),
            p0 = pt(el.w, 0),
            p1 = pt(el.w - lr, -el.d),
            p2 = pt(el.r, -el.d),
            p3 = pt(0, el.r - el.d),
            c = pt(el.r, el.r - el.d),
            L = el.w - lr - el.r > 1e-6;
          const sq = [
            { t: 'l', p0, p1, i, ke: i + ':1', pq: el.d },
            ...(L ? [{ t: 'l', p0: p1, p1: p2, i, ke: i + ':2', pq: el.d }] : []),
            { t: 'a', p0: p2, p1: p3, c, R: el.r, ccw: tu > 0, i, cave: true, ke: i + ':3', pq: el.d },
          ];
          if (hb) {
            const f = sq.reverse().map(s => ({ ...s, p0: s.p1, p1: s.p0 }));
            f.forEach((s, j) => (s.ke = i + ':' + (j + 1)));
            sq.length = 0;
            sq.push(...f);
          }
          const q0 = sq[0].p0,
            q1 = sq[sq.length - 1].p1,
            okA = ha || el.r - el.d <= 1e-9 || estSurSegment({ ...segsResolus[iAvant], p0: segAvant.p0 }, q0),
            okB = hb
              ? estSurSegment({ ...segsResolus[iApres], p1: segApres.p1 }, q1)
              : el.r - el.d <= 1e-9 || estSurSegment({ ...segsResolus[iApres], p1: segApres.p1 }, q1);
          if (!okA || !okB || (ha && !estSurSegment({ ...segsResolus[iAvant], p0: segAvant.p0 }, q0))) {
            erreurs.push({ i, m: 'trop grand pour les éléments voisins' });
            return;
          }
          if (
            (ha ? segsResolus[iAvant].p0.x : segsResolus[iApres].p0.x) -
              el.d * (coteDe(ha ? iAvant : iApres) === 'int' ? 0 : 1) <=
            0
          ) {
            erreurs.push({ i, m: 'piquage plus profond que le rayon' });
            return;
          }
          segAvant.eP1 = p;
          segApres.eP0 = p;
          segAvant.p1 = q0;
          segApres.p0 = q1;
          segApres.pre = sq;
          segApres.preE = 1;
          return;
        }
        const bis = unitaire(ajouter({ x: d0.x, z: d0.z }, d1, -1)),
          w = el.w / 2; // bis : vers la matiere
        const ka = Math.abs(produitVectoriel(bis, d0)),
          kb = Math.abs(produitVectoriel(bis, d1));
        degagements.push({
          i,
          p,
          b: bis,
          w: el.w,
          d: el.d,
          a: iAvant,
          k: iApres,
          la: w / ka,
          lb: w / kb,
          sd: coteDe(iApres) === 'face' ? coteDe(iAvant) : coteDe(iApres),
        });
        return;
      }
      let q0, q1, ns;
      if (el.t === 'C') {
        q0 = pointADistance(segsResolus[iAvant], el.v, 1);
        q1 = pointADistance(segsResolus[iApres], el.v, 0);
        ns = { t: 'l', p0: q0, p1: q1, i };
      } else {
        const c = centreDuRayon(segsResolus[iAvant], segsResolus[iApres], el.v, Math.sign(tu), p);
        if (!c) {
          erreurs.push({ i, m: 'rayon impossible ici' });
          return;
        }
        q0 = piedPerpendiculaire(segsResolus[iAvant], c);
        q1 = piedPerpendiculaire(segsResolus[iApres], c);
        ns = { t: 'a', p0: q0, p1: q1, c, R: el.v, ccw: tu > 0, i, cave: tu < 0 };
      }
      if (
        !estSurSegment({ ...segsResolus[iAvant], p0: segAvant.p0 }, q0) ||
        !estSurSegment({ ...segsResolus[iApres], p1: segApres.p1 }, q1)
      ) {
        erreurs.push({ i, m: 'trop grand pour les éléments voisins' });
        return;
      }
      segAvant.p1 = q0;
      segApres.p0 = q1;
      segApres.pre = [ns];
      return;
    }
    const k = el.sur === 'last' ? iAvant : iApres;
    if (k < 0) {
      erreurs.push({
        i,
        m: el.sur === 'last' ? 'il faut une flèche avant' : 'continue avec la flèche concernée',
        miss: el.sur !== 'last',
      });
      return;
    }
    const s = segsResolus[k],
      h = s.t === 'l' && Math.abs(s.p0.x - s.p1.x) < 1e-6,
      v = s.t === 'l' && Math.abs(s.p0.z - s.p1.z) < 1e-6,
      sd = coteDe(k),
      j = el.sur === 'last' ? s.p1 : s.p0,
      dd = directionAuBout(s, 0),
      L = longueur(soustraire(s.p1, s.p0));
    if (el.t === 'P') {
      // point : simple repere pour les usinages, ne change pas la forme
      if (s.t !== 'l') {
        erreurs.push({ i, m: 'le point se met sur une flèche, pas sur un arc' });
        return;
      }
      const val = v ? estNombre(el.x) : estNombre(el.z) || estNombre(el.lg);
      if (!val) {
        erreurs.push({ i, m: 'place du point manquante', miss: 1, f: v ? 'x' : 'lg' });
        return;
      }
      const t = v
        ? (el.x / 2 - s.p0.x) / (s.p1.x - s.p0.x)
        : estNombre(el.z)
          ? (-el.z - s.p0.z) / (s.p1.z - s.p0.z)
          : el.lg / Math.abs(s.p1.z - s.p0.z);
      points.push({ i, k, si: s.i, p: ajouter(s.p0, soustraire(s.p1, s.p0), t), v });
      return;
    }
    if (el.t === 'T') {
      if (!h) {
        erreurs.push({ i, m: 'le filetage se met sur une flèche → ou ←' });
        return;
      }
      const l = el.l > 0 ? el.l : L;
      if (!(el.p > 0)) {
        erreurs.push({ i, m: 'pas manquant', miss: 1, f: 'p' });
        return;
      }
      if (l > L + 1e-6) {
        erreurs.push({ i, m: 'filetage plus long que la flèche (' + formatNombre(L) + ')' });
        return;
      }
      const z2 = j.z + (el.sur === 'last' ? -1 : 1) * dd.z * l,
        nt = Math.max(1, Math.round(el.nt || 1)),
        pit = el.p / nt;
      filetages.push({
        i,
        sd,
        x: s.p0.x,
        hi: Math.max(j.z, z2),
        lo: Math.min(j.z, z2),
        p: el.p,
        nt,
        h: el.h > 0 ? el.h : (sd === 'int' ? 0.5413 : 0.6495) * pit,
      });
      return;
    }
    if (el.t === 'G') {
      if (!h && !v) {
        erreurs.push({ i, m: 'la gorge se met sur une flèche droite (pas un cône ni un arc)' });
        return;
      }
      // fond : donne par son diametre (ou son Z pour une gorge de face) ; e.d = ancienne saisie en profondeur
      const face = sd === 'face',
        dp = estNombre(el.df)
          ? face
            ? s.p0.z + el.df
            : sd === 'int'
              ? el.df / 2 - s.p0.x
              : s.p0.x - el.df / 2
          : el.d,
        nomF = face ? 'le Z du fond' : 'le Ø du fond';
      if (!(el.w > 0) || !estNombre(dp)) {
        erreurs.push({
          i,
          m: el.w > 0 ? nomF + ' manquant' : 'largeur manquante',
          miss: 1,
          f: el.w > 0 ? 'df' : 'w',
        });
        return;
      }
      if (!(dp > 1e-6)) {
        erreurs.push({
          i,
          m: face
            ? 'le fond doit être plus loin que la face (Z-' + formatNombre(-s.p0.z) + ')'
            : 'le Ø du fond doit être plus ' +
              (sd === 'int' ? 'grand' : 'petit') +
              ' que Ø' +
              formatNombre(2 * s.p0.x),
        });
        return;
      }
      if (el.w > L + 1e-6) {
        erreurs.push({ i, m: 'gorge plus large que la flèche (' + formatNombre(L) + ')' });
        return;
      }
      if (v && sd !== 'face') {
        erreurs.push({ i, m: 'une gorge de face se met seulement sur la face avant' });
        return;
      }
      const o = el.sur === 'last' ? ajouter(j, dd, -el.w) : j,
        n = perpendiculaire(dd),
        c = [1, 2, 3, 4].map(q =>
          el['k' + q] && el['k' + q] !== '-' && el['v' + q] > 0 ? { t: el['k' + q], v: el['v' + q] } : null,
        );
      gorgesVues.push({ i, k, sd, o, t: dd, n, w: el.w, d: dp, c });
      const cv = q => (c[q] ? c[q].v : 0);
      if (cv(1) + cv(2) > el.w + 1e-9 || cv(0) + cv(1) > dp + 1e-9 || cv(3) + cv(2) > dp + 1e-9) {
        erreurs.push({ i, m: 'chanfreins ou rayons trop grands pour cette gorge' });
        return;
      }
      if (sd !== 'face' && s.p0.x - (sd === 'ext' ? dp : 0) <= 0) {
        erreurs.push({ i, m: 'gorge plus profonde que le rayon' });
        return;
      }
      const col = q => q && q.t === 'l' && Math.abs(produitVectoriel(directionAuBout(q, 0), dd)) < 1e-6,
        s0 = produitScalaire(soustraire(o, s.p0), dd),
        s1 = L - s0 - el.w;
      if (
        (s0 < cv(0) - 1e-6 && segsResolus[k - 1] && !col(segsResolus[k - 1])) ||
        (s1 < cv(3) - 1e-6 && segsResolus[k + 1] && !col(segsResolus[k + 1]))
      ) {
        erreurs.push({
          i,
          m: "le bord de la gorge touche l'angle voisin : mets « vif » de ce côté ou écarte la gorge",
        });
        return;
      }
      gorges.push({ i, k, sd, o, t: dd, n, w: el.w, d: dp, c, s0, s1 });
    }
  });
  for (const q of gorges) {
    const s = segsAjustes[q.k],
      r = segsResolus[q.k],
      c0 = longueur(soustraire(s.p0, r.p0)),
      c1 = longueur(soustraire(s.p1, r.p1)),
      v0 = q.c[0] ? q.c[0].v : 0,
      v3 = q.c[3] ? q.c[3].v : 0;
    if ((c0 > 1e-6 && q.s0 - v0 < c0 - 1e-6) || (c1 > 1e-6 && q.s1 - v3 < c1 - 1e-6))
      erreurs.push({ i: q.i, m: "la gorge chevauche le chanfrein ou le rayon de l'angle voisin" });
  }
  // degagement : sa place sur les deux fleches, avec ce qu'il y a a l'autre bout
  for (const n of degagements)
    for (const [k, l, fin] of [
      [n.a, n.la, 1],
      [n.k, n.lb, 0],
    ]) {
      const s = segsAjustes[k],
        r = segsResolus[k],
        L = longueur(soustraire(r.p1, r.p0)),
        c = fin ? longueur(soustraire(s.p0, r.p0)) : longueur(soustraire(s.p1, r.p1)),
        o = degagements.find(q => q !== n && (fin ? q.k : q.a) === k),
        lo = o ? (fin ? o.lb : o.la) : 0;
      if (l > L + 1e-6) erreurs.push({ i: n.i, m: 'dégagement trop large pour les éléments voisins' });
      else if (l + c > L + 1e-6)
        erreurs.push({ i: n.i, m: "le dégagement chevauche le chanfrein ou le rayon de l'angle voisin" });
      else if (l + lo > L + 1e-6) erreurs.push({ i: n.i, m: 'deux dégagements se chevauchent' });
      else if (
        gorges.some(
          q =>
            q.k === k &&
            (fin ? q.s1 + (q.c[3] ? q.c[3].v : 0) > L - l + 1e-6 : q.s0 - (q.c[0] ? q.c[0].v : 0) < l - 1e-6),
        )
      )
        erreurs.push({ i: n.i, m: 'le dégagement chevauche la gorge' });
    }
  for (const q of points) {
    const s = segsAjustes[q.k],
      d = soustraire(s.p1, s.p0),
      t = produitScalaire(soustraire(q.p, s.p0), d) / (produitScalaire(d, d) || 1),
      L = longueur(d);
    if (t * L < 0.01 || (1 - t) * L < 0.01) {
      erreurs.push({
        i: q.i,
        m:
          "le point n'est pas sur la flèche (" +
          (q.v
            ? 'Ø' + formatNombre(2 * s.p0.x) + ' à Ø' + formatNombre(2 * s.p1.x)
            : 'Z' + formatNombre(s.p0.z) + ' à Z' + formatNombre(s.p1.z)) +
          ')',
      });
      q.ko = 1;
    }
  }
  resultat.pts = points.filter(q => !q.ko);
  if (jusqua) {
    let K = segsResolus.length;
    const e = elements[jusqua.i],
      ap = !estGeometrique(e) && e.sur !== 'last';
    let f = jusqua.i;
    if (ap) while (f < elements.length - 1 && !estGeometrique(elements[f])) f++;
    K = segsResolus.filter(s => s.i <= f).length;
    if (!K) return { ...resultat, raw: [], G: [], N: [], T: [], GV: [], pts: [] };
    resultat.pts = resultat.pts.filter(q => q.k < K);
    segsAjustes.length = K;
    resultat.raw = segsResolus.slice(0, K);
  }
  // n = gauche du sens de parcours : matiere ? exterieur vers la gauche -> gauche = bas = matiere
  const tournage = [],
    tournageEbauche = [];
  segsAjustes.forEach(s => {
    const n = T => {
      const L = s.t === 'l' ? longueur(soustraire(s.p1, s.p0)) : 1;
      if (s.pre) T.push(...s.pre);
      if (L > 1e-6) T.push({ ...s, pre: undefined });
    };
    n(tournage);
    const q = { ...s, p0: s.eP0 || s.p0, p1: s.eP1 || s.p1, pre: undefined };
    if (s.pre && !s.preE) tournageEbauche.push(...s.pre);
    if (s.t !== 'l' || longueur(soustraire(q.p1, q.p0)) > 1e-6) tournageEbauche.push(q);
  });
  resultat.turn = tournage;
  resultat.turnR = tournageEbauche; // turnR : sans les piquages E, pour l'ebauche
  // profil complet
  const complet = [tournage[0].p0];
  tournage.forEach((s, q) => {
    const own = s.t === 'l' ? gorges.filter(g => segsResolus[g.k].i === s.i) : [];
    own.sort(
      (a, b) => produitScalaire(soustraire(a.o, s.p0), a.t) - produitScalaire(soustraire(b.o, s.p0), b.t),
    );
    own.forEach(g => complet.push(...pointsGorge(g)));
    const n0 = degagements.find(
      n => segsResolus[n.a].i === s.i && !tournage[q + 1]?.cave && longueur(soustraire(n.p, s.p1)) < 1e-6,
    );
    if (n0) {
      const n1 = segsResolus[n0.k],
        pa = pointADistance(s, n0.la, 1),
        pb = pointADistance(n1, n0.lb, 0),
        u = perpendiculaire(n0.b),
        sa = Math.sign(produitScalaire(soustraire(pa, n0.p), u)) || 1,
        e0 = ajouter(n0.p, n0.b, n0.d);
      const sm = pointsDuSegment(s).filter(p => longueur(soustraire(p, n0.p)) > n0.la + 1e-6);
      complet.push(...sm, pa, ajouter(e0, u, (sa * n0.w) / 2), ajouter(e0, u, (-sa * n0.w) / 2), pb);
    } else complet.push(...pointsDuSegment(s));
  });
  resultat.full = complet;
  return resultat;
}

// Points du fond d'une gorge, avec ses chanfreins et rayons aux 4 angles.
function pointsGorge(gorge) {
  const at = (s, d) => ajouter(ajouter(gorge.o, gorge.t, s), gorge.n, d),
    coins = gorge.c,
    pts = [],
    tailleCoin = q => (coins[q] ? coins[q].v : 0),
    arcq = (cx, dy, r, a0, a1) => {
      for (let k = 1; k < 6; k++) {
        const a = a0 + ((a1 - a0) * k) / 6;
        pts.push(at(cx + r * Math.cos(a), dy + r * Math.sin(a)));
      }
    },
    P2 = Math.PI / 2;
  pts.push(at(-tailleCoin(0), 0));
  if (coins[0]) {
    if (coins[0].t === 'R') arcq(-coins[0].v, coins[0].v, coins[0].v, -P2, 0);
    pts.push(at(0, coins[0].v));
  }
  pts.push(at(0, gorge.d - tailleCoin(1)));
  if (coins[1]) {
    if (coins[1].t === 'R') arcq(coins[1].v, gorge.d - coins[1].v, coins[1].v, 2 * P2, P2);
    pts.push(at(coins[1].v, gorge.d));
  }
  pts.push(at(gorge.w - tailleCoin(2), gorge.d));
  if (coins[2]) {
    if (coins[2].t === 'R') arcq(gorge.w - coins[2].v, gorge.d - coins[2].v, coins[2].v, P2, 0);
    pts.push(at(gorge.w, gorge.d - coins[2].v));
  }
  pts.push(at(gorge.w, tailleCoin(3)));
  if (coins[3]) {
    if (coins[3].t === 'R') arcq(gorge.w + coins[3].v, coins[3].v, coins[3].v, 2 * P2, 3 * P2);
    pts.push(at(gorge.w + coins[3].v, 0));
  }
  return pts;
}
