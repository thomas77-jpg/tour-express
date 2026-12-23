// Tour Express - Automatique et Optimiser
//
// Les recherches longues (moteur 13 et 14) sont faites petit bout par petit bout, pour que l'écran
// ne se fige pas. Si la pièce ou les outils changent pendant ce temps, la recherche est abandonnée.

let travail = null; // recherche en cours : { texte }
let bilan = null; // résultat affiché dans l'onglet Usinage : { type: 'auto' | 'opti', id de la pièce, ... }
let numeroTache = 0;

const etatPiece = () => JSON.stringify([{ ...piece, outils: 0 }, outilsDeLaPiece().map(t => ({ ...t, lu: 0 })), donnees.post]);

function lancerTache(recherche, fini) {
  const n = ++numeroTache,
    avant = etatPiece();
  bilan = null;
  travail = { texte: 'Calcul…' };
  afficherPage();
  remonter();
  const arreter = () => {
    travail = null;
    if (onglet === 'ops') afficherPage();
  };
  const pas = () => {
    if (n !== numeroTache) return;
    if (etatPiece() !== avant) return arreter();
    let r;
    try {
      r = recherche.next();
    } catch (e) {
      bilan = { type: 'erreur', piece: piece.id, texte: "La recherche n'a pas abouti (" + e.message + '). La gamme n\'a pas changé.' };
      return arreter();
    }
    if (r.done) {
      travail = null;
      fini(r.value);
      return;
    }
    travail.texte = r.value;
    const t = $('#travail');
    if (t) t.textContent = r.value;
    setTimeout(pas, 20);
  };
  setTimeout(pas, 30);
}

// ---------- Automatique
function lancerAutomatique() {
  const gammeAvant = piece.ops;
  lancerTache(gammeComplete(JSON.parse(JSON.stringify(piece)), outilsDeLaPiece()), r => {
    const change = r.ajouts.length || r.reprises.length;
    if (change) piece.ops = r.ops;
    bilan = { type: 'auto', piece: piece.id, ajouts: r.ajouts, reprises: r.reprises, manques: r.manques, barre: r.barre, gorge: r.gorge, gammeAvant: change ? gammeAvant : null };
    if (r.gorge) bilan.etat = etatPiece();
    toutAfficher();
  });
}

// ---------- Optimiser
function lancerOptimisation() {
  lancerTache(optimiserGamme(JSON.parse(JSON.stringify(piece)), outilsDeLaPiece(), donnees.post), r => {
    const { piece: optimisee, ...reste } = r;
    bilan = { type: 'opti', ...reste, piece: piece.id, optimisee, etat: etatPiece() };
    if (onglet === 'ops') afficherPage();
  });
}

const htmlTravail = () =>
  travail ? `<div class="el travail" role="status"><span class="roue"></span><span id="travail">${echapper(travail.texte)}</span><button data-a="stopTache">Arrêter</button></div>` : '';

// Carte de résultat, au-dessus de la liste des usinages.
function htmlBilan() {
  if (!bilan || bilan.piece !== piece.id) return '';
  // la pièce a changé depuis « Optimiser » : ce résultat ne veut plus rien dire
  if (bilan.type === 'opti' && bilan.etat !== etatPiece()) return '';
  if (bilan.type === 'erreur') return `<div class="el avert">${echapper(bilan.texte)}</div>`;
  return bilan.type === 'auto' ? htmlBilanAuto() : htmlBilanOpti();
}

