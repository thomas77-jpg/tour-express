// Tour Express - Tourelle et outils
//
// Outils montés et non montés, montage sur un poste, import d'une liste d'outils.

// ---------- outils de l'atelier et outils de la pièce
//
// donnees.t : la liste de l'atelier, commune à toutes les pièces.
// piece.outils : copie des outils utilisés par la pièce, refaite à chaque calcul. Si un outil de
// l'atelier change ensuite, la pièce garde sa copie, donc son programme, tant que l'utilisateur
// n'a pas choisi. piece.figes : absent = suit l'atelier, 'aVoir' = différence trouvée à l'ouverture,
// 'oui' = l'utilisateur garde les outils de la pièce.

const outilAtelier = id => donnees.t.find(t => t.id === id);

// Un outil, tel que la pièce ouverte l'utilise.
const outilParId = id => {
  const copie = piece.figes && (piece.outils || []).find(t => t.id === id);
  return copie || outilAtelier(id);
};

// Tous les outils à donner aux calculs de la pièce ouverte.
const outilsDeLaPiece = () => {
  if (!piece.figes) return donnees.t;
  const copies = piece.outils || [];
  return [...copies, ...donnees.t.filter(t => !copies.some(c => c.id === t.id))];
};

// Compare deux outils sans tenir compte de ce qui ne change pas le programme.
const SANS_EFFET = ['nm', 'lu', 'nom', 'porte', 'ref', 'prof'];
const empreinteOutil = t =>
  JSON.stringify(
    Object.keys(t)
      .filter(k => !SANS_EFFET.includes(k) && t[k] !== null && t[k] !== undefined && !(k === 'sens' && t[k] === 'd'))
      .sort()
      .map(k => [k, t[k]]),
  );

// Outils de la pièce qui ne sont plus les mêmes dans l'atelier : [{ avant, maintenant }].
const outilsChanges = p =>
  (p.outils || [])
    .filter(c => (p.ops || []).some(o => o.tool === c.id))
    .map(c => ({ avant: c, maintenant: outilAtelier(c.id) }))
    .filter(q => !q.maintenant || empreinteOutil(q.avant) !== empreinteOutil(q.maintenant));

function verifierOutils(p) {
  if (p.figes === 'oui') return;
  if (outilsChanges(p).length) p.figes = 'aVoir';
  else delete p.figes;
}

// Refait la copie des outils utilisés. Une pièce figée garde les siens ; seuls les nouveaux s'ajoutent.
function copierOutils() {
  const utilises = [...new Set(piece.ops.map(o => o.tool))],
    copie = t => {
      const { nm, lu, ...q } = t;
      return JSON.parse(JSON.stringify(q));
    };
  if (!piece.figes) piece.outils = utilises.map(outilAtelier).filter(Boolean).map(copie);
  else
    for (const id of utilises)
      if (!piece.outils.some(t => t.id === id) && outilAtelier(id)) piece.outils.push(copie(outilAtelier(id)));
}

// Montage d'un outil en cours (id de l'outil, poste tapé).
let montage = null;

// Outils sur la tourelle, par poste.
const outilsMontes = () => donnees.t.filter(t => !t.nm).sort((a, b) => a.t - b.t);

// Inventaire : outils non montés, les derniers utilisés d'abord.
const outilsNonMontes = () =>
  donnees.t
    .map((t, i) => [t, i])
    .filter(([t]) => t.nm)
    .sort((a, b) => (b[0].lu || 0) - (a[0].lu || 0) || a[1] - b[1])
    .map(q => q[0]);

// Montés d'abord, puis les autres.
const outilsParPreference = () => [...donnees.t.filter(t => !t.nm), ...outilsNonMontes()];
const posteLibre = () => {
  let n = 1;
  while (donnees.t.some(t => !t.nm && t.t === n)) n++;
  return n;
};
const noterUtilisation = t => {
  t.lu = Math.max(Date.now(), 1 + Math.max(0, ...donnees.t.map(x => x.lu || 0)));
};
const demonter = t => {
  t.nm = true;
  noterUtilisation(t);
};

// Monte un outil sur un poste ; celui qui y était passe dans les non montés.
const monter = (t, n) => {
  const a = donnees.t.find(x => x !== t && !x.nm && x.t === n);
  if (a) demonter(a);
  delete t.nm;
  t.t = t.d = n;
};

