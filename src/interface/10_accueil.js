// Tour Express - Accueil, bibliothèque de pièces et paramètres
//
// L'écran de démarrage (Nouvelle pièce, Charger, Paramètres), la liste des pièces enregistrées,
// le partage d'une pièce, et le choix quand les outils de l'atelier ont changé.

const nouvellePiece = { nom: '', mat: null }; // ce qui est tapé dans l'écran « Nouvelle pièce »
let rechercheePiece = ''; // texte cherché dans « Charger »
let pieceDepliee = null; // pièce dont les actions sont ouvertes
let pieceASupprimer = null; // pièce qui attend un deuxième appui
let etatMaj = ''; // réponse de « Chercher une mise à jour »

// ---------- passer d'un écran à l'autre

// En quittant l'accueil on ajoute une étape à l'historique du navigateur : le bouton Retour du
// téléphone ramène alors à l'accueil au lieu de fermer l'appli.
function allerA(ecran) {
  if (onglet === 'accueil' && ecran !== 'accueil')
    try {
      history.pushState({ tourExpress: 1 }, '');
    } catch (e) {}
  onglet = ecran;
  enLecture = false;
  opOuverte = opFiche = null;
  enRangement = false;
  ajoutOuvert = false;
  outilOuvert = false;
  messagesOuverts = false;
  montage = null;
  tousAngles = null;
  pieceDepliee = pieceASupprimer = null;
  etatMaj = '';
  afficherEntete();
  afficherMessages();
  afficherPage();
  remonter();
  if (ecran === 'profil') traces.profil = performance.now();
  if (ecran !== 'guide') animerPage(ecran === 'accueil' ? -1 : 1);
}
addEventListener('popstate', () => {
  if (onglet === 'accueil') return;
  // une opération est ouverte : le bouton Retour la ferme, sans quitter la pièce
  if (onglet === 'ops' && (opFiche || opOuverte)) {
    opFiche = opOuverte = null;
    try {
      history.pushState({ tourExpress: 1 }, '');
    } catch (e) {}
    afficherMessages();
    afficherPage();
    return;
  }
  allerA('accueil');
});

// Message court en haut de l'écran, qui s'efface tout seul.
let minuteurAnnonce = 0;
function annoncer(texte, erreur) {
  const a = $('#annonce');
  a.textContent = texte;
  a.className = erreur ? 'e' : '';
  a.hidden = false;
  clearTimeout(minuteurAnnonce);
  minuteurAnnonce = setTimeout(() => (a.hidden = true), 5000);
}

// ---------- pièces

// Ouvre une pièce : remet à zéro tout ce qui concernait la précédente.
function ouvrirPiece(p, ecran) {
  piece = p;
  changementMatiere = null;
  elementChoisi = 0;
  historique = [];
  annulations = [];
  brutCreux = false;
  bilan = null;
  zoom.z = 1;
  zoom.x = zoom.y = 0;
  verifierOutils(p);
  (donnees.vus = donnees.vus || {})[p.id] = Date.now();
  if (ecran) {
    recalculerLeger(); // avant d'afficher : les écrans lisent le contour de la pièce ouverte
    allerA(ecran);
    return;
  } else {
    enLecture = false;
    opOuverte = opFiche = null;
    enRangement = false;
    ajoutOuvert = false;
    tousAngles = null;
    if (onglet === 'profil') traces.profil = performance.now();
  }
  toutAfficher();
}

// Deux pièces peuvent porter le même nom, mais on évite de le faire sans le vouloir.
function nomLibre(nom) {
  const pris = new Set(donnees.p.map(p => p.nom));
  if (!pris.has(nom)) return nom;
  let n = 2;
  while (pris.has(nom + ' (' + n + ')')) n++;
  return nom + ' (' + n + ')';
}

function creerPiece() {
  const p = normaliserPiece({
    nom: nomLibre(nouvellePiece.nom.trim() || 'Pièce sans nom'),
    brut: { d: 50, d0: null, sur: 1, sortie: 80, mat: nouvellePiece.mat || piece.brut.mat },
    dep: { x: 0, z: 0 },
    el: [],
    nmax: donnees.nmaxDefaut > 0 ? donnees.nmaxDefaut : undefined,
    v4: 1,
    auto: false,
  });
  nouvellePiece.nom = '';
  donnees.p.push(p);
  ouvrirPiece(p, 'brut');
}