// Brut laissé derrière un épaulement : trois réponses possibles, l'utilisateur choisit.
function htmlChoixReste() {
  const { gorge, manques } = bilan,
    // l'outil à gauche conseillé : celui de la finition, qui suffit aussi pour un petit reste
    i = manques.map(m => m.reste === 'ext' && !m.aucun).lastIndexOf(true),
    m = manques[i];
  const r = gorge.restera;
  return `<div class="manque choix"><b>Il reste du brut derrière l'épaulement</b><small>${gorge.z}. La plaquette ne peut pas y descendre.</small>
${r ? `<small><b>Attention :</b> T${gorge.outil.t} dégage la zone, mais il restera ${r.v >= 0.05 ? formatNombre(Math.round(r.v * 100) / 100) + ' mm' : 'un peu de brut'} dans un coin, vers ${r.z}${gorge.manque ? ', à cause de sa coupe inclinée' : ''}.</small>` : ''}
<button class="pri" data-a="repriseGorge"><span>${gorge.complet ? 'Le finir' : 'Dégager'} avec T${gorge.outil.t}<small>${echapper(gorge.outil.nom)}, ${gorge.temps >= 1 ? '+' + dureeTexte(gorge.temps) : 'même temps'}</small></span></button>
${m ? (m.id !== undefined ? `<button data-a="mon" data-go="1" data-id="${m.id}"><span>Monter un outil à gauche<small>${echapper(m.nom)}</small></span></button>` : `<button data-a="jai" data-v="${i}"><span>J'ai un outil à gauche : l'ajouter<small>${echapper(m.nom.replace('Outil extérieur à gauche ', ''))}</small></span></button>`) : ''}
<button data-a="fermerBilan">Laisser comme ça</button></div>`;
}

function htmlBilanAuto() {
  const { ajouts, reprises, gammeAvant } = bilan,
    choix = bilan.gorge && bilan.etat === etatPiece(),
    manques = choix ? bilan.manques.filter(m => m.reste !== 'ext') : bilan.manques,
    L = [];
  if (ajouts.length) L.push(`<li>Ajouté : ${ajouts.map(a => a.toLowerCase()).join(', ')}</li>`);
  // un même outil peut servir en ébauche et en finition : une seule ligne
  for (const t of new Set(reprises.map(r => r.outil))) {
    const types = reprises.filter(r => r.outil === t).map(r => OPERATIONS[r.type][0].toLowerCase());
    L.push(`<li>Brut restant repris avec <b>T${t.t} ${echapper(t.nom)}</b> (${types.join(' et ')})</li>`);
  }
  if (!L.length && !manques.length && !choix) L.push('<li>Rien à ajouter : la gamme est complète et il ne reste pas de brut.</li>');
  const manque = manques
    .map(
      (m, i) => `<div class="manque"><b>${m.aucun ? '' : 'Il manque : '}${echapper(m.nom)}</b><small>${echapper(m.raison)}</small>${
        m.id !== undefined ? `<button data-a="mon" data-go="1" data-id="${m.id}">Le monter</button>` : m.outil ? `<button data-a="jai" data-v="${bilan.manques.indexOf(m)}">J'ai cet outil : l'ajouter</button>` : ''
      }</div>`,
    )
    .join('');
  const b = bilan.barre,
    barre = b ? `<div class="manque"><b>Ta barre T${b.t} entre dans un trou de Ø${nombreTexte(b.trou)} ?</b><small>Son Ø mini n'est pas rempli. Avec lui, l'appli choisit le bon foret.</small><button data-a="ouvrirOutil" data-id="${b.id}">Remplir son Ø mini</button></div>` : '';
  return `<div class="el bilan">${L.length ? `<ul>${L.join('')}</ul>` : ''}${manque}${barre}${choix ? htmlChoixReste() : ''}${gammeAvant || !choix ? `<div class="row">${gammeAvant ? '<button data-a="annulerAuto">Annuler tout</button>' : ''}${choix ? '' : '<button data-a="fermerBilan">OK</button>'}</div>` : ''}</div>`;
}

function htmlBilanOpti() {
  if (bilan.erreurs) return `<div class="el avert">Corrige d'abord les points signalés en rouge.</div>`;
  const { avant, apres, gains } = bilan,
    d = avant.temps - apres.temps;
  if (!gains.length)
    return `<div class="el bilan"><b>Rien à gagner sans risque</b><p>Le parcours est déjà bon : ${dureeTexte(avant.temps)}. ${conseilConditions()}</p><div class="row"><button data-a="fermerBilan">OK</button></div></div>`;
  return `<div class="el bilan"><div class="avant-apres"><span>${dureeTexte(avant.temps)}</span>${icone('fleche')}<b>${dureeTexte(apres.temps)}</b>${d >= 1 ? `<em>-${Math.round((100 * d) / avant.temps)} %</em>` : ''}</div>
<ul>${gains.map(g => `<li><b>${echapper(g.quoi)}</b>${g.temps >= 1 ? ' : ' + dureeTexte(g.temps) + ' gagnées' : ''}<small>${echapper(g.detail)}</small></li>`).join('')}</ul>
<p>Contrôlé en simulation : pas de collision ni d'entaille, pas plus de brut restant. ${conseilConditions()}</p>
<div class="row"><button class="pri" data-a="appliquerOpti">Appliquer</button><button data-a="fermerBilan">Laisser comme avant</button></div></div>`;
}

