# Tour Express

Programmation conversationnelle de tournage, façon FAPT : on dessine le profil avec des flèches, l'appli calcule les cotes manquantes, propose la gamme, calcule les parcours, écrit le code G (Haas, Fanuc, Siemens, ISO) et le contrôle en simulation.

Tour Express est un clone de **Conversationnel tour V22**, avec l'accord de son auteur. L'appli d'origine n'est jamais modifiée : une copie exacte est rangée dans `reference/` pour comparaison.

**Version actuelle : 1.27.1** (le numéro se change à un seul endroit : `src/version.js`)

## Ouvrir l'appli
Double-clic sur `index.html` : elle s'ouvre dans le navigateur, sans réseau. Sa sauvegarde (`tour-express`) est séparée de celle de la V22.

## Mettre l'appli sur le téléphone (GitHub Pages)
Le mode hors ligne demande une adresse en https : un simple double-clic ne suffit pas sur téléphone.

1. Sur github.com : **New repository**, nom `tour-express`, **Public**, puis **Create**.
2. **uploading an existing file** : glisser `index.html`, `manifest.webmanifest`, `sw.js` et les dossiers `src` et `icones`. Rien d'autre (surtout pas `reference` ni `tests`, qui contiennent l'appli de l'auteur). **Commit changes**.
3. **Settings > Pages** : Source « Deploy from a branch », branche `main`, dossier `/ (root)`, **Save**.
4. Une à deux minutes après, l'adresse `https://TON-COMPTE.github.io/tour-express/` marche.
5. Sur le téléphone, ouvrir cette adresse avec Chrome, menu ⋮, **Ajouter à l'écran d'accueil / Installer**.
6. Vérifier : mode avion, puis ouvrir l'appli par son icône.

**Mise à jour :** renvoyer les mêmes fichiers sur GitHub, avec un nouveau numéro dans `src/version.js`. Le téléphone affiche « Une nouvelle version est prête ».

**Attention :** les pièces sont enregistrées dans le navigateur du téléphone. Vider les données du site les efface : utiliser de temps en temps Paramètres > Tout copier dans un fichier.

## Numéros de version : `1.AJOUTS.CORRECTIFS`
- `1` : version 1.
- deuxième nombre : nombre d'ajouts ou de mises à jour (22 = ceux de la V22).
- troisième nombre : nombre de correctifs depuis le dernier ajout.

Exemples : 1.22.1 = la V22 + un correctif. Le prochain ajout donnera 1.23.0, puis un correctif sur cet ajout donnera 1.23.1.

