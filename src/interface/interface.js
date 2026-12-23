// Tour Express - Démarrage et actions
//
// Dernier fichier chargé : lit la sauvegarde, branche les gestes, les champs et les boutons
// (chaque bouton porte un attribut data-a="action"), puis affiche l'appli.

try {
  const s = JSON.parse(localStorage.getItem(CLE_SAUVEGARDE));
  if (s && Array.isArray(s.p) && s.p.length) donnees = { ...donnees, ...s };
} catch (e) {}
nettoyerTourelle();
if (!donnees.p.length) {
  donnees.p = [normaliserPiece(pieceAxe()), normaliserPiece({ ...pieceDuManuel(), id: nouvelIdPiece() })];
}
donnees.p.forEach(normaliserPiece);
numeroterPieces();
piece = donnees.p.find(p => p.id === donnees.cur) || donnees.p[0];
// premier écran : le guide une seule fois, puis l'accueil, ou la pièce si on l'a demandé dans Paramètres
onglet = !donnees.guideVu ? 'guide' : donnees.sansAccueil ? 'profil' : 'accueil';
$('#cv').addEventListener('pointerdown', e => {
  const p = positionDoigt(e);
  doigts.set(e.pointerId, p);
  try {
    $('#cv').setPointerCapture(e.pointerId);
  } catch (x) {}
  if (doigts.size === 2) {
    const [a, b] = [...doigts.values()];
    geste = {
      t: 'pince',
      d: Math.hypot(a.x - b.x, a.y - b.y),
      m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
    };
    return;
  }
  if (doigts.size > 2) return;
  geste = { t: 'tap', p, l: p };
  if (vuePoints) {
    const a = distanceAuPoint(p, vuePoints.Q.v[vuePoints.Q.a]),
      b = distanceAuPoint(p, vuePoints.Q.v[vuePoints.Q.b]),
      n = pointLePlusProche(p);
    if (Math.min(a, b) < 30 && Math.min(a, b) <= n.m + 12)
      geste.cur = Math.abs(a - b) < 1 ? curseurActif : a < b ? 'a' : 'b';
  }
});

$('#cv').addEventListener('pointermove', e => {
  if (!doigts.has(e.pointerId) || !geste) return;
  const p = positionDoigt(e);
  doigts.set(e.pointerId, p);
  if (geste.t === 'pince') {
    if (doigts.size < 2) return;
    const [a, b] = [...doigts.values()],
      d = Math.hypot(a.x - b.x, a.y - b.y),
      m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (geste.d > 5 && d > 5) zoomerAutour(d / geste.d, geste.m.x, geste.m.y);
    if (zoom.z > 1) {
      zoom.x += m.x - geste.m.x;
      zoom.y += m.y - geste.m.y;
      bornerZoom();
    }
    geste.d = d;
    geste.m = m;
    dessiner();
    return;
  }
  if (geste.t === 'tap' && Math.hypot(p.x - geste.p.x, p.y - geste.p.y) > 7) {
    if (geste.cur) {
      geste.t = 'curseur';
      if (curseurActif !== geste.cur) {
        curseurActif = geste.cur;
        afficherPage();
      }
    } else geste.t = zoom.z > 1 ? 'glisse' : 'rien';
  }
  if (geste.t === 'curseur' && vuePoints) {
    const n = pointLePlusProche(p),
      i = curseurActif === 'a' ? vuePoints.Q.a : vuePoints.Q.b;
    if (n.k !== i && n.k !== (curseurActif === 'a' ? vuePoints.Q.b : vuePoints.Q.a)) deplacerCurseur(n.k);
  } else if (geste.t === 'glisse') {
    zoom.x += p.x - geste.l.x;
    zoom.y += p.y - geste.l.y;
    bornerZoom();
    dessiner();
  }
  geste.l = p;
});

$('#cv').addEventListener('pointerup', finDuGeste);
$('#cv').addEventListener('pointercancel', finDuGeste);
$('#cv').addEventListener(
  'wheel',
  e => {
    e.preventDefault();
    const p = positionDoigt(e);
    zoomerAutour(Math.exp(-e.deltaY * 0.0016), p.x, p.y);
    dessiner();
  },
  { passive: false },
);
$('#zp').addEventListener('click', () => {
  const c = pointAAgrandir(),
    r = $('#cv').getBoundingClientRect();
  if (c && zoom.v) zoomerAutour(1.8, zoom.v.X(c.z), zoom.v.Y(c.x), 1);
  else zoomerAutour(1.8, r.width / 2, r.height / 2);
  dessiner();
});