const posteTape = () => {
  const v = String(montage.v).trim();
  return /^\d{1,2}$/.test(v) && +v > 0 ? +v : null;
};
const htmlMontageBas = () => {
  const n = posteTape(),
    a = n && donnees.t.find(x => x.id !== montage.id && !x.nm && x.t === n);
  return `<p style="margin:8px 0 0;font-weight:600;color:var(--warn)">${n ? (a ? 'T' + n + ' ' + echapper(a.nom) + ' passe dans les non montés' : '') : 'Poste de 1 à 99'}</p><div class="row"><button class="pri" data-a="mok" ${n ? '' : 'disabled'}>${n ? 'Monter sur T' + n : 'Monter'}</button><button data-a="mno">Annuler</button></div>`;
};

const htmlMontage = () =>
  `<div class="el" id="mt" style="margin-top:10px"><label>Poste de tourelle<input type="text" inputmode="numeric" enterkeyhint="done" autocomplete="off" id="mp" value="${echapper(montage.v)}"></label><div id="mtx">${htmlMontageBas()}</div></div>`;

const alertesNonMontes = () =>
  [...new Set(piece.ops.map(o => outilParId(o.tool)).filter(t => t && t.nm))].map(t => ({
    id: t.id,
    m: t.nom + " n'est pas monté sur la tourelle",
  }));

// Ajoute les outils d'un fichier sans écraser les siens.
function importerOutils(L, ps) {
  const K = ({ t, d, nm, lu, ...q }) =>
      JSON.stringify(
        Object.keys(q)
          .sort()
          .map(k => [k, q[k] ?? null]),
      ),
    df = outilsParDefaut(),
    vierge = donnees.p.every(p => ['Axe exemple', 'Pièce du manuel'].includes(p.nom)),
    neuf = y => vierge && df.some(z => z.id === y.id && K(z) === K(y) && z.t === y.t && !y.nm && z.d === y.d),
    ids = new Set(L.map(x => x.id)),
    map = new Map();
  let nid = nouvelIdOutil(L);
  for (const x0 of L) {
    const x = { ...x0 },
      i = donnees.t.findIndex(y => y.id === x.id);
    if (i >= 0) {
      const y = donnees.t[i];
      if (neuf(y)) {
        donnees.t[i] = x;
        continue;
      }
      if (K(x) === K(y)) continue;
      map.set(x.id, nid);
      x.id = nid++;
      x.nm = true;
    } else if (!x.nm) {
      const c = donnees.t.find(y => !y.nm && y.t === x.t);
      if (c) {
        if (neuf(c) && !ids.has(c.id)) c.nm = true;
        else x.nm = true;
      }
    }
    donnees.t.push(x);
  }
  ps.forEach(p =>
    (p.ops || []).forEach(o => {
      if (map.has(o.tool)) o.tool = map.get(o.tool);
    }),
  );
  ps.forEach(p =>
    (p.outils || []).forEach(t => {
      if (map.has(t.id)) t.id = map.get(t.id);
    }),
  );
  nettoyerTourelle();
}

const nouvelIdOutil = (L = []) =>
  1 +
  Math.max(
    0,
    ...donnees.t.map(t => t.id),
    ...donnees.p.flatMap(p => (p.outils || []).map(t => t.id)),
    ...L.map(t => t.id),
    ...donnees.p.flatMap(p => (p.ops || []).map(o => +o.tool || 0)),
  );

// Retrait des deux coins d'un outil à tronçonner incliné, pour les dessins : [côté mandrin, côté pointe].
const coinsCoupe = (t, largeur) => {
  const pente = penteTronc(t) ? (largeur * penteTronc(t)) / t.w : 0;
  return t.pointe === 'b' ? [0, pente] : [pente, 0];
};

// petit dessin de l'outil, oriente comme sur la machine : mandrin a gauche, pointe a droite
const descriptionOutil = t =>
  t.k === 'tour'
    ? `${estOutilAGauche(t) ? '→ ' : ''}${t.plq} · R${nombreTexte(t.r)} · plonge ${nombreTexte(Math.max(0, anglePlongee(t) - (t.marge ?? 2)))}°`
    : t.k === 'gorge'
      ? `largeur ${nombreTexte(t.w)}${penteTronc(t) ? `, coupe à ${nombreTexte(t.ang)}°` : ''}`
      : t.k === 'foret'
        ? `${FORETS[t.ft][0]} Ø${nombreTexte(t.dia)}`
        : t.k === 'degag'
          ? `45°, largeur ${nombreTexte(t.w)}`
          : 'filetage 60°';

// ---------- créer ou remplir un outil d'après ses références
//
// La lecture des codes est dans src/moteur/15_references.js.
const SAISIE_REF = 'autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"';

// Outil en cours de création, ou null : { ref, porte, cote, tronc }.
let nouvelOutil = null;