## Contenu du dossier
```
index.html                  l'appli
manifest.webmanifest        nom et icônes pour l'installation sur téléphone
sw.js                       garde l'appli dans le téléphone (hors ligne) et gère les mises à jour
icones/                     logo et icônes
src/version.js              numéro de version
src/hors_ligne.js           installation et bandeau « nouvelle version »
src/style.css               apparence
src/moteur/                 les calculs (aucun affichage), dans l'ordre de chargement :
  01_geometrie.js             vecteurs, arcs, polylignes
  02_resolution.js            calcul des cotes inconnues
  03_contour.js               chanfreins, rayons, gorges, dégagements, filetages, profil complet
  04_outils.js                plaquettes, forets, matières, outils par défaut, conditions de coupe
  05_gamme.js                 gamme automatique, regroupement en OP10, OP20... (affichés « Zone 1, Zone 2 »)
  06_accessibilite.js         ce que la plaquette peut atteindre (angle de plongée, rayon de bec)
  07_points.js                points de départ et d'arrivée, matière restante
  08_parcours.js              parcours d'outil de chaque opération
  09_programme.js             écriture du code G
  10_simulation.js            relecture du programme, simulation, contrôles
  11_surepaisseurs.js         épaisseur de matière restante sur le profil
  12_exemples.js              pièce d'exemple
  13_automatique.js           gamme automatique, brut restant, outil manquant
  14_optimisation.js          bouton Optimiser, vitesse à vide
  15_references.js            lecture des références de plaquettes et de porte-outils
  16_reprise_gorge.js         reprise du brut derrière un épaulement avec un outil à gorge ou à tronçonner
src/interface/              les écrans, dans l'ordre de chargement :
  01_etat.js                  variables communes, sauvegarde, champs de saisie
  02_profil.js                saisie des éléments du profil
  03_outils.js                tourelle, montage, import d'outils
  04_usinage.js               gamme, assistant d'une opération
  05_messages.js              bandeau de messages, lancement des calculs
  06_dessin.js                dessin, zoom, simulation
  07_cotation.js              cotes automatiques, quadrillage, schéma du brut
  08_pages.js                 contenu des onglets, menu, dessins des plaquettes
  09_taches.js                lancement d'Automatique et d'Optimiser, cartes de résultat
  10_accueil.js               accueil, bibliothèque de pièces, partage, paramètres
  11_fiche.js                 fiche de réglage, dessin des porte-outils, liste des écrans
  12_guide.js                 guide de démarrage, écran gardé allumé
  13_lien.js                  pièce reçue de Plan Express par un lien, contrôlée champ par champ
  interface.js                démarrage, gestes et boutons (chargé en dernier)
anciennes_versions/         la version d'avant, pour pouvoir revenir en arrière
tests/                      banc de test (voir plus bas)
reference/                  la V22 d'origine, jamais modifiée
outils_claude/              l'outil qui a servi à produire la 1.22.1 à partir de la V22
```

## Le banc de test
Il garantit qu'une modification ne casse rien sans qu'on le voie.

- **Sans rien installer :** double-clic sur `tests/banc.html`, puis « Lancer le banc de test ».
- **Avec Node.js :** `node tests/lancer_banc.js` depuis le dossier du projet.

Le banc fait calculer 20 pièces de test (`tests/pieces_test.js`) par le moteur de la V22 et par celui de Tour Express. Pour chaque pièce, il compare tout, sans arrondi : profil, gamme, parcours, programmes des 4 commandes, simulation, temps. Les pièces passent par chaque partie du moteur : gorges avec chanfreins et rayons, perçages de tous genres, alésage et filetage intérieur, outil à gauche, matière restante, sens ↓ sans lissage, cotes à calculer, Z provisoire, piquage E, tronçonnage, et plusieurs pièces avec des erreurs voulues.

Tant que les correctifs doivent rester invisibles, le banc doit afficher « 20 pièces identiques ». Quand on changera volontairement un résultat, par exemple une nouvelle sortie Haas, le banc montrera la différence, et on la validera exprès.

## Pièces et outils
- **Charger** montre les pièces enregistrées (recherche, favorites, copie, partage, suppression).
- **Partager** envoie une pièce avec ses outils dans un fichier `..._tour_express.txt`, à ouvrir avec Importer.
- Chaque pièce garde une copie de ses outils (`outils`). Si un outil de l'atelier change, la pièce garde son programme et l'appli demande quoi faire (`figes` : `aVoir` ou `oui`).
- **Outils > Fiche** : ce qu'il faut monter, avec porte-outil et plaquette ; s'imprime ou s'enregistre en PDF.

## Automatique et Optimiser
**Automatique** ajoute les opérations manquantes, puis mesure le brut que la plaquette n'a pas atteint. S'il en reste, il essaie les autres outils montés (à gauche, plus pointus), sur les seules zones concernées. Si rien ne passe, il cherche dans les outils non montés, puis parmi des outils courants, et dit lequel manque.