function copierPiece(p) {
  const q = JSON.parse(JSON.stringify(p));
  q.id = nouvelIdPiece();
  q.nom = nomLibre(p.nom + ' (copie)');
  delete q.fav;
  delete q.no; // un autre programme, un autre numéro
  donnees.p.push(q);
  ouvrirPiece(q, 'profil');
  annoncer('« ' + q.nom + ' » créée');
}

function supprimerPiece(p) {
  donnees.p = donnees.p.filter(q => q !== p);
  if (donnees.vus) delete donnees.vus[p.id];
  if (!donnees.p.length) donnees.p = [normaliserPiece(pieceAxe())];
  if (piece === p) ouvrirPiece(donnees.p[0]);
  sauvegarder();
  annoncer('« ' + p.nom + ' » supprimée');
}

function piecesImportees(L) {
  L.forEach(p => delete p.fav);
  if (L.length === 1) ouvrirPiece(L[0], 'profil');
  else {
    ouvrirPiece(L[0]);
    allerA('charger');
  }
  annoncer(L.length > 1 ? L.length + ' pièces importées' : '« ' + L[0].nom + ' » importée');
}

// Un fichier contient des pièces (p) et les outils qu'elles utilisent (t).
const contenuFichier = (pieces, outils) => JSON.stringify({ appli: 'Tour Express', version: VERSION_APPLI, p: pieces, t: outils });
const nomFichier = nom => (texteMachine(nom).replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'PIECE') + '_tour_express.txt';

// Envoie une pièce par le partage du téléphone (SMS, mail, Bluetooth...). Sinon, télécharge le fichier.
// Le fichier est en .txt parce que les navigateurs refusent de partager du .json.
async function partagerPiece(p) {
  const ids = new Set((p.ops || []).map(o => o.tool)),
    copies = p.outils || [],
    outils = [...ids].map(id => copies.find(t => t.id === id) || outilAtelier(id)).filter(Boolean),
    { fav, figes, ...propre } = p,
    texte = contenuFichier([propre], outils),
    nom = nomFichier(p.nom || '');
  try {
    const f = new File([texte], nom, { type: 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      await navigator.share({ files: [f], title: p.nom });
      return;
    }
  } catch (e) {
    if (e.name === 'AbortError') return; // partage annulé par l'utilisateur
  }
  telecharger(nom, texte);
  annoncer('Fichier enregistré dans les téléchargements');
}

function exporterTout() {
  telecharger('tour_express_sauvegarde.json', contenuFichier(donnees.p, donnees.t));
  donnees.sauveLe = Date.now();
  sauvegarder();
}

// ---------- petits textes

function quand(date) {
  if (!date) return '';
  const jour = d => new Date(d).setHours(0, 0, 0, 0),
    n = Math.round((jour(Date.now()) - jour(date)) / 864e5);
  return n <= 0 ? "aujourd'hui" : n === 1 ? 'hier' : n < 7 ? 'il y a ' + n + ' jours' : new Date(date).toLocaleDateString('fr-FR');
}

// Petit dessin de la pièce entière, pour la reconnaître d'un coup d'œil.
function miniature(p, W = 92, H = 60) {
  let F = [];
  try {
    F = construireContour(p).full;
  } catch (e) {}
  if (F.length < 2) return `<svg class="mini-piece" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M8 ${H / 2}H${W - 8}" stroke="#93a1b5" stroke-dasharray="8 3 2 3"/></svg>`;
  const zs = F.map(q => q.z),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs),
    R = Math.max(...F.map(q => q.x), 0.1),
    k = Math.min((W - 10) / Math.max(z1 - z0, 0.1), (H - 10) / (2 * R)),
    X = z => (W / 2 + (z - (z0 + z1) / 2) * k).toFixed(1),
    Y = x => (H / 2 - x * k).toFixed(1),
    d = [1, -1].map(m => 'M' + [...F, ...(F[0].x > 0.001 ? [] : [{ x: 0, z: F[F.length - 1].z }])].map(q => X(q.z) + ' ' + Y(m * q.x)).join('L') + 'Z').join('');
  return `<svg class="mini-piece" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" fill="#dcebfd" stroke="#0b4fc4" stroke-width="1.3" stroke-linejoin="round"/><path d="M2 ${H / 2}H${W - 2}" stroke="#93a1b5" stroke-dasharray="8 3 2 3"/></svg>`;
}