// Code à gauche, ce qu'il veut dire à droite.
const htmlLignesRef = lignes => lignes.map(([code, sens]) => `<dt>${code ? `<b>${echapper(code)}</b>` : ''}</dt><dd>${echapper(sens)}</dd>`).join('');
const htmlAlertesRef = alertes => alertes.map(a => `<p class="alerte">${echapper(a)}</p>`).join('');

// L'outil que donneraient les références tapées, avec un nom et les valeurs habituelles pour le reste.
function outilDesReferences(n) {
  const lu = lireReferences(n.ref, n.porte),
    q = { k: 'tour', cote: n.cote, m: 3, ...lu.outil };
  if (q.k === 'tour') {
    q.plq = q.plq || 'CNMG';
    q.r = q.r ?? 0.8;
    q.marge = 2;
  }
  const bout = q.cote === 'int' ? ' int.' : ' ext.',
    forme = nettoyerRef(n.ref).slice(0, 4);
  q.nom =
    q.k === 'gorge'
      ? (n.tronc && q.cote === 'ext' ? 'Tronçonnage ' : 'Gorge' + bout + ' ') + nombreTexte(q.w) + ' mm'
      : q.k === 'filet'
        ? 'Filetage' + bout
        : forme + (lu.outil.r ? ' R' + nombreTexte(q.r) : '') + bout + (q.sens === 'g' ? ' à gauche' : '');
  q.ref = n.ref.trim().toUpperCase();
  if (n.porte.trim()) q.porte = n.porte.trim().toUpperCase();
  return { q, lu };
}

function htmlLecture() {
  const n = nouvelOutil,
    { q, lu } = outilDesReferences(n),
    { plaquette, porte } = lu,
    segment = (action, choix, actif) => `<div class="seg">${choix.map(([v, l]) => `<button data-a="${action}" data-v="${v}" aria-pressed="${v === actif}">${l}</button>`).join('')}</div>`;
  const inconnues = [
    nettoyerRef(n.ref).length > 3 && !plaquette && 'Je ne reconnais pas cette plaquette. Je lis les codes ISO (DNMG 15 06 08), le filetage (16ER 1.50 ISO) et les gorges MGMN et N123. Pour une autre marque, crée l\'outil sans référence.',
    nettoyerRef(n.porte).length > 4 && !lirePorteOutil(n.porte) && 'Je ne reconnais pas ce porte-outil : il ne sera gardé que comme note.',
  ].filter(Boolean);
  const reconnu = plaquette && plaquette.outil.k;
  return `${htmlAlertesRef([...inconnues, ...lu.alertes])}${reconnu ? `<div class="el tete-outil">${dessinOutil(q, 72)}<h2>${echapper(q.nom)}</h2></div>` : ''}${reconnu && !lu.outil.cote ? segment('coteRef', [['ext', 'Extérieur'], ['int', 'Intérieur']], n.cote) : ''}${reconnu && q.k === 'gorge' && q.cote === 'ext' ? segment('troncRef', [['', 'Gorges'], ['1', 'Tronçonnage']], n.tronc ? '1' : '') : ''}${
    reconnu ? `<button class="pri grand" data-a="creerRef" ${lu.complet ? '' : 'disabled'}>${lu.complet ? 'Créer cet outil' : plaquette.reste ? 'Il manque ' + plaquette.reste : 'Référence à corriger'}</button>` : ''
  }${
    reconnu || porte
      ? `<div class="el lecture">${plaquette && plaquette.lignes.length ? `<h3>Plaquette</h3><dl>${htmlLignesRef(plaquette.lignes)}</dl>` : ''}${porte ? `<h3>Porte-outil</h3><dl>${htmlLignesRef(porte.lignes)}</dl>` : ''}</div>`
      : ''
  }`;
}

function pageNouvelOutil() {
  const n = nouvelOutil;
  return `<button class="retour" data-a="outils-liste">${icone('retour')}Outils</button><h2>Nouvel outil</h2>
<div class="el"><label>Référence de la plaquette<input type="text" id="refPlq" ${SAISIE_REF} value="${echapper(n.ref)}" placeholder="DNMG 15 06 08"></label>
<label style="margin-top:12px">Référence du porte-outil (facultatif)<input type="text" id="refPorte" ${SAISIE_REF} value="${echapper(n.porte)}" placeholder="PDJNR 2525 M15"></label>
<p class="hint" style="margin:10px 0 0">La plaquette donne la forme et le rayon. Le porte-outil donne l'angle d'attaque et le sens.</p></div>
<div id="lecture">${htmlLecture()}</div>
<button class="grand" data-a="addtVide" style="margin-top:12px">Créer sans référence</button>`;
}

