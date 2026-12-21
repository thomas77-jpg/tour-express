// Tour Express - Installation hors ligne et mises à jour
//
// Ne sert que lorsque l'appli vient d'un site (https). Ouverte par un double-clic, elle est déjà
// sur l'ordinateur et ce fichier ne fait rien.
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  const proposer = sw => {
    $('#maj').hidden = false;
    $('#installerMaj').onclick = () => sw.postMessage('installer');
  };
  const dejaInstallee = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then(r => {
      if (r.waiting && dejaInstallee) proposer(r.waiting);
      r.addEventListener('updatefound', () => {
        const sw = r.installing;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) proposer(sw);
        });
      });
    })
    .catch(() => {});
  // la nouvelle version a pris la main : on recharge une fois (tout est déjà enregistré)
  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (dejaInstallee && !recharge) {
      recharge = true;
      location.reload();
    }
  });
  // demande au navigateur de ne pas effacer les pièces quand il manque de place
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
}