function resumePiece(p) {
  let L = 0;
  try {
    L = Math.max(0, ...construireContour(p).full.map(q => -q.z));
  } catch (e) {}
  const n = (p.ops || []).length;
  return [
    'Ø' + (nombreTexte(p.brut.d) || '?') + (L ? ' × ' + nombreTexte(Math.round(L * 10) / 10) : ''),
    MATIERES[p.brut.mat][0],
    n ? n + ' opération' + (n > 1 ? 's' : '') : 'pas de gamme',
  ].join(' · ');
}

// ---------- accueil

function pageAccueil() {
  const vieux = !donnees.sauveLe || Date.now() - donnees.sauveLe > 14 * 864e5,
    rappel = vieux && donnees.p.length > 2;
  return `<div class="accueil"><h1><img src="icones/logo-complet.svg" alt="Tour Express" width="1460" height="334"></h1>
<button class="reprendre" data-a="ouvrir" data-id="${piece.id}">${miniature(piece)}<span><small>Reprendre</small><b>${echapper(piece.nom || 'Sans nom')}</b></span>${icone('chevron')}</button>
<button class="pri grand" data-a="nouvelle">${icone('plus')}Nouvelle pièce</button>
<button class="grand" data-a="charger">${icone('dossier')}Charger une pièce<small>${donnees.p.length}</small></button>
<button class="grand" data-a="parametres">${icone('reglages')}Paramètres</button>
${rappel ? `<div class="alerte rappel">Tes pièces ne sont que sur cet appareil${donnees.sauveLe ? ', dernière copie ' + quand(donnees.sauveLe) : ''}.<button data-a="exp">Faire une copie</button></div>` : ''}</div>`;
}

const retourAccueil = () => `<button class="retour" data-a="accueil">${icone('retour')}Accueil</button>`;

function pageNouvelle() {
  const mat = nouvellePiece.mat || piece.brut.mat;
  return `${retourAccueil()}<h2>${icone('plus')}Nouvelle pièce</h2><div class="el lignes"><label>Nom de la pièce<input type="search" id="nouveauNom" autocomplete="off" enterkeyhint="done" value="${echapper(nouvellePiece.nom)}" placeholder="Ex. Axe de pompe"></label>
<label>Matière<select id="nouvelleMatiere">${Object.entries(MATIERES).map(([k, m]) => `<option value="${k}" ${k === mat ? 'selected' : ''}>${m[0]}</option>`).join('')}</select></label></div>
<button class="pri grand" data-a="creer">Créer et définir le brut</button>`;
}

// ---------- charger

function listePieces() {
  const simple = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(),
    vus = donnees.vus || {},
    cherche = simple(rechercheePiece),
    L = donnees.p
      .map((p, i) => ({ p, i }))
      .filter(q => simple(q.p.nom).includes(cherche))
      .sort((a, b) => (vus[b.p.id] || 0) - (vus[a.p.id] || 0) || b.i - a.i)
      .map(q => q.p),
    favorites = L.filter(p => p.fav),
    autres = L.filter(p => !p.fav);
  if (!L.length) return '<p>Aucune pièce ne porte ce nom.</p>';
  return (favorites.length ? '<h3>Favorites</h3>' + favorites.map(cartePiece).join('') : '') + (autres.length ? (favorites.length ? '<h3>Autres pièces</h3>' : '') + autres.map(cartePiece).join('') : '');
}