// Où part le temps : utile pour savoir quoi régler soi-même.
function conseilConditions() {
  if (!controle) return '';
  const total = tempsTotal(controle);
  let long = null;
  parcours.ops.forEach((o, i) => {
    const t = controle.tm[i][0];
    if (!long || t > long.t) long = { t, nom: o.lib };
  });
  if (!long || long.t < 0.35 * total) return '';
  return `Le plus long : ${echapper(long.nom.toLowerCase())} (${Math.round((100 * long.t) / total)} % du temps). Pour gagner plus, c'est sa passe ou son avance qu'il faut revoir, si l'outil et la machine suivent.`;
}

// Une alerte « la plaquette est limitée » n'a plus d'intérêt si un autre outil reprend la zone
// et qu'il ne reste rien à la fin. Avec une reprise arrière, « il reste de la matière » dit déjà ce qui n'est pas fini.
function limiteDejaReprise(message) {
  const info = parcours.inf[message];
  if (!info || !info.lim || !controle) return false;
  const op = piece.ops.find(o => o.id === info.op);
  if (!op) return false;
  if (OPERATIONS[op.k][2] === 'ext' && piece.ops.some(o => o.k === 'dext')) return true;
  return !controle.restes.length && piece.ops.some(o => o.k === op.k && o.tool !== op.tool);
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'),
    a = b && b.dataset.a;
  if (a === 'optimiser') lancerOptimisation();
  else if (a === 'ouvrirOutil') {
    $('#tabs [data-tab="outils"]').click();
    outilChoisi = donnees.t.findIndex(t => t.id === +b.dataset.id);
    outilOuvert = true;
    afficherPage();
    const f = document.querySelector('[data-n$=".dmin"]');
    if (f) f.focus();
  }
  else if (a === 'stopTache') {
    numeroTache++;
    travail = null;
    afficherPage();
  } else if (a === 'fermerBilan') {
    bilan = null;
    afficherPage();
  } else if (a === 'remettreMatiere') {
    piece.brut.mat = changementMatiere.mat;
    for (const { id, avant } of changementMatiere.effacees) {
      const o = piece.ops.find(o => o.id === id);
      if (o) o.c = { ...avant, ...o.c };
    }
    changementMatiere = null;
    toutAfficher();
  } else if (a === 'annulerAuto') {
    piece.ops = bilan.gammeAvant;
    bilan = null;
    toutAfficher();
  } else if (a === 'appliquerOpti') {
    // la pièce a pu changer entre-temps : on n'écrase jamais une modification
    if (bilan.etat === etatPiece()) {
      piece.ops = bilan.optimisee.ops;
      piece.vite = bilan.optimisee.vite;
      bilan = null;
    } else bilan = { type: 'erreur', piece: piece.id, texte: 'La pièce a changé depuis le calcul. Relance « Optimiser ».' };
    toutAfficher();
  } else if (a === 'repriseGorge') {
    const { ops, outil } = bilan.gorge;
    bilan = {
      ...bilan,
      gammeAvant: bilan.gammeAvant || piece.ops,
      gorge: null,
      reprises: [...bilan.reprises, { outil, type: 'dext' }],
      manques: [...bilan.manques.filter(m => m.reste !== 'ext'), ...(bilan.gorge.manque ? [bilan.gorge.manque] : [])],
    };
    piece.ops = ops;
    toutAfficher();
  } else if (a === 'jai') {
    const outil = { ...bilan.manques[+b.dataset.v].outil, id: nouvelIdOutil(), t: posteLibre() };
    outil.d = outil.t;
    donnees.t.push(outil);
    sauvegarder();
    lancerAutomatique();
  }
});