$('#zo').addEventListener('click', () => {
  const r = $('#cv').getBoundingClientRect();
  zoomerAutour(1 / 1.8, r.width / 2, r.height / 2);
  dessiner();
});
$('#z1').addEventListener('click', () => {
  zoom.z = 1;
  zoom.x = zoom.y = 0;
  zoom.auto = null;
  dessiner();
});
document.addEventListener('input', e => {
  const t = e.target,
    k = t.dataset.n;
  if (k) {
    if (/[.,]$/.test(t.value.trim())) return;
    let v = valeurSaisie(t);
    // le signe ne compte pas pour une cote ; il compte pour un point de dégagement
    if (v !== null && !/deg[XZ]$|^@machine\.[xz]$/.test(k)) v = Math.abs(v);
    const m = /^el\.(\d+)\.(z|lg)$/.exec(k);
    ecrireChamp(k, v);
    const pq = /^el\.(\d+)\.[rdw]$/.exec(k);
    if (pq) delete piece.el[+pq[1]].au;
    if (m && piece.el[+m[1]].t !== 'A') {
      const i = +m[1],
        e = piece.el[i],
        lg = m[2] === 'lg';
      if (!coteAvant || coteAvant.i !== i) retenirCote(i); // une seule des deux cases compte ; si on vide celle qu'on tape, l'autre revient
      if (lg) e.z = v === null && estNombre(coteAvant.oz) ? coteAvant.oz : null;
      else e.lg = v === null && estNombre(coteAvant.ol) ? coteAvant.ol : null;
    }
    if (m && decalerSuite && coteAvant && coteAvant.i === +m[1] && coteAvant.z1 !== null) {
      // toujours calcule depuis la cote de depart : on peut effacer et retaper
      const e = piece.el[coteAvant.i],
        n = estNombre(e.z)
          ? e.z
          : estNombre(e.lg) && avecZIncremental(e)
            ? coteAvant.z0 - DIRECTIONS[e.t][1] * e.lg
            : null,
        d = n === null ? 0 : n - coteAvant.z1;
      piece.el.slice(coteAvant.i + 1).forEach((q, j) =>
        ['z', 'cz'].forEach((a, h) => {
          const o = coteAvant.suite[j] && coteAvant.suite[j][h];
          if (estNombre(o)) q[a] = Math.round((o + d) * 1e4) / 1e4;
        }),
      );
    }
    recalculerLeger();
    afficherMessages();
    if (onglet === 'profil') {
      majBande();
      const ec = $('#erc');
      if (ec) ec.innerHTML = htmlErreursElement(elementChoisi - 1);
      const c = $('.cal'),
        pv = $('#prov'),
        i = elementChoisi - 1;
      if (tousAngles) {
        const t9 = $('#ta');
        if (t9) t9.innerHTML = htmlBasAngles();
      }
      if (c && i >= 0 && piece.el[i].t === 'P') {
        const q = contour.pts.find(q => q.i === i);
        c.textContent = q ? `Point : X${nombreTexte(2 * q.p.x)} ${texteZ(-q.p.z)}` : '';
        for (const [a, f] of [
          ['z', 0],
          ['lg', 1],
        ]) {
          const n = document.querySelector(`[data-n="el.${i}.${a}"]`);
          if (n && n !== t) {
            n.value = nombreTexte(piece.el[i][a]);
            n.placeholder = placeDuPoint(i, f);
          }
        }
      } else if (c && i >= 0) c.textContent = texteArrivee(i);
      if (pv) pv.innerHTML = htmlZProvisoire(i);
      if (!tousAngles && m && avecZIncremental(piece.el[i]))
        for (const [a, f] of [
          ['z', indiceZ],
          ['lg', indiceLongueur],
        ]) {
          const n = document.querySelector(`[data-n="el.${i}.${a}"]`);
          if (n && n !== t) {
            n.value = nombreTexte(piece.el[i][a]);
            n.placeholder = f(i);
          }
        }
      dessiner();
    } else if (onglet === 'brut') majBrut();
  } else if (t.dataset.x) {
    ecrireChamp(t.dataset.x, t.value);
    recalculerLeger();
  } else if (t.id === 'mp') {
    if (montage) {
      montage.v = t.value;
      $('#mtx').innerHTML = htmlMontageBas();
    }
  } else if (t.id === 'nom') {
    piece.nom = t.value;
    sauvegarder();
    afficherEntete();
  } else if (t.id === 'rg') {
    enLecture = false;
    fraction = 0;
    rangMouvement = +t.value;
    dessiner();
    afficherAvancement();
  }
});

