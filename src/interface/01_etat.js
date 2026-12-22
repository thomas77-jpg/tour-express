// Tour Express - État et sauvegarde
//
// Toutes les variables partagées par les écrans, la sauvegarde dans le navigateur
// et les petites fonctions qui fabriquent les champs de saisie.

// Raccourci : premier élément de la page qui correspond.
const $ = s => document.querySelector(s);

// Nom de la sauvegarde dans le navigateur (différent de celui de la V22).
const CLE_SAUVEGARDE = 'tour-express';

// Identifiant unique d'un élément du profil.
const nouvelIdElement = () => 'e' + Math.random().toString(36).slice(2, 9);

// Identifiant unique d'une pièce ou d'une opération.
const nouvelIdPiece = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Première pièce d'exemple.
const pieceAxe = () => ({
  id: nouvelIdPiece(),
  nom: 'Axe exemple',
  brut: { d: 50, d0: null, sur: 1, sortie: 95, mat: 'acier' },
  dep: { x: 0, z: 0 },
  el: [
    { t: 'u', x: 20 },
    { t: 'C', v: 1.5 },
    { t: 'T', sur: 'next', p: 2.5, nt: 1 },
    { t: 'l', z: 21 },
    { t: 'G', sur: 'next', w: 4, d: 2 },
    { t: 'l', z: 25 },
    { t: 'u', x: 30 },
    { t: 'C', v: 1 },
    { t: 'l', z: 50 },
    { t: 'R', v: 2 },
    { t: 'u', x: 36 },
    { t: 'ul', x: 44, z: 65 },
    { t: 'l', z: 80 },
  ],
});

// Tout ce qui est sauvegardé : p = pièces, t = outils, post = commande choisie, ta = réglage de « Tous les angles ».
let donnees = { p: [], t: outilsParDefaut(), post: 'haas', ta: { t: 'C', v: 0.5, ou: 'a' }, machine: { mode: 'piece', x: null, z: null } };

// Un numéro de programme par pièce : celles qui n'en ont pas prennent le premier libre.
function numeroterPieces() {
  const pris = new Set(donnees.p.map(p => +p.no).filter(n => n > 0));
  for (const p of donnees.p)
    if (!(+p.no > 0)) {
      let n = 1;
      while (pris.has(n)) n++;
      pris.add(n);
      p.no = n;
    }
}

// La pièce ouverte.
let piece;

// Écran affiché. Onglets : brut, profil, outils, ops, sim, code. Autres écrans : accueil, nouvelle,
// charger, parametres, fiche.
let onglet = 'accueil';

// Élément du profil choisi (0 = point de départ, 1 = premier élément...).
let elementChoisi = 0;

// Rang de l'outil ouvert dans l'onglet Outils.
let outilChoisi = 0;

// Résultat de construireContour pour la pièce ouverte.
let contour;

// Résultat de genererParcours (null tant que le calcul n'est pas fait).
let parcours = null;

// Programme en code G (résultat de ecrireProgramme).
let programme = null;

// Résultat de la simulation (controlerProgramme).
let controle = null;

// Mouvement affiché dans la simulation.
let rangMouvement = 0;
let enLecture = false;
let sauvegardeOk = true;

// Case « Changer ce Z décale toute la suite ».
let decalerSuite = false;

// Vrai quand un bouton de suppression attend un deuxième appui.
let confirmation = false;
let minuteur = 0;

// Numéro du dernier calcul demandé : un calcul dépassé par un plus récent est abandonné.
let numeroCalcul = 0;

// Identifiant de l'opération ouverte dans l'assistant.
let opOuverte = null;

// Opération dont la fiche rapide est ouverte (la feuille qui monte du bas, dans Usinage).
let opFiche = null;

// Vrai juste à l'ouverture de la fiche : elle ne monte qu'une fois, pas à chaque recalcul.
let ficheNeuve = false;

// Vrai pendant « Changer l'ordre » des opérations.
let enRangement = false;

// Matière au début de chaque opération, pour revenir vite en arrière.
let imagesSimu = [];

