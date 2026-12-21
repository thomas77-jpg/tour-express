// Tour Express - Tourelle et outils
//
// Outils montés et non montés, montage sur un poste, import d'une liste d'outils.

const outilParId = id => donnees.t.find(t => t.id === id);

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
  nettoyerTourelle();
}

const nouvelIdOutil = (L = []) =>
  1 +
  Math.max(
    0,
    ...donnees.t.map(t => t.id),
    ...L.map(t => t.id),
    ...donnees.p.flatMap(p => (p.ops || []).map(o => +o.tool || 0)),
  );

// petit dessin de l'outil, oriente comme sur la machine : mandrin a gauche, pointe a droite
const descriptionOutil = t =>
  t.k === 'tour'
    ? `${estOutilAGauche(t) ? '→ ' : ''}${t.plq} · R${nombreTexte(t.r)} · plonge ${nombreTexte(Math.max(0, anglePlongee(t) - (t.marge ?? 2)))}°`
    : t.k === 'gorge'
      ? `largeur ${nombreTexte(t.w)}`
      : t.k === 'foret'
        ? `${FORETS[t.ft][0]} Ø${nombreTexte(t.dia)}`
        : t.k === 'degag'
          ? `45°, largeur ${nombreTexte(t.w)}`
          : 'filetage 60°';