document.addEventListener('focusout', e => {
  if (e.target.matches('main input[type=text]') && onglet !== 'profil') {
    const n = ++numeroSortieChamp;
    setTimeout(() => {
      const a = document.activeElement;
      if (n === numeroSortieChamp && !(a && a.matches('main input[type=text],main select'))) afficherPage();
    }, 300);
  }
});

document.addEventListener('focusin', e => {
  if (e.target.matches('input[inputmode]')) {
    e.target.select();
    if (onglet === 'profil') memoriser();
    const m = /^el\.(\d+)\.(z|lg|cz)$/.exec(e.target.dataset.n || '');
    coteAvant = null;
    if (m) retenirCote(+m[1]);
  }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.c) {
    ecrireChamp(t.dataset.c, t.checked);
    // la gamme existe déjà : la case ajoute ou enlève tout de suite l'opération
    if (t.dataset.c === 'tronc' && piece.ops.length) {
      piece.ops = piece.ops.filter(o => o.k !== 'tronc');
      if (t.checked)
        piece.ops.push(...gammeAutomatique(piece, contour, outilsParPreference()).filter(o => o.k === 'tronc'));
    }
    toutAfficher();
  } else if (t.dataset.s) {
    let v = t.value;
    const k = t.dataset.s;
    if (/\.tool$|\.m$/.test(k)) v = v === '' ? null : +v;
    const matiereAvant = piece.brut.mat;
    ecrireChamp(k, v);
    // une vitesse tapée pour l'alu serait dangereuse dans l'inox : on repart des valeurs de la nouvelle matière
    if (k === 'brut.mat' && v !== matiereAvant) {
      const effacees = oublierReglagesMatiere(piece);
      changementMatiere = effacees.length ? { piece: piece.id, mat: matiereAvant, effacees } : null;
    }
    if (/^el\.\d+\.k\d$/.test(k) && v !== '-') {
      const q = k.replace(/k(\d)$/, 'v$1');
      if (!(lireChamp(q) > 0)) ecrireChamp(q, 0.5);
    }
    if (/^@t\.\d+\.k$/.test(k)) {
      const o = donnees.t[outilChoisi];
      if (v === 'tour') {
        o.plq = o.plq || 'CNMG';
        o.r = o.r ?? 0.8;
        o.marge = o.marge ?? 2;
      }
      if (v === 'foret') {
        o.ft = o.ft || 'hss';
        o.dia = o.dia || 10;
        o.pt = o.pt || 118;
        o.cote = 'axe';
      } else if (o.cote === 'axe' || (o.cote === 'face' && v !== 'gorge')) o.cote = 'ext';
      if (v === 'gorge' || v === 'degag') o.w = o.w || 3;
    }
    if (/^el\.\d+\.fo$/.test(k)) {
      const e = piece.el[+k.split('.')[1]];
      e.w = e.d = e.r = e.a = null;
      if (v === 'E') e.au = 1;
      else delete e.au;
    }
    if (/\.ft$/.test(k)) donnees.t[outilChoisi].pt = FORETS[v][1];
    if (/\.plq$/.test(k)) donnees.t[outilChoisi].kr = null;
    toutAfficher();
  } else if (t.id === 'shift') {
    decalerSuite = t.checked;
    coteAvant = null;
  } else if (t.id === 'isoF') {
    piece.isoF = t.checked;
    toutAfficher();
  } else if (t.id === 'lib') {
    ouvrirPiece(donnees.p.find(p => p.id === t.value));
  } else if (t.id === 'file' && t.files[0])
    t.files[0].text().then(s => {
      try {
        const a = JSON.parse(s);
        if (!a || !Array.isArray(a.p) || !a.p.length) throw 0;
        a.p.forEach(p => {
          normaliserPiece(p);
          construireContour(p);
        });
        a.p.forEach(p => {
          p.id = nouvelIdPiece();
        });
        if (Array.isArray(a.t)) importerOutils(a.t, a.p);
        donnees.p.push(...a.p);
        montage = null;
        piecesImportees(a.p);
      } catch (x) {
        annoncer("Ce fichier ne vient pas de Tour Express.", true);
      }
      t.value = ''; // pour pouvoir reprendre le même fichier
    });
});

