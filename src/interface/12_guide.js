// Tour Express - Guide de démarrage et écran allumé
//
// Quatre écrans courts pour quelqu'un qui découvre l'appli. Ils s'affichent une seule fois ;
// le bouton « ? » en haut les rouvre. Ce fichier garde aussi l'écran allumé pendant qu'on lit le code.

// Dessins du guide, dans un cadre de 350 x 260.
const G_PIECE = 'M300 130V108H245V95H190V70H110V88H60V172H110V190H190V165H245V152H300Z',
  G_BARRE = 'M34 62H310V198H34Z',
  G_MORS = 'M20 34H62V62H20ZM20 198H62V226H20Z';
const ETAPES_GUIDE = [
  { titre: 'Le brut', texte: 'Donne le diamètre de ta barre et ce qui sort du mandrin.', barre: G_BARRE, mors: G_MORS },
  { titre: 'Le profil', texte: 'Dessine la pièce trait par trait, comme sur le plan : monter, aller vers le mandrin, monter…', piece: G_PIECE },
  { titre: "L'usinage", texte: "Touche « Automatique ». L'appli choisit les opérations et les outils. Tu peux tout changer.", barre: G_BARRE, mors: G_MORS, piece: G_PIECE, outil: 'M282 40L306 36L310 58L286 62Z' },
  { titre: 'Vérifier', texte: 'Regarde la simulation et relis le code. Puis fais un essai à vide, en bloc à bloc.', mors: G_MORS, piece: G_PIECE, coche: 'M250 205L272 227L314 180' },
];
let etapeGuide = 0;
let ecranAvantGuide = null; // écran à retrouver quand on a rouvert le guide avec « ? »
let sensGuide = 'avance';

function pageGuide() {
  const g = ETAPES_GUIDE[etapeGuide],
    dernier = etapeGuide === ETAPES_GUIDE.length - 1,
    trace = (d, style) => (d ? `<path d="${d}" ${style}/>` : '');
  return `<div class="guide"><div class="guide-haut"><img src="icones/logo-complet.svg" alt="Tour Express" width="140" height="32"><button data-a="finGuide">Passer</button></div>
<div class="guide-corps ${sensGuide}"><svg viewBox="0 0 350 260" aria-hidden="true"><path d="M20 130H335" stroke="#93a1b5" stroke-dasharray="12 4 3 4"/>
${trace(g.barre, 'fill="#c3cddb"')}${trace(g.mors, 'fill="#55637a"')}${trace(g.piece, 'class="trace" pathLength="1" fill="#e2eefd" stroke="#0b62e6" stroke-width="3" stroke-linejoin="round"')}${trace(g.outil, 'fill="#eda81c" stroke="#7a4a00" stroke-width="2" stroke-linejoin="round"')}${trace(g.coche, 'fill="none" stroke="#14713a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"')}</svg>
<b class="guide-no">Étape ${etapeGuide + 1} sur ${ETAPES_GUIDE.length}</b><h2>${g.titre}</h2><p>${g.texte}</p></div>
<div class="guide-bas">${etapeGuide ? '<button data-a="guidePas" data-v="-1">Retour</button>' : ''}<button class="pri" data-a="${dernier ? 'finGuide' : 'guidePas'}" data-v="1">${dernier ? 'Commencer' : 'Suivant'}</button></div></div>`;
}
PAGES.guide = pageGuide;

document.addEventListener('click', e => {
  const b = e.target.closest('button'),
    a = b && b.dataset.a;
  if (a === 'guide') {
    ecranAvantGuide = PAGES[onglet] && onglet !== 'guide' ? onglet : null;
    etapeGuide = 0;
    allerA('guide');
  } else if (a === 'guidePas') {
    etapeGuide = Math.max(0, Math.min(ETAPES_GUIDE.length - 1, etapeGuide + +b.dataset.v));
    sensGuide = +b.dataset.v < 0 ? 'recule' : 'avance';
    afficherPage();
  } else if (a === 'finGuide') {
    donnees.guideVu = true;
    sauvegarder();
    allerA(ecranAvantGuide || (donnees.sansAccueil ? 'profil' : 'accueil'));
    ecranAvantGuide = null;
  }
});

// ---------- écran allumé sur Simulation et Code
//
// Pendant qu'on recopie le programme ou qu'on suit la simulation, le téléphone ne se met pas en veille.
// Tous les navigateurs ne savent pas le faire : dans ce cas, rien ne change.
let verrouEcran = null;
async function garderEcranAllume() {
  const voulu = (onglet === 'code' || onglet === 'sim') && document.visibilityState === 'visible';
  try {
    if (voulu && !verrouEcran && navigator.wakeLock) {
      verrouEcran = await navigator.wakeLock.request('screen');
      verrouEcran.addEventListener('release', () => (verrouEcran = null));
      if (onglet !== 'code' && onglet !== 'sim') verrouEcran.release(); // on a changé d'écran entre-temps
    } else if (!voulu && verrouEcran) await verrouEcran.release();
  } catch (e) {
    verrouEcran = null;
  }
}
document.addEventListener('visibilitychange', garderEcranAllume);
