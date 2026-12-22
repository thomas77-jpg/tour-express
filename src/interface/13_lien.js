// Tour Express - Pièce reçue par un lien
//
// Plan Express (l'appli qui lit les plans en photo) ouvre Tour Express avec la pièce écrite dans
// l'adresse, après « #piece= ». Cette partie de l'adresse reste dans le navigateur : elle n'est
// jamais envoyée au site. Comme un lien peut venir de n'importe où, on ne reprend que les champs
// connus, un par un, et on vérifie chaque valeur.

// Champs gardés pour chaque type d'élément du profil : n = nombre.
const CHAMPS_LIEN = {
  C: ['v'],
  R: ['v'],
  A: ['x', 'z', 'r', 'cx', 'cz'],
  T: ['p', 'nt', 'l'],
  G: ['w', 'df'],
};
const CHAMPS_FLECHE = ['x', 'z', 'a'];

const nombreDuLien = v => (estNombre(v) && Math.abs(v) < 1e5 ? v : null);

// Lit la pièce d'une adresse. Renvoie null si le lien n'est pas bon.
function pieceDuLien(adresse) {
  const m = /^#piece=([\w-]{10,60000})$/.exec(adresse);
  if (!m) return null;
  try {
    const octets = Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)),
      q = JSON.parse(new TextDecoder().decode(octets));
    if (!Array.isArray(q.el) || !q.el.length || q.el.length > 400) return null;
    const el = q.el.map(e => {
      const champs = Object.hasOwn(DIRECTIONS, e.t) ? CHAMPS_FLECHE : Object.hasOwn(CHAMPS_LIEN, e.t) ? CHAMPS_LIEN[e.t] : null;
      if (!champs) throw 0;
      const r = { t: e.t };
      for (const k of champs) if (e[k] !== undefined) r[k] = nombreDuLien(e[k]);
      if (e.t === 'A') r.s = e.s === 'h' ? 'h' : 'a';
      if (e.t === 'T' || e.t === 'G') r.sur = 'next';
      return r;
    });
    return normaliserPiece({
      nom: nomLibre(String(q.nom || 'Pièce scannée').slice(0, 60)),
      brut: { d: null, d0: null, sur: 1, sortie: null, mat: Object.hasOwn(MATIERES, q.brut?.mat) ? q.brut.mat : 'acier' },
      dep: { x: nombreDuLien(q.dep?.x) || 0, z: nombreDuLien(q.dep?.z) || 0 },
      el,
      nmax: donnees.nmaxDefaut > 0 ? donnees.nmaxDefaut : undefined,
      v4: 1,
      auto: false,
    });
  } catch (e) {
    return null;
  }
}

// Ajoute la pièce du lien à la bibliothèque et l'ouvre sur le brut, qu'il reste à remplir.
function recevoirLien() {
  if (!location.hash.startsWith('#piece=')) return;
  const p = pieceDuLien(location.hash);
  // l'adresse est nettoyée tout de suite : recharger la page n'ajoute pas la pièce une deuxième fois
  history.replaceState(history.state, '', location.pathname + location.search);
  if (!p) {
    annoncer("Ce lien ne contient pas de pièce lisible. Renvoie-la depuis Plan Express.", true);
    return;
  }
  donnees.p.push(p);
  ouvrirPiece(p, 'brut');
  sauvegarder();
  annoncer('« ' + p.nom + ' » reçue de Plan Express. Choisis le brut.');
}

recevoirLien();
addEventListener('hashchange', recevoirLien);