// Complète une pièce lue dans la sauvegarde ou un fichier (valeurs manquantes, anciens formats).
const normaliserPiece = p => {
  p.brut = p.brut || {};
  p.dep = p.dep || { x: 0, z: 0 };
  p.el = p.el || [];
  p.ops = p.ops || [];
  p.el.forEach(e => {
    e.id = e.id || nouvelIdElement();
  });
  p.id = p.id || nouvelIdPiece();
  if (!MATIERES[p.brut.mat]) p.brut.mat = 'acier';
  if (p.el.some(e => e.t === 'G' && e.d > 0 && !estNombre(e.df)))
    try {
      for (const g of construireContour(p).GV) {
        const e = p.el[g.i];
        if (!estNombre(e.df) && e.d > 0) {
          const c = ajouter(g.o, g.n, g.d);
          e.df = Math.round((g.sd === 'face' ? -c.z : 2 * c.x) * 1e4) / 1e4;
          delete e.d;
        }
      }
    } catch (x) {}
  if (!p.v4) {
    try {
      const c = construireContour(p);
      if (p.auto !== false && !c.E.length && c.turn.length) p.ops = gammeAutomatique(p, c, donnees.t);
    } catch (e) {}
    p.v4 = 1;
    p.auto = false;
  }
  return p;
};

// Jamais deux outils montés sur le même poste : le deuxième est démonté.
function nettoyerTourelle() {
  const u = new Set();
  for (const t of donnees.t) {
    if (t.nm) continue;
    if (!(t.t > 0) || u.has(t.t)) t.nm = true;
    else u.add(t.t);
  }
}

// Écrit tout dans le navigateur.
function sauvegarder() {
  donnees.cur = piece.id;
  try {
    localStorage.setItem(CLE_SAUVEGARDE, JSON.stringify(donnees));
    sauvegardeOk = true;
  } catch (e) {
    sauvegardeOk = false;
  }
}

// Rend un texte sans danger dans du HTML.
const echapper = s =>
  String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Nombre écrit avec une virgule, vide si ce n'est pas un nombre.
const nombreTexte = v => (estNombre(v) ? String(Math.round(v * 1000) / 1000).replace('.', ',') : '');

// Les champs portent un chemin : « brut.d » (dans la pièce) ou « @t.3.r » (dans les données générales).
const racineChamp = k => (k[0] === '@' ? [donnees, k.slice(1)] : [piece, k]);

// Lit la valeur au bout du chemin.
const lireChamp = k => {
  const [r, q] = racineChamp(k);
  return q.split('.').reduce((o, a) => (o == null ? o : o[a]), r);
};

// Écrit la valeur au bout du chemin.
function ecrireChamp(k, v) {
  const [r, q] = racineChamp(k),
    a = q.split('.'),
    l = a.pop();
  a.reduce((o, b) => o[b] ?? (o[b] = {}), r)[l] = v;
}

// Champ en grand : le nom et sa précision à gauche, la valeur à droite.
const champGrand = (k, nom, precision, ph = '') =>
  `<label class="champ-grand"><span><b>${nom}</b><small>${precision}</small></span><input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" data-n="${k}" value="${nombreTexte(lireChamp(k))}" placeholder="${echapper(ph)}"></label>`;

// Champ de saisie d'un nombre.
const champNombre = (k, l, u = 'mm', ph = '', pre = '') =>
  `<label>${l}${u ? ' (' + u + ')' : ''}<span class="pre">${pre ? `<i>${pre}</i>` : ''}<input type="text" inputmode="decimal" enterkeyhint="next" autocomplete="off" data-n="${k}" value="${nombreTexte(lireChamp(k))}" placeholder="${echapper(ph)}"></span></label>`;

// Case à cocher.
const champCase = (k, l) =>
  `<label class="ck"><input type="checkbox" data-c="${k}" ${lireChamp(k) ? 'checked' : ''}>${l}</label>`;

// Liste de choix.
const champListe = (k, l, o, v = lireChamp(k)) =>
  `<label>${l}<select data-s="${k}">${o.map(([a, b]) => `<option value="${echapper(a)}" ${String(v ?? '') === String(a) ? 'selected' : ''}>${echapper(b)}</option>`).join('')}</select></label>`;

// Durée en minutes et secondes.
const dureeTexte = s => {
  s = Math.round(s);
  return s >= 60 ? Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s' : s + ' s';
};
const remonter = () => scrollTo(0, 0);

// États précédents du profil, pour Annuler.
let historique = [];

// États annulés, pour Rétablir.
let annulations = [];

// Retient l'état du profil avant une modification.
const memoriser = () => {
  annulations = [];
  historique.push(JSON.stringify([piece.dep, piece.el, elementChoisi]));
  if (historique.length > 40) historique.shift();
};

// Nombre tapé (virgule ou point acceptés), ou null.
const valeurSaisie = e => {
  const s = e.value.trim().replace(',', '.');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? +s : null;
};
let numeroSortieChamp = 0;