function cartePiece(p) {
  const vu = (donnees.vus || {})[p.id],
    ouverte = pieceDepliee === p.id;
  return `<div class="el piece"><div class="piece-ligne"><button class="lig" data-a="ouvrir" data-id="${p.id}">${miniature(p)}<span><b>${echapper(p.nom || 'Sans nom')}</b><small>${resumePiece(p)}</small>${vu ? `<small>${quand(vu)}</small>` : ''}</span></button>
<button class="carre fav" data-a="favori" data-id="${p.id}" aria-pressed="${!!p.fav}" aria-label="Favorite">${icone('etoile')}</button><button class="carre" data-a="deplier" data-id="${p.id}" aria-expanded="${ouverte}" aria-label="Actions">${icone('menu')}</button></div>
${ouverte ? `<div class="row"><button data-a="copierPiece" data-id="${p.id}">${icone('copier')}Copier</button><button data-a="partager" data-id="${p.id}">${icone('partager')}Partager</button><button class="del" data-a="supprimerPiece" data-id="${p.id}">${icone('poubelle')}${pieceASupprimer === p.id ? 'Confirmer' : 'Supprimer'}</button></div>` : ''}</div>`;
}

const pageCharger = () =>
  `${retourAccueil()}<h2>${icone('dossier')}Charger une pièce</h2><input type="search" id="recherche" placeholder="Chercher un nom" autocomplete="off" aria-label="Chercher une pièce" value="${echapper(rechercheePiece)}"><div id="listePieces">${listePieces()}</div>
<div class="row"><button data-a="imp">${icone('importer')}Importer un fichier</button><button class="pri" data-a="nouvelle">${icone('plus')}Nouvelle pièce</button></div>`;

// ---------- paramètres

// Point où la tourelle change d'outil, le même pour toutes les pièces.
function htmlDegagement() {
  if (donnees.post !== 'haas' && donnees.post !== 'fanuc') return '';
  const g53 = donnees.machine.mode === 'g53',
    // clavier complet : une position machine est souvent négative
    champ = (k, nom, ph) => champNombre('@machine.' + k, nom, 'mm', ph).replace('inputmode="decimal"', 'inputmode="text"');
  return `<h3>Point de changement d'outil</h3><div class="el lignes">${champListe('@machine.mode', 'Compté depuis', [['piece', 'pièce (G54)'], ['g53', 'machine (G53)']])}${champ('x', 'X (Ø)', g53 ? 'à remplir' : '200')}${champ('z', 'Z', g53 ? 'à remplir' : '100')}</div>
<p class="hint">${g53 ? (estNombre(donnees.machine.x) && estNombre(donnees.machine.z) ? "La tourelle y va aussi au début du programme, avant le premier outil. X d'abord, puis Z. Vérifie ces valeurs à vide, rapides réduits." : 'Mets la tourelle où tu veux changer d\'outil et recopie la position <b>machine</b> affichée sur la commande, avec le signe. En attendant, le programme garde X200 Z100 depuis la pièce.') : "Attention : ce point bouge avec l'origine pièce. Avec une pièce longue ou courte, la tourelle ne change pas d'outil au même endroit."}</p>`;
}

const pageParametres = () =>
  `${retourAccueil()}<h2>${icone('reglages')}Paramètres</h2>
<h3>Machine</h3><div class="el lignes">${champListe('@post', 'Commande', Object.entries(COMMANDES))}${champNombre('@nmaxDefaut', 'Broche maxi des nouvelles pièces', 'tr/min', '3000')}</div>${htmlDegagement()}
<h3>Affichage</h3><div class="el">${champCase('@sansAccueil', "Ouvrir directement la dernière pièce, sans l'accueil")}</div>
<h3>Mes pièces</h3><div class="el"><p>Tout est enregistré sur cet appareil${sauvegardeOk ? '' : ' <b class="mal">(enregistrement impossible en ce moment)</b>'}. Dernière copie : <b>${donnees.sauveLe ? quand(donnees.sauveLe) : 'jamais'}</b>.</p>
<div class="row"><button data-a="exp">${icone('exporter')}Tout copier dans un fichier</button><button data-a="imp">${icone('importer')}Importer</button></div></div>
<h3>À propos</h3><div class="el"><p><b>Tour Express ${VERSION_APPLI}</b></p><button data-a="guide">Revoir le guide de démarrage</button>${location.protocol.startsWith('http') ? ` <button data-a="chercherMaj">Chercher une mise à jour</button><p id="etatMaj" style="margin:10px 0 0">${etatMaj}</p>` : ''}</div>`;

