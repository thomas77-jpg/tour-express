// Tour Express - Fiche de réglage
//
// La liste de ce qu'il faut monter : poste, correcteur, dessin du porte-outil et de la plaquette.
// À garder sous les yeux sur le téléphone, ou à imprimer (ou enregistrer en PDF).

let ficheComplete = false; // faux : outils de la pièce ; vrai : toute la tourelle

// Porte-outil avec sa plaquette, dessiné comme on le voit sur la machine : mandrin à gauche.
// Schéma, pas à l'échelle : la forme et le sens de la plaquette sont justes, pas les cotes du corps.
function dessinPorteOutil(t, W = 92, H = 76) {
  const CORPS = '#5b6779',
    BORD = '#2f3b4c',
    OR = '#f2b632',
    ACIER = '#aeb9c7',
    interieur = t.cote === 'int',
    formes = [],
    poly = (p, c, bord = BORD) => formes.push([p, c, bord]); // points [x vers le haut, z vers la droite]
  if (t.k === 'foret') {
    const pointe = t.ft === 'plaq' || t.ft === 'ale' || t.ft === 'tar' ? 1 : 5;
    poly([[0, 0], [8, pointe], [8, 58], [-8, 58], [-8, pointe]], ACIER);
    for (let k = 0; k < 3; k++) poly([[-8, 12 + k * 14], [8, 20 + k * 14]], 'none');
    poly([[18, 58], [18, 92], [-18, 92], [-18, 58]], CORPS);
  } else {
    let plaquette;
    if (t.k === 'tour') plaquette = contourPlaquette(t).map(([a, b]) => [a * 0.62, b * 0.62]);
    else if (t.k === 'filet') plaquette = [[0, 0], [22, 12], [22, -12]];
    else if (t.k === 'degag') plaquette = [[-2, 2], [2, -2], [18, 14], [14, 18]];
    else {
      const [ga, dr] = coinsCoupe(t, 8);
      plaquette = [[ga, -4], [dr, 4], [20, 4], [20, -4]];
    }
    if (t.k === 'gorge' && t.cote === 'face') {
      poly([[-13, 12], [13, 12], [13, 80], [-13, 80]], CORPS);
      plaquette = plaquette.map(([a, b]) => [b, a]);
    } else {
      const zs = plaquette.map(p => p[1]),
        g = Math.min(...zs),
        d = Math.max(...zs),
        aGauche = estOutilAGauche(t);
      if (interieur) {
        // barre d'alésage : elle sort de la pièce vers la droite, la pointe coupe vers l'extérieur
        poly([[5, aGauche ? g - 6 : g + 3], [5, 92], [31, 92], [31, aGauche ? g - 6 : g + 3]], CORPS);
      } else {
        // corps carré qui monte, la tête dégagée du côté où l'outil coupe
        const bas = t.k === 'gorge' ? 14 : 7;
        poly(aGauche ? [[bas, d - 3], [bas, g - 4], [92, g - 4], [92, d + 2], [30, d + 2]] : [[bas, g + 3], [bas, d + 4], [92, d + 4], [92, g - 2], [30, g - 2]], CORPS);
      }
    }
    poly(plaquette, OR, '#7a4f00');
  }
  // en intérieur, la pointe est vers le haut
  const Y0 = a => (interieur ? a : -a),
    P = formes.flatMap(f => f[0]),
    x0 = Math.min(...P.map(p => p[1])),
    x1 = Math.max(...P.map(p => p[1])),
    y0 = Math.min(...P.map(p => Y0(p[0]))),
    y1 = Math.max(...P.map(p => Y0(p[0]))),
    k = Math.min((W - 6) / (x1 - x0), (H - 6) / (y1 - y0)),
    X = b => (W / 2 + (b - (x0 + x1) / 2) * k).toFixed(1),
    Y = a => (H / 2 + (Y0(a) - (y0 + y1) / 2) * k).toFixed(1);
  return `<svg class="ico" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${formes.map(([p, c, bord]) => `<path d="M${p.map(([a, b]) => X(b) + ' ' + Y(a)).join('L')}${c === 'none' ? '' : 'Z'}" fill="${c}" stroke="${bord}" stroke-width="1.4" stroke-linejoin="round"/>`).join('')}</svg>`;
}

