// Tour Express - Pièce d'exemple
//
// La pièce du manuel, utilisée au premier lancement et par le banc de test.

// Pièce du manuel FAPT, avec un alésage, un filetage, une gorge et un dégagement.
function pieceDuManuel() {
  return {
    nom: 'Pièce du manuel',
    brut: { d: 75, d0: 14, sur: 2.5, sortie: 29.5, mat: 'acier' },
    dep: { x: 15, z: 35 },
    el: [
      { t: 'r', z: null },
      { t: 'A', s: 'h', x: 30, z: 13, r: 15, cx: 0, cz: 13, tn: true },
      { t: 'r', z: 10 },
      { t: 'ur', x: null, z: 0, a: 15 },
      { t: 'R', v: 2 },
      { t: 'u', x: 45 },
      { t: 'C', v: 1.5 },
      { t: 'T', sur: 'next', l: 8.5, p: 1.5, nt: 1 },
      { t: 'l', z: 8.5 },
      { t: 'G', sur: 'next', w: 3.5, d: 1.5, k1: 'C', v1: 1, k4: 'C', v4: 0.5 },
      { t: 'l', z: null },
      { t: 'A', s: 'a', x: null, z: 25, r: 30, cx: 0, cz: 35 },
      { t: 'N', w: 2, d: 2 },
      { t: 'u', x: 69 },
      { t: 'C', v: 0.5 },
      { t: 'l', z: 26 },
    ],
  };
}