**Optimiser** ne touche ni aux trajectoires ni aux conditions de coupe :
- à plus de 1 mm de la matière (2 mm contre le brut) : G0 si le déplacement est droit, avance de 1 mm/tr s'il est en biais ;
- en ressortant par le chemin déjà coupé, ou à plus de 0,2 mm d'une paroi : avance de 0,3 mm/tr ;
- opérations regroupées par outil, lissage enlevé s'il ne sert à rien.
Ces valeurs sont en haut de `src/moteur/14_optimisation.js`. Tout est recontrôlé en simulation à chaque modification ; à la moindre erreur, l'appli revient toute seule au parcours normal. Test : `node tests/lancer_optimisation.js`.

## Format des données (pièces, opérations, outils)
Les noms courts ci-dessous sont gardés tels quels : ce sont ceux des sauvegardes. Les fichiers exportés depuis la V22 restent donc lisibles par Tour Express.

**Pièce** : `nom`, `brut` {`d` Ø brut, `lg` longueur de barre (information seulement), `d0` Ø déjà percé, `sur` surépaisseur de face, `sortie` sortie du mandrin, `rallonge` longueur tournée au-delà de la pièce (vide : automatique), `mat` matière}, `dep` point de départ {`x` en Ø, `z` positif vers le mandrin}, `el` éléments du profil, `ops` gamme, `tronc` tronçonner à la fin, `corr` (`g42` correction par la machine, `calc` calculée dans les points), `arc` (`r` ou `ik`), `nmax` broche maxi, `no` n° de programme, `degX`/`degZ` point de dégagement, `vite` rouler plus vite à vide, `isoF`, `retS` ligne de retrait Siemens.

**Élément du profil** (`t` = type) :
- flèches `r` → (vers la face), `l` ← (vers le mandrin), `u` ↑, `d` ↓, cônes `ur` `ul` `dr` `dl` : `x` Ø d'arrivée, `z` Z d'arrivée, `lg` Z incrémental, `a` angle du cône ;
- arc `A` : `s` (`a` anti-horaire G3, `h` horaire G2), `r` rayon, `x`, `z`, `cx`/`cz` centre, `tl`/`tn` tangent avant/après, `alt` solution choisie ;
- chanfrein `C`, rayon `R` : `v` ;
- piquage `N` : `w` largeur, `d` profondeur, `fo` (`E` = forme E avec `r` rayon et `a` angle de sortie) ;
- filetage `T` : `sur` (`next` flèche d'après, `last` flèche d'avant), `p` pas, `l` longueur, `nt` entrées, `h` profondeur ;
- gorge `G` : `sur`, `w` largeur, `df` Ø du fond (ou Z du fond pour une gorge de face), `k1`…`k4` angle vif `-` / `C` / `R` et `v1`…`v4` sa taille ;
- point `P` : `x` ou `z` ou `lg`.

**Opération** : `k` type (`face`, `perc`, `rext`, `rint`, `fext`, `fint`, `gext`, `gint`, `gface`, `neck`, `ninn`, `text`, `tint`, `tronc`), `tool` n° de l'outil, `c` conditions tapées par l'utilisateur, `pa`/`pb` points de départ et d'arrivée, `da`/`db` sens d'approche et de dégagement, `dir` sens de coupe, `lis` lissage, `tr` ébauche ou finition de gorge, `cy` cycle, `prof`/`mode` perçage, `u` groupe d'OP.

**Outil** : `k` genre (`tour`, `gorge`, `filet`, `foret`, `degag`), `cote`, `nom`, `t` poste, `d` correcteur, `m` sens de broche, `nm` non monté, `porte` et `ref` références du porte-outil et de la plaquette, plus selon le genre : `plq` plaquette, `kr` angle d'attaque, `r` rayon de bec, `la` longueur d'arête, `marge`, `sens` (`g` à gauche), `dmin`, `w` largeur, `ft` genre de foret, `dia`, `pt` angle de pointe, `pas`, `arr`.

## Prudence
Le contrôle par la simulation vérifie que le programme est cohérent avec lui-même, pas qu'il est juste pour ta machine. Avant d'usiner : relire, puis passer à vide en bloc à bloc.
