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
const SANS_EFFET = ['nm', 'lu', 'nom', 'porte', 'ref'];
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