function pageFiche() {
  const n = nombreTexte,
    b = piece.brut,
    usages = new Map();
  piece.ops.forEach(o => usages.set(o.tool, [...(usages.get(o.tool) || []), OPERATIONS[o.k][0]]));
  const L = (ficheComplete ? outilsMontes() : [...usages.keys()].map(outilParId).filter(Boolean)).slice().sort((x, y) => (x.nm ? 1 : 0) - (y.nm ? 1 : 0) || x.t - y.t),
    sansOutil = ficheComplete ? [] : piece.ops.filter(o => !outilParId(o.tool));
  const infos = [
    ['Brut', 'Ø' + (n(b.d) || '?') + (b.d0 > 0 ? ' percé Ø' + n(b.d0) : '') + (b.lg > 0 ? ' × ' + n(b.lg) : '')],
    ['Matière', MATIERES[b.mat][0]],
    ['Sortie des mors', b.sortie > 0 ? n(b.sortie) + ' mm depuis Z0' : 'à renseigner'],
    ['Z0', 'face finie' + (b.sur > 0 ? ', ' + n(b.sur) + ' mm à dresser' : '')],
    ['Programme', (donnees.post === 'haas' || donnees.post === 'fanuc' ? 'O' + String(piece.no || 1).padStart(donnees.post === 'haas' ? 5 : 4, '0') + ' · ' : '') + COMMANDES[donnees.post]],
  ];
  const carte = t => {
    const u = [...new Set(usages.get(t.id) || [])],
      details = [
        descriptionOutil(t),
        t.porte && 'Porte-outil : ' + t.porte,
        t.ref && 'Plaquette : ' + t.ref,
        t.k === 'tour' && 'Position de bec ' + positionBec(t),
      ].filter(Boolean);
    return `<div class="el fiche-outil"><div class="poste"><b>${t.nm ? '–' : 'T' + t.t}</b><small>${t.nm ? 'à monter' : 'D' + t.d}</small><small>M${t.m === 4 ? 4 : 3}</small></div>${dessinPorteOutil(t)}${t.k === 'foret' ? '' : dessinOutil(t, 58)}<div class="fiche-texte"><b>${echapper(t.nom)}</b>${details.map(d => `<small>${echapper(d)}</small>`).join('')}${u.length ? `<small class="usage">${u.join(', ')}</small>` : ''}</div></div>`;
  };
  return `<button class="retour" data-tab="outils">${icone('retour')}Outils</button><div class="titre"><h2>${icone('imprimer')}Fiche de réglage</h2><button class="pri" data-a="imprimer">Imprimer</button></div>
<div class="seg" id="choixFiche"><button data-a="ficheChoix" data-v="" aria-pressed="${!ficheComplete}">Cette pièce</button><button data-a="ficheChoix" data-v="1" aria-pressed="${ficheComplete}">Toute la tourelle</button></div>
${ficheComplete ? '' : `<div class="el fiche-piece">${miniature(piece, 130, 86)}<div><h3>${echapper(piece.nom || 'Sans nom')}</h3><dl>${infos.map(([k, v]) => `<dt>${k}</dt><dd>${echapper(v)}</dd>`).join('')}</dl></div></div>`}
${sansOutil.length ? `<p class="mal">Sans outil : ${[...new Set(sansOutil.map(o => OPERATIONS[o.k][0].toLowerCase()))].join(', ')}.</p>` : ''}
${L.map(carte).join('') || `<p>${ficheComplete ? 'Aucun outil monté.' : "La gamme est vide : ajoute d'abord des opérations dans Usinage."}</p>`}
<p class="hint">Les porte-outils sont des schémas. La forme, l'angle et le sens des plaquettes sont les vrais.</p>`;
}

document.addEventListener('click', e => {
  const b = e.target.closest('button'),
    a = b && b.dataset.a;
  if (a === 'imprimer') print();
  else if (a === 'ficheChoix') {
    ficheComplete = !!b.dataset.v;
    afficherPage();
  }
});

// ---------- tous les écrans de l'appli : nom -> fonction qui fabrique la page
const PAGES = {
  accueil: pageAccueil,
  nouvelle: pageNouvelle,
  charger: pageCharger,
  parametres: pageParametres,
  brut: pageBrut,
  profil: pageProfil,
  outils: pageOutils,
  fiche: pageFiche,
  ops: pageUsinage,
  sim: pageSimulation,
  code: pageCode,
};
