// Tour Express - Fonctionnement hors ligne (« service worker »)
//
// Le navigateur lance ce petit programme à part. À la première visite il range tous les fichiers
// de l'appli dans le téléphone ; ensuite l'appli s'ouvre depuis cette réserve, même sans réseau.
// Quand src/version.js change, une nouvelle réserve est préparée, puis l'appli propose la mise à jour.
// Un fichier ajouté à l'appli doit être ajouté à cette liste (le test « hors ligne » le vérifie).
importScripts('src/version.js');
const RESERVE = 'tour-express-' + VERSION_APPLI;
const FICHIERS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'src/style.css',
  'src/version.js',
  'src/moteur/01_geometrie.js',
  'src/moteur/02_resolution.js',
  'src/moteur/03_contour.js',
  'src/moteur/04_outils.js',
  'src/moteur/05_gamme.js',
  'src/moteur/06_accessibilite.js',
  'src/moteur/07_points.js',
  'src/moteur/08_parcours.js',
  'src/moteur/09_programme.js',
  'src/moteur/10_simulation.js',
  'src/moteur/11_surepaisseurs.js',
  'src/moteur/12_exemples.js',
  'src/moteur/13_automatique.js',
  'src/moteur/14_optimisation.js',
  'src/moteur/15_references.js',
  'src/moteur/16_reprise_gorge.js',
  'src/interface/01_etat.js',
  'src/interface/02_profil.js',
  'src/interface/03_outils.js',
  'src/interface/04_usinage.js',
  'src/interface/05_messages.js',
  'src/interface/06_dessin.js',
  'src/interface/07_cotation.js',
  'src/interface/08_pages.js',
  'src/interface/09_taches.js',
  'src/interface/10_accueil.js',
  'src/interface/11_fiche.js',
  'src/interface/12_guide.js',
  'src/interface/interface.js',
  'src/interface/13_lien.js',
  'src/hors_ligne.js',
  'icones/logo.svg',
  'icones/logo-complet.svg',
  'icones/tour-express-180.png',
  'icones/tour-express-192.png',
  'icones/tour-express-512.png',
  'icones/tour-express-masque-512.png',
];

// Installation : tout ou rien. S'il manque un fichier, l'ancienne version reste en place.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(RESERVE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: 'reload' })))));
});

// Activation : on jette les réserves des versions précédentes (les pièces enregistrées ne sont pas là).
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(noms => Promise.all(noms.filter(n => n.startsWith('tour-express-') && n !== RESERVE).map(n => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

// Lecture : la réserve d'abord, le réseau seulement pour ce qui n'y est pas.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.open(RESERVE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)),
  );
});

self.addEventListener('message', e => {
  if (e.data === 'installer') self.skipWaiting();
});