document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.matches('input[inputmode]')) {
    e.preventDefault();
    const L = [...document.querySelectorAll('main .sel input[inputmode]')],
      i = L.indexOf(e.target),
      kn = e.target.dataset.n || '',
      zi = /^el\.\d+\.x$/.test(kn) && document.querySelector(`[data-n="${kn.replace(/x$/, 'lg')}"]`),
      zv = zi && document.querySelector(`[data-n="${kn.replace(/x$/, 'z')}"]`);
    if (zi && !zi.value && !zv.value) zi.focus();
    else if (
      !/^el\.\d+\.(z|lg)$/.test(kn) &&
      onglet === 'profil' &&
      i >= 0 &&
      i < L.length - 1 &&
      !L[i + 1].value &&
      L[i + 1].placeholder !== 'facultatif'
    )
      L[i + 1].focus();
    else {
      e.target.blur();
      afficherPage();
    }
  }
});

document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const a = b.dataset.a;
  if (a === 'suite') {
    $(`#tabs [data-tab="${b.dataset.v}"]`).click();
    return;
  }
  if (a !== 'vide' && a !== 'oterOp') confirmation = false;
  if (
    tousAngles &&
    (b.dataset.tab || ['add', 'sel', 'undo', 'redo', 'aller'].includes(a))
  )
    tousAngles = null;
  if (a === 'mbx') {
    messagesOuverts = !messagesOuverts;
    afficherMessages();
    dessiner();
    return;
  }
  if (a === 'mz') {
    montrerMessage(listeMessages[+b.dataset.k]);
    return;
  }
  if (zoneRouge && !/^z[po1]$/.test(b.id)) {
    zoneRouge = null;
    zoom.z = 1;
    zoom.x = zoom.y = 0;
  }
  if (b.dataset.tab || ['opn', 'detail', 'ong', 'etape', 'suiv', 'prec', 'fin', 'type', 'zone'].includes(a))
    montage = null;
  if (b.dataset.tab) {
    if (onglet === 'ops' && b.dataset.tab === 'ops') opOuverte = null;
    const rang = id => ONGLETS.findIndex(o => o[0] === id),
      sens = rang(b.dataset.tab) - rang(onglet);
    onglet = b.dataset.tab;
    opFiche = null;
    enRangement = false;
    enLecture = false;
    ajoutOuvert = false;
    outilOuvert = false;
    messagesOuverts = false;
    if (onglet === 'sim' || onglet === 'code' || onglet === 'ops') {
      if (!parcours) recalculerTout();
    }
    afficherEntete();
    afficherMessages();
    if (onglet === 'profil' && sens) traces.profil = performance.now();
    afficherPage();
    scrollTo(0, 0);
    if (sens) animerPage(sens);
  } else if (a === 'plusTouches') {
    donnees.plusTouches = !donnees.plusTouches;
    sauvegarder();
    afficherPage();
  } else if (a === 'ta') {
    tousAngles = tousAngles ? null : { ex: new Set() };
    zoom.vu = null;
    afficherMessages();
    afficherPage();
  } else if (a === 'taf') {
    tousAngles = null;
    afficherPage();
  } else if (a === 'tat' || a === 'tao') {
    donnees.ta[a === 'tat' ? 't' : 'ou'] = b.dataset.v;
    sauvegarder();
    afficherPage();
  } else if (a === 'tav') {
    const q = calculerAngles();
    memoriser();
    piece.el = q.el;
    tousAngles = null;
    elementChoisi = 0;
    toutAfficher();
  } else if (a === 'coin') {
    angleGorge = ((angleGorge - 1 + +b.dataset.v + 4) % 4) + 1;
    afficherPage();
  } else if (a === 'kc' || (a === 'add' && 'CR'.includes(b.dataset.t) && gorgeChoisie())) {
    memoriser();
    const g = piece.el[elementChoisi - 1],
      t = a === 'kc' ? b.dataset.v : b.dataset.t;
    g['k' + angleGorge] = t;
    if (t !== '-' && !(g['v' + angleGorge] > 0)) g['v' + angleGorge] = 0.5;
    toutAfficher();
    const f = document.querySelector(`[data-n="el.${elementChoisi - 1}.v${angleGorge}"]`);
    if (f) f.focus();
  } else if (a === 'trou') {
    const q = trouOublie(piece, contour);
    if (q) {
      memoriser();
      piece.dep = q.dep;
      piece.el = q.el.map(e => (e.id ? e : { ...e, id: nouvelIdElement() }));
      elementChoisi = 1;
      toutAfficher();
    }
  } else if (a === 'din76') {
    const i = elementChoisi - 1,
      id = piece.el[i].id,
      r = poserGorgeDin76(piece, contour, i);
    if (r.m) annoncer(r.m, 1);
    else {
      memoriser();
      piece.el = r.el.map(e => (e.id ? e : { ...e, id: nouvelIdElement() }));
      elementChoisi = piece.el.findIndex(e => e.id === id) + 1;
      toutAfficher();
    }
  } else if (a === 'kpaire') {
    memoriser();
    const g = piece.el[elementChoisi - 1],
      o = { 1: 4, 4: 1, 2: 3, 3: 2 }[angleGorge];
    g['k' + o] = g['k' + angleGorge];
    g['v' + o] = g['v' + angleGorge];
    toutAfficher();
  } else if (a === 'add') {
    memoriser();
    const t = b.dataset.t,
      q = { t, id: nouvelIdElement() };
    if (t === 'A')
      q.s =
        elementChoisi > 1 &&
        contour.raw.length &&
        contour.raw[contour.raw.length - 1].p1.z > contour.raw[contour.raw.length - 1].p0.z
          ? 'h'
          : 'a';
    // filetage ou gorge : sur le trait droit qu'on a choisi, sinon sur celui qui vient après
    if (t === 'T' || t === 'G') {
      let i = elementChoisi - 1;
      while (i > 0 && !estGeometrique(piece.el[i])) i--;
      q.sur = i >= 0 && 'lr'.includes(piece.el[i].t) ? 'last' : 'next';
    }
    if (t === 'P') q.sur = 'last';
    piece.el.splice(elementChoisi, 0, q);
    elementChoisi++;
    if (t === 'P') {
      contour = construireContour(piece);
      const k = flecheDuPoint(elementChoisi - 1),
        s = k >= 0 && segmentDe(k);
      if (s) poserPoint(elementChoisi - 1, k, { x: (s.p0.x + s.p1.x) / 2, z: (s.p0.z + s.p1.z) / 2 });
    }
    toutAfficher();
    const f =
      ((t === 'l' || t === 'r' || t === 'P') &&
        document.querySelector(`[data-n="el.${elementChoisi - 1}.lg"]`)) ||
      document.querySelector('main .el.sel input[inputmode]');
    if (f) f.focus();
  } else if (a === 'sel') {
    elementChoisi = +b.dataset.i;
    zoom.vu = null;
    angleGorge = 1;
    afficherMessages();
    afficherPage();
  } else if (a === 'aller') {
    const i = +b.dataset.i;
    onglet = 'profil';
    enLecture = false;
    elementChoisi = i + 1;
    zoom.vu = null;
    angleGorge = 1;
    afficherEntete();
    afficherMessages();
    afficherPage();
    const f =
      (b.dataset.f === 'z' && document.querySelector(`[data-n="el.${i}.lg"]`)) ||
      document.querySelector(`[data-n="el.${i}.${b.dataset.f}"]`) ||
      document.querySelector('main .el.sel input[inputmode]');
    if (f) {
      f.focus({ preventScroll: true });
      f.scrollIntoView({ block: 'center' });
    }
  } else if (a === 'garder') {
    memoriser();
    const i = elementChoisi - 1;
    if (contour.prov && contour.prov.has(i)) {
      piece.el[i].z = contour.prov.get(i);
      piece.el[i].lg = null;
    }
    toutAfficher();
  } else if (a === 'rm') {
    memoriser();
    piece.el.splice(elementChoisi - 1, 1);
    elementChoisi = Math.max(0, elementChoisi - 1);
    toutAfficher();
  } else if (a === 'undo') {
    const now = JSON.stringify([piece.dep, piece.el]);
    let h = null;
    while (historique.length) {
      h = JSON.parse(historique.pop());
      if (JSON.stringify([h[0], h[1]]) !== now) break;
    }
    if (h) {
      annulations.push(JSON.stringify([piece.dep, piece.el, elementChoisi]));
      [piece.dep, piece.el, elementChoisi] = h;
    }
    toutAfficher();
  } else if (a === 'redo') {
    if (annulations.length) {
      historique.push(JSON.stringify([piece.dep, piece.el, elementChoisi]));
      [piece.dep, piece.el, elementChoisi] = JSON.parse(annulations.pop());
    }
    toutAfficher();
  } else if (a === 'alt') {
    memoriser();
    const q = contour.alts[elementChoisi - 1];
    piece.el[q.key].alt = ((piece.el[q.key].alt || 0) + 1) % q.n;
    toutAfficher();
  } else if (a === 'selt') {
    montage = null;
    outilOuvert = true;
    outilChoisi = donnees.t.findIndex(t => t.id === +b.dataset.v);
    afficherPage();
    scrollTo(0, 0);
  } else if (a === 'sens') {
    const t = donnees.t[outilChoisi],
      v = b.dataset.v;
    if ((estOutilAGauche(t) ? 'g' : 'd') !== v) {
      t.sens = v;
      donnees.p.forEach(p =>
        (p.ops || []).forEach(o => {
          if (o.tool === t.id && OPS_AVEC_POINTS.includes(o.k)) echangerDepartArrivee(o);
        }),
      );
    }
    toutAfficher();
  } else if (a === 'addtVide') {
    nouvelOutil = null;
    const n = nouvelIdOutil(),
      q = {
        id: n,
        k: 'tour',
        cote: 'ext',
        nom: 'Nouvel outil',
        t: null,
        d: null,
        m: 3,
        plq: 'CNMG',
        kr: null,
        r: 0.8,
        marge: 2,
        nm: true,
      };
    montage = null;
    donnees.t.push(q);
    noterUtilisation(q);
    outilChoisi = donnees.t.length - 1;
    outilOuvert = true;
    toutAfficher();
    scrollTo(0, 0);
  } else if (a === 'rmt') {
    montage = null;
    outilOuvert = false;
    donnees.t.splice(outilChoisi, 1);
    toutAfficher();
  } else if (a === 'mon') {
    const id = +b.dataset.id;
    montage = { id, v: String(posteLibre()) };
    if (b.dataset.go) {
      onglet = 'outils';
      outilOuvert = true;
      enLecture = false;
      outilChoisi = donnees.t.findIndex(t => t.id === id);
      afficherEntete();
    }
    afficherPage();
    if (b.dataset.go) remonter();
    else {
      const m = $('#mt');
      if (m) m.scrollIntoView({ block: 'center' });
    }
  } else if (a === 'force') {
    codeForce = cleProgramme();
    afficherPage();
  } else if (a === 'mno') {
    montage = null;
    afficherPage();
  } else if (a === 'mok') {
    const n = posteTape(),
      t = montage && outilAtelier(montage.id);
    if (!n || !t) return;
    monter(t, n);
    montage = null;
    toutAfficher();
  } else if (a === 'dem') {
    montage = null;
    demonter(donnees.t[outilChoisi]);
    toutAfficher();
  } else if (a === 'opn') {
    opFiche = b.dataset.id;
    ficheNeuve = true;
    enRangement = false;
    afficherPage();
  } else if (a === 'finFiche') {
    opFiche = null;
    afficherPage();
  } else if (a === 'detail') {
    // de la fiche rapide à l'assistant complet, sur la bonne étape
    const o = piece.ops.find(q => q.id === opFiche);
    opOuverte = opFiche;
    opFiche = null;
    etapeOuverte = Math.max(0, etapesOperation(o).indexOf(b.dataset.v));
    curseurActif = 'a';
    afficherMessages();
    afficherPage();
    remonter();
  } else if (a === 'voirOp') {
    const n = parcours.ops.findIndex(x => x.o.id === b.dataset.id);
    $('#tabs [data-tab="sim"]').click();
    fraction = 0;
    rangMouvement = controle.mv.findIndex(m => m.n === n) + 1;
    enLecture = true;
    afficherAvancement();
    lancerLecture();
  } else if (a === 'oterOp') {
    if (!confirmation) confirmation = true;
    else {
      confirmation = false;
      piece.ops.splice(+b.dataset.i, 1);
      opFiche = null;
      toutAfficher();
      return;
    }
    afficherPage();
  } else if (a === 'ranger') {
    enRangement = !enRangement;
    afficherPage();
  } else if (a === 'etape' || a === 'suiv' || a === 'prec') {
    const o = piece.ops.find(q => q.id === opOuverte),
      n = etapesOperation(o).length,
      k = a === 'etape' ? +b.dataset.v : etapeOuverte + (a === 'suiv' ? 1 : -1);
    if (k >= n) opOuverte = null;
    else etapeOuverte = Math.max(0, k);
    curseurActif = 'a';
    afficherMessages();
    afficherPage();
    remonter();
  } else if (a === 'fin') {
    opOuverte = null;
    afficherMessages();
    afficherPage();
    remonter();
  } else if (a === 'tool') {
    const o = piece.ops.find(q => q.id === opOuverte);
    regrouperEnUnites(piece.ops)
      .find(u => u.ops.includes(o))
      .ops.forEach(q => {
        const g0 = opAGauche(q);
        q.tool = +b.dataset.v;
        if (opAGauche(q) !== g0) echangerDepartArrivee(q);
      });
    const x = outilAtelier(+b.dataset.v) || outilParId(+b.dataset.v);
    noterUtilisation(x);
    montage = x.nm ? { id: x.id, v: String(posteLibre()) } : null;
    toutAfficher();
    const m = $('#mt');
    if (m) m.scrollIntoView({ block: 'center' });
  } else if (a === 'ong') {
    opOuverte = b.dataset.id;
    curseurActif = 'a';
    afficherMessages();
    afficherPage();
    remonter();
  } else if (a === 'aj') {
    ajoutOuvert = true;
    afficherPage();
    remonter();
  } else if (a === 'noaj') {
    ajoutOuvert = false;
    afficherPage();
    remonter();
  } else if (a === 'type') {
    const o = { id: nouvelIdPiece(), k: b.dataset.k, tool: null, c: {} };
    o.tool = outilPourOperation(piece, contour, o, outilsParPreference());
    piece.ops.push(o);
    ajoutOuvert = false;
    opFiche = o.id;
    ficheNeuve = true;
    toutAfficher();
    remonter();
  } else if (a === 'zone') {
    const u = regrouperEnUnites(piece.ops).find(u => u.ops.some(o => o.id === b.dataset.id)),
      o = u.ops[u.ops.length - 1],
      q = pointsDe(o),
      n = JSON.parse(JSON.stringify(o)),
      L9 = q.v.length - 1,
      id = o.u || nouvelIdPiece();
    u.ops.forEach(x => (x.u = id));
    n.id = nouvelIdPiece();
    n.u = id;
    if (GORGES[o.k] && o.tr === 'eb') {
      n.tr = 'fin';
      for (const k of ['sf', 'sb', 'pas', 'rec']) delete n.c[k];
      n.cy = null;
    } // apres une ebauche de gorge : la finition des memes gorges
    else {
      n.pa = q.b > 0 && q.b < L9 && !estCleResiduel(q.v[q.b].k) ? q.v[q.b].k : null;
      n.pb = n.da = n.db = null;
    }
    piece.ops.splice(u.s + u.ops.length, 0, n);
    opOuverte = n.id;
    etapeOuverte = etapesOperation(n).indexOf(n.tr === 'fin' ? 'Conditions' : 'Points et sens');
    curseurActif = 'a';
    toutAfficher();
    remonter();
  } else if (a === 'which') {
    curseurActif = b.dataset.w;
    afficherPage();
  } else if (a === 'pt') {
    if (vuePoints) deplacerCurseur((curseurActif === 'a' ? vuePoints.Q.a : vuePoints.Q.b) + +b.dataset.v);
  } else if (a === 'dir') {
    const o = operationAuCurseur();
    o[b.dataset.k] = b.dataset.v;
    recalculerLeger();
    afficherMessages();
    afficherPage();
  } else if (a === 'resid') {
    const o = operationAuCurseur(),
      Z = residuelDe(o),
      q = pointsDe(o);
    if (!Z.length) return;
    const k = Z.findIndex(z => presDe(z.a, q.v[q.gl ? q.b : q.a]) && presDe(z.b, q.v[q.gl ? q.a : q.b])),
      z = Z[(k + 1) % Z.length];
    o.pa = q.gl ? z.kb : z.ka;
    o.pb = q.gl ? z.ka : z.kb;
    if (!q.gl) {
      o.da = o.db = null;
      if (o.dir === 'd' && o.k === 'rext') o.dir = 'l';
    }
    recalculerLeger();
    afficherMessages();
    afficherPage();
  } else if (a === 'ptraz') {
    const o = operationAuCurseur();
    o.pa = o.pb = o.da = o.db = null;
    recalculerLeger();
    afficherMessages();
    afficherPage();
  } else if (a === 'up' || a === 'dn') {
    const U = regrouperEnUnites(piece.ops),
      i = +b.dataset.i,
      j = i + (a === 'up' ? -1 : 1);
    [U[i], U[j]] = [U[j], U[i]];
    piece.ops = U.flatMap(u => u.ops);
    toutAfficher();
  } else if (a === 'rmop') {
    const i = +b.dataset.i,
      u = regrouperEnUnites(piece.ops).find(u => u.ops.includes(piece.ops[i])),
      k = u.ops.indexOf(piece.ops[i]),
      q = u.ops[k + 1] || u.ops[k - 1];
    piece.ops.splice(i, 1);
    opOuverte = q ? q.id : null;
    toutAfficher();
    remonter();
  } else if (a === 'rmu') {
    const u = regrouperEnUnites(piece.ops).find(u => u.ops.some(o => o.id === opOuverte));
    piece.ops = piece.ops.filter(o => !u.ops.includes(o));
    opOuverte = null;
    toutAfficher();
    remonter();
  } else if (a === 'auto') {
    lancerAutomatique();
  } else if (a === 'vide') {
    if (!confirmation) {
      confirmation = true;
      afficherPage();
      return;
    }
    confirmation = false;
    piece.ops = [];
    bilan = null;
    toutAfficher();
  } else if (a === 'play') {
    enLecture = !enLecture;
    if (enLecture && rangMouvement >= controle.mv.length) {
      rangMouvement = 0;
      fraction = 0;
    }
    afficherAvancement();
    if (enLecture) lancerLecture();
  } else if (a === 'st') {
    enLecture = false;
    fraction = 0;
    rangMouvement = Math.max(0, Math.min(controle.mv.length, rangMouvement + +b.dataset.v));
    dessiner();
    afficherAvancement();
  } else if (a === 'go') {
    fraction = 0;
    rangMouvement = controle.mv.findIndex(m => m.n === +b.dataset.v) + 1;
    enLecture = true;
    afficherAvancement();
    lancerLecture();
    scrollTo(0, 0);
  } else if (a === 'vit') {
    donnees.vit = +b.dataset.v;
    sauvegarder();
    afficherPage();
  } else if (a === 'copy') copierTexte(programme.L.join('\n'), b);
  else if (a === 'dl')
    telecharger(
      (texteMachine(piece.nom || '').replace(/[^A-Z0-9]+/g, '_') || 'PIECE') +
        ({ siem: '.MPF', iso: '.txt' }[donnees.post] || '.nc'),
      programme.L.join('\r\n') + '\r\n',
    );
  else if (a === 'imp') $('#file').click();
});

addEventListener('resize', dessiner);
verifierOutils(piece);
toutAfficher();