// Dans la fiche d'un outil : ce que disent ses références, si la fiche dit autre chose.
const NOMS_REGLAGES = { plq: 'forme', r: 'rayon', la: 'arête', kr: 'attaque', sens: 'sens', cote: 'travail', w: 'largeur', dmin: 'Ø mini', k: 'type' };
function ecartsReference(t) {
  const lu = lireReferences(t.ref, t.porte, t.m);
  // une référence incomplète ou une plaquette d'un autre genre : on ne propose rien
  if (!lu.plaquette && !lu.porte) return null;
  if (t.ref && lu.plaquette && !lu.plaquette.complet) return { lu, ecarts: [] };
  if (!lu.plaquette && t.k !== 'tour') return null;
  const actuel = { sens: 'd', ...t, kr: t.kr || (t.k === 'tour' ? PLAQUETTES[lu.outil.plq || t.plq][1] : null) },
    ecarts = Object.keys(lu.outil).filter(k => actuel[k] !== lu.outil[k] && !(k === 'dmin' && t.dmin > 0));
  return { lu, ecarts };
}
function htmlLectureFiche(t) {
  const e = ecartsReference(t);
  if (!e) return '';
  const dire = k => {
    const v = e.lu.outil[k];
    return `<li>${NOMS_REGLAGES[k]} : <b>${echapper(typeof v === 'number' ? nombreTexte(v) + (k === 'kr' ? '°' : ' mm') : { ext: 'extérieur', int: 'intérieur', d: 'vers le mandrin', g: 'vers la pointe', tour: 'plaquette', gorge: 'gorge', filet: 'filetage' }[v] || v)}</b></li>`;
  };
  return `${htmlAlertesRef(e.lu.alertes)}${e.ecarts.length ? `<div class="el bilan"><b>D'après la référence</b><ul>${e.ecarts.map(dire).join('')}</ul><button class="pri large" data-a="remplirRef">Remplir la fiche</button></div>` : ''}`;
}

document.addEventListener('input', e => {
  const t = e.target;
  if (nouvelOutil && (t.id === 'refPlq' || t.id === 'refPorte')) {
    nouvelOutil[t.id === 'refPlq' ? 'ref' : 'porte'] = t.value;
    $('#lecture').innerHTML = htmlLecture();
  } else if (/^@t\.\d+\.(ref|porte)$/.test(t.dataset.x || ''))
    // après l'enregistrement du champ, fait par interface.js
    setTimeout(() => {
      const z = $('#lectureFiche');
      if (z && donnees.t[outilChoisi]) z.innerHTML = htmlLectureFiche(donnees.t[outilChoisi]);
    });
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'),
    a = b && (b.dataset.a || (b.dataset.tab && 'onglet'));
  if (a === 'outils-liste' || a === 'onglet') nouvelOutil = null;
  else if (a === 'addt') {
    nouvelOutil = { ref: '', porte: '', cote: 'ext', tronc: false };
    montage = null;
    afficherPage();
    scrollTo(0, 0);
    $('#refPlq').focus();
  } else if (a === 'coteRef' || a === 'troncRef') {
    if (a === 'coteRef') nouvelOutil.cote = b.dataset.v;
    else nouvelOutil.tronc = !!b.dataset.v;
    $('#lecture').innerHTML = htmlLecture();
  } else if (a === 'creerRef') {
    const { q } = outilDesReferences(nouvelOutil),
      outil = { id: nouvelIdOutil(), t: null, d: null, nm: true, ...q };
    nouvelOutil = null;
    donnees.t.push(outil);
    noterUtilisation(outil);
    outilChoisi = donnees.t.length - 1;
    outilOuvert = true;
    toutAfficher();
    scrollTo(0, 0);
  } else if (a === 'remplirRef') {
    const t = donnees.t[outilChoisi],
      r = ecartsReference(t);
    if (r.lu.outil.plq && r.lu.outil.plq !== t.plq && !r.lu.outil.kr) t.kr = null;
    for (const k of r.ecarts) t[k] = r.lu.outil[k];
    if (t.k === 'tour') t.marge = t.marge ?? 2;
    // le nom donné par l'appli suit la nouvelle plaquette ; un nom tapé à la main ne bouge pas
    if (/^[A-Z]{4} R[\d,]+ (ext|int)\./.test(t.nom) || t.nom === 'Nouvel outil') t.nom = outilDesReferences({ ref: t.ref || '', porte: t.porte || '', cote: t.cote }).q.nom || t.nom;
    toutAfficher();
  }
});