async function chercherMaj() {
  const dire = t => {
    etatMaj = t;
    const e = $('#etatMaj');
    if (e) e.textContent = t;
  };
  dire('Recherche…');
  try {
    const r = await navigator.serviceWorker.getRegistration();
    if (!r) throw 0;
    await r.update();
    dire(r.installing || r.waiting ? 'Nouvelle version trouvée : elle se prépare.' : 'Tu as la dernière version.');
  } catch (e) {
    dire('Impossible de vérifier : pas de réseau ?');
  }
}

// ---------- outils de l'atelier modifiés depuis la pièce

function htmlOutilsChanges() {
  if (!piece.figes) return '';
  const L = outilsChanges(piece);
  if (piece.figes === 'oui')
    return `<div class="el fige">Cette pièce garde ses propres outils.<button data-a="outilsAtelier">Prendre ceux de l'atelier</button></div>`;
  return `<div class="el avert"><b>Des outils ont changé depuis cette pièce</b><ul>${L.map(q => `<li>T${q.avant.t} ${echapper(q.avant.nom)} : ${echapper(differenceOutil(q))}</li>`).join('')}</ul>
Le programme est calculé avec les outils d'avant.<div class="row"><button data-a="garderOutils">Garder ceux de la pièce</button><button data-a="outilsAtelier">Prendre ceux de l'atelier</button></div></div>`;
}
function differenceOutil({ avant, maintenant }) {
  if (!maintenant) return "n'est plus dans l'atelier";
  if (avant.t !== maintenant.t) return 'maintenant sur T' + maintenant.t;
  if (avant.d !== maintenant.d) return 'correcteur ' + maintenant.d + ' au lieu de ' + avant.d;
  const a = descriptionOutil(avant),
    b = descriptionOutil(maintenant);
  return a !== b ? a + ' → ' + b : 'réglages différents';
}

// ---------- boutons et champs de ces écrans

document.addEventListener('click', e => {
  const b = e.target.closest('button'),
    a = b && b.dataset.a,
    p = b && b.dataset.id && donnees.p.find(q => q.id === b.dataset.id);
  if (a === 'accueil') {
    // revient à l'étape « accueil » de l'historique, pour ne pas empiler les étapes
    opFiche = opOuverte = null;
    if (history.state && history.state.tourExpress) history.back();
    else allerA('accueil');
  } else if (['nouvelle', 'charger', 'parametres', 'fiche'].includes(a)) {
    allerA(a);
    const n = a === 'nouvelle' && $('#nouveauNom');
    if (n) n.focus();
  } else if (a === 'creer') creerPiece();
  else if (a === 'ouvrir' && p) ouvrirPiece(p, 'profil');
  else if (a === 'favori' && p) {
    p.fav = !p.fav;
    sauvegarder();
    afficherPage();
  } else if (a === 'deplier') {
    pieceDepliee = pieceDepliee === b.dataset.id ? null : b.dataset.id;
    pieceASupprimer = null;
    afficherPage();
  } else if (a === 'copierPiece' && p) copierPiece(p);
  else if (a === 'partager' && p) partagerPiece(p);
  else if (a === 'supprimerPiece' && p) {
    if (pieceASupprimer !== p.id) pieceASupprimer = p.id;
    else {
      pieceASupprimer = pieceDepliee = null;
      supprimerPiece(p);
    }
    afficherPage();
  } else if (a === 'exp') {
    exporterTout();
    afficherPage();
  } else if (a === 'chercherMaj') chercherMaj();
  else if (a === 'garderOutils') {
    piece.figes = 'oui';
    toutAfficher();
  } else if (a === 'outilsAtelier') {
    delete piece.figes;
    toutAfficher();
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'nouveauNom') nouvellePiece.nom = e.target.value;
  else if (e.target.id === 'recherche') {
    rechercheePiece = e.target.value;
    $('#listePieces').innerHTML = listePieces();
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'nouvelleMatiere') nouvellePiece.mat = e.target.value;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'nouveauNom') creerPiece();
});
