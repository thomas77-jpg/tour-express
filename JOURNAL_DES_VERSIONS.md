# Journal des versions

## 1.37.0 (23/12/2026) : vitesses et avances vérifiées, bronze
Les valeurs proposées ont été comparées à des repères de fabricants et d'enseignement. Elles sont cohérentes, plutôt prudentes. Changé :
- Nouvelle matière : bronze (120 m/min en ébauche, 150 en finition, foret HSS 25, carbure 80, plaquettes 110). Pour un bronze dur, baisser.
- Inox : avance des forets HSS et carbure à 0,01 × Ø (0,015 avant), alésoir à 4 m/min (6 avant).
- Avance de tournage limitée par le rayon de bec : 0,4 × rayon en ébauche et dressage, 0,3 × rayon en finition. Un R0,8 en ébauche et un R0,4 en finition ne changent pas. Écart voulu avec la V22.
- Changer de matière efface les vitesses, avances, passes et nombres de passes tapés à la main. Les surépaisseurs, profondeurs et approches restent. L'appli le dit sous la matière, avec un bouton pour revenir à l'ancienne matière et à ses réglages.

## 1.36.1 (22/12/2026) : gorge entre deux épaulements
Sans reprise arrière, le code G ne change pas.
- « Automatique » propose maintenant l'outil à tronçonner ou à gorge déjà monté pour une gorge fermée. Avant, si l'épaulement côté mandrin était plus gros que l'autre (gorge Ø20 entre Ø40 et Ø45), le retrait rapide de la reprise redescendait trop bas et touchait cet épaulement. Le contrôle voyait la collision et la proposition disparaissait sans rien dire.
- L'outil est proposé même s'il ne peut pas tout finir. L'appli dit combien il restera, où, et pourquoi (coupe inclinée), puis quel outil finirait le coin.
- Reprise arrière : l'outil passe au-dessus de tout ce qu'il survole, descend en rapide jusqu'à 1 mm au Ø de la matière, et ne va plus dans les petits restes de rayon de bec au pied d'un épaulement qui monte. Le décollement final ne frotte plus la paroi.
- « Fais cette zone avec une gorge » ne s'affiche plus quand une reprise arrière est dans la gamme.

## 1.36.0 (22/12/2026) : pièces envoyées par Plan Express
Le code G ne change pas : même calcul, mêmes programmes.
- Plan Express, l'appli qui lit un plan en photo, peut ouvrir Tour Express avec la pièce dedans : nom, profil et matière. Elle s'ajoute à la bibliothèque et s'ouvre sur Brut, à remplir comme d'habitude.
- La pièce voyage dans l'adresse, après le « # ». Cette partie reste dans le téléphone. Chaque valeur reçue est contrôlée.

## 1.35.0 (22/12/2026) : chute de la pièce, foret, point de dégagement, numéros
- Tronçonnage : la vitesse programmée ne change pas pendant la coupe. Sur les 3 derniers millimètres avant que la pièce se détache, la broche passe à 650 tr/min (G97) et l'avance baisse à 60 %. Elle reste lente jusqu'à la fin. Réglable sur l'opération ; 0 = ne pas ralentir. Sur un gros Ø déjà plus lent, rien ne change. Écart voulu avec la V22.
- « Automatique » : si le Ø mini de la barre d'alésage est rempli, l'appli prend un foret assez gros, ou dit lequel il manque. S'il n'est pas rempli, elle le demande.
- Paramètres > Point de changement d'outil : le même pour toutes les pièces, compté depuis la pièce (G54, comme avant : X200 Z100) ou en position machine (G53). En G53, la tourelle y va aussi au début du programme.
- Chaque pièce a son numéro de programme. L'appli prévient si deux pièces ont le même.

## 1.34.0 (22/12/2026) : vérification avant les premiers essais
Corrigé :
- Pièce percée et tronçonnée : l'appli perce et alèse maintenant plus loin que la saignée (largeur de l'outil + 0,3 mm). Avant, l'outil à tronçonner continuait jusqu'à l'axe après la chute de la pièce. Il s'arrête maintenant juste après avoir traversé la paroi. Écart voulu avec la V22. Une profondeur de perçage écrite à la main n'est pas changée.
- Gorge au bout d'un filetage pas encore usinée : c'est une erreur, le code est bloqué. Avant, le filetage finissait en pleine matière avec une simple alerte.
- Outil à tronçonner démonté : l'appli demande de le monter. Elle ne prend plus un outil à gorge à sa place sans le dire.
- Reprise arrière : l'outil choisi doit vraiment tout finir, piquage compris. Un outil droit pouvait être pris alors qu'il laissait 0,3 mm.
- Filetage ou gorge ajoutés après un trait droit : ils se posent sur ce trait, plus sur le suivant.
- « Vider la gamme » efface aussi le résultat d'« Automatique ». Messages déplacés sur l'écran Brut retirés. « Garder Z » n'est plus le bouton principal.
Ajouté :
- Code : liste « À vérifier avant de lancer », outil par outil (rayon et position de bec, barre d'alésage, longueur de lame, tourelle dégagée).
- Filetage : nombre de passes au choix, et ce qu'enlèvent vraiment la première et la dernière.
- Outils à gorge et à tronçonner : « Profondeur maxi », contrôlée si elle est remplie.
- « Automatique » plus rapide sur les pièces complexes.

## 1.33.0 (22/12/2026) : brut derrière un épaulement, avec l'outil à tronçonner
- « Automatique » : s'il reste du brut derrière un épaulement, l'appli propose de le finir avec un outil à gorge ou à tronçonner de la tourelle, d'ajouter un outil à gauche, ou de laisser comme ça. Rien n'est ajouté sans réponse.
- Nouvelle opération « Reprise arrière » (Usinage > Ajouter > Gorges et dégagements) : dégrossit par plongées, descend le long de la face arrière, suit le pied (piquage, rayon, chanfrein), puis tire vers le mandrin. Elle tient compte de la largeur et de la coupe inclinée de l'outil.
- Elle est placée juste avant le tronçonnage, pour ne pas changer d'outil deux fois.

## 1.32.0 (22/12/2026) : créer un outil avec sa référence
- Outils > Ajouter un outil : on tape la référence de la plaquette (DNMG 15 06 08) et l'outil se remplit : forme, longueur d'arête, rayon. L'appli montre ce que veut dire chaque morceau du code.
- Référence du porte-outil, facultative (PDJNR 2525 M15, S25T-SDUCR 11) : angle d'attaque, sens, extérieur ou intérieur, Ø mini de perçage. L'appli prévient si la plaquette et le porte-outil ne vont pas ensemble.
- Lus aussi : écriture en pouces (CNMG 432), filetage (16ER 1.50 ISO, 16ER AG60), gorges MGMN et N123.
- Fiche d'un outil : si la référence tapée dit autre chose que la fiche, un bouton « Remplir la fiche » la met d'accord. Rien ne change sans ce bouton.
- Nouvelles formes : CCMT, DCMT, TCMT, VBMT, VCMT, SCMT, WCMT.
- « Créer sans référence » garde l'ancienne façon de faire.

## 1.31.1 (22/12/2026) : vérification complète
- Corrigé : une pièce percée sans tronçonnage, dessinée jusqu'au trou côté mandrin, était refusée (« il n'y a plus de paroi »). Le contrôle prenait la face arrière pour une paroi.
- Corrigé : avec la gorge DIN 76 d'un petit filetage (M10 et moins), l'outil à gorge de 3 mm est trop large et « Automatique » ne proposait rien. Il prend maintenant un outil plus étroit de la liste, ou dit lequel il manque avec un bouton pour l'ajouter.
- Corrigé : dans la gorge DIN 76 d'un M6 ou plus petit, l'outil à fileter était refusé pour quelques centièmes. Il sort maintenant un peu plus tôt. « Rallonge » écrite à la main : rien ne change.

## 1.31.0 (22/12/2026) : écrans plus clairs
Le code G ne change pas : même calcul, mêmes programmes.
- Guide de démarrage : quatre écrans à la première ouverture. Le bouton « ? » en haut le rouvre.
- Onglets : coche verte sur les étapes finies (brut, profil, outils, usinage), et bouton « Suivant » vers l'étape d'après.
- Profil : grosses touches Monter, Descendre, Mandrin, Pointe. Chaque trait de la bande montre sa cote. Le réglage du trait choisi est au-dessus des touches. Biais, arc, piquage, point et « tous les angles » sont dans « Plus », qui reste ouvert ou fermé comme on l'a laissé.
- Profil : la pièce reste entière à l'écran, le trait choisi est en orange. Avant, tout ce qui venait après lui était caché. En cas d'erreur, le dessin s'arrête encore au trait choisi.
- Annuler et Rétablir sont sur le dessin, en haut à droite.
- Usinage : une ligne par opération avec son temps. On la touche pour ouvrir une fiche avec l'outil et les réglages principaux. « Plus de réglages » ouvre l'écran complet d'avant.
- Usinage : les flèches pour déplacer une opération n'apparaissent qu'avec « Changer l'ordre ».
- À l'écran, « OP10, OP20 » devient « Zone 1, Zone 2 ». Le programme garde OP10, OP20.
- Une ébauche ou une finition faite avec un outil à gauche s'appelle « arrière » à l'écran.
- « Parcours contrôlé » est remplacé par ce qui est vraiment vérifié : les trajets de la plaquette, pas le corps du porte-outil.
- Le bouton Retour du téléphone ferme l'opération ouverte, sans quitter la pièce.
- L'écran reste allumé sur Simulation et Code, si le navigateur le permet.
- Petits mouvements : la page glisse, le profil et le trait choisi se dessinent. Désactivés si le téléphone demande moins d'animations.

## 1.30.1 (22/12/2026) : icône de l'appli
- L'icône de l'écran d'accueil est maintenant le logo en couleurs sur fond clair. La précédente ressemblait trop à l'ancienne. Les fichiers ont changé de nom pour que le téléphone la remplace.

## 1.30.0 (22/12/2026) : coupe inclinée au tronçonnage, pièces percées
- Outils > Gorge, tronçonnage : « Angle de coupe » et « Pointe la plus longue » (côté pièce ou côté barre). Le dessin, la simulation, le chanfrein arrière et les contrôles en tiennent compte. Vide ou 0 : coupe droite, comme avant.
- Profil parti de la face d'une pièce percée (X5 Z0, monter, reculer, descendre, revenir) : l'appli propose de compter le trou et remet le profil dans l'ordre.
- Corrigé : « Automatique » prenait un foret plus gros que le trou quand aucun ne convenait. Il dit maintenant quel foret il manque, avec un bouton pour l'ajouter.
- Petit trou droit (Ø12 ou moins) avec un foret au Ø exact : perçage seul, sans alésage.
- Vérification complète des réglages d'outils avec la V22 : tous les champs de la V22 sont présents.

## 1.29.0 (22/12/2026) : gorge de filetage normée
- Profil > Filetage : bouton « Ajouter la gorge DIN 76 » (forme A, filetages extérieurs, pas de 0,5 à 6). Le Ø du fond, la largeur et le rayon viennent du tableau de la norme selon le pas, et le filetage s'arrête au bord de la gorge.
- « Automatique » finit aussi le chanfrein ou le rayon au bord d'une zone reprise par un autre outil (exemple : derrière un épaulement, avec un outil à gauche).

## 1.28.0 (22/12/2026) : bout de pièce et logo
- Corrigé : sur une rondelle ou une bague avec un chanfrein (ou un rayon) côté mandrin, la finition entamait la pièce. Le Ø est maintenant tourné droit, et le chanfrein arrière est fait par l'outil à tronçonner : saignée, dégagement, chanfrein avec le coin droit, puis coupe.
- Sans tronçonnage, l'appli prévient que ce chanfrein n'est pas usiné.
- Brut > « Usiner plus loin que la pièce » : longueur tournée après la fin de la pièce, pour laisser la place à l'outil à tronçonner. Vide : largeur de l'outil plus 1 mm, comme avant.
- La case « Tronçonner la pièce à la fin » ajoute ou enlève tout de suite l'opération quand la gamme existe déjà.
- Corrigé : « Automatique » pouvait réclamer un outil manquant pour la matière que l'outil à tronçonner enlève de toute façon.
- Écart voulu avec la V22 : seulement les pièces qui se referment vers l'axe côté mandrin, avec un chanfrein ou un rayon arrière, un tronçonnage ou une rallonge.
- Nouveau logo, redessiné en vectoriel, et nouvelles icônes.

## 1.27.1 (22/12/2026)
- Corrigé : le résultat d'« Optimiser » restait affiché après une modification de la pièce (il ne pouvait déjà pas être appliqué).

## 1.27.0 (22/12/2026) : fiche de réglage
- Outils > Fiche : poste, correcteur, sens de broche, dessin du porte-outil, plaquette, position de bec, opérations. Pour la pièce ou pour toute la tourelle. S'imprime ou s'enregistre en PDF.
- Deux champs facultatifs par outil : références du porte-outil et de la plaquette.

## 1.26.0 (22/12/2026) : accueil et bibliothèque de pièces
- Écran d'accueil : reprendre, nouvelle pièce (avec son nom), charger, paramètres. Le bouton Retour du téléphone y ramène.
- Charger : miniature de chaque pièce, recherche, favorites, copier, partager, supprimer.
- Partage d'une pièce avec ses outils par le téléphone.
- Chaque pièce garde ses outils : modifier un outil de l'atelier ne change plus les anciens programmes sans prévenir.
- Paramètres : commande, broche maxi, copie de sauvegarde (avec rappel), recherche de mise à jour, version.

(1.26.0 et 1.27.0 livrées ensemble.)

## 1.25.0 (21/12/2026) : Optimiser
- Bouton « Optimiser » : temps avant / après, détail des gains, puis « Appliquer » ou « Laisser comme avant ».
- Sur les 13 pièces de test calculables : 6,5 % de temps en moins au total, de 0 à 17 % selon la pièce.
- Trajectoires identiques, vérifiées point par point ; distance à la matière revérifiée sur une grille plus fine ; 4 commandes testées.
- Case « Rouler plus vite à vide » pour l'enlever à tout moment.

## 1.24.0 (21/12/2026) : brut restant dans Automatique
- « Automatique » reprend le brut restant avec un autre outil de la tourelle (outil à gauche compris), en ébauche et en finition.
- Si aucun outil ne passe : « Il manque : ... », avec un bouton pour le monter ou l'ajouter.
- Bouton « Annuler » après Automatique. L'écran ne se fige plus pendant la recherche.
- L'alerte « plaquette limitée » disparaît quand un autre outil a repris toute la zone.

(1.24.0 et 1.25.0 livrées ensemble.)

## 1.23.0 (21/12/2026) : nouvelle interface et appli installable

**Moteur :** aucun changement de calcul, le code G reste identique à la V22 (banc de 20 pièces, plus les 2 pièces d'exemple comparées dans l'appli pour les 4 commandes).

**Nouveau :**
- interface claire d'après les maquettes de l'utilisateur, logo, icônes, barre d'onglets ; paysage, tablette et PC pris en charge ;
- Brut, Outils, liste des usinages et Code en plein écran ;
- Brut : schéma à l'échelle avec la pièce dedans, Plein / Creux, longueur de barre facultative avec contrôle ;
- Profil : pièce entière, cotes automatiques (bouton pour les cacher), touches avec icônes, bouton Rétablir ;
- Outils : dessin de la plaquette avec sa vraie forme et son orientation, fiche par outil ;
- Usinage : cartes avec ce que fait l'opération, outil, temps et état ; bouton « Automatique » en haut ;
- Simulation : lecteur avec temps écoulé / temps total, début, fin ;
- Code : lignes numérotées ; menu ⋮ : nouvelle, copier, exporter, importer, supprimer, version ;
- appli installable, hors ligne, avec mise à jour proposée.

**Corrigé :**
- Annuler pouvait remettre le profil d'une autre pièce après un import ou une suppression ;
- 111 commentaires du moteur étaient au bout de la ligne précédente dans la 1.22.1 : remis au bon endroit.

**Interface lisible :** découpée en 9 fichiers, vrais noms, commentaires.

**Pas encore fait :** bouton « Optimiser », matière résiduelle dans « Automatique », outil manquant signalé.

## 1.22.1 (21/12/2026) : clone lisible de la V22

**Ce qui ne change pas :** le fonctionnement. Le banc de test compare la V22 et Tour Express sur 20 pièces : profils, parcours, programmes Haas, Fanuc, Siemens et ISO, simulation. Tout est identique au caractère près. Dans Chrome, les écrans de code G des pièces d'exemple sont aussi identiques.

**Ce qui change :**
- le moteur, qui tenait sur 845 lignes compactées, est découpé en 12 fichiers mis en forme et commentés en français ;
- 96 noms globaux et 544 variables ont de vrais noms (`genererParcours`, `rayonBec`, `zFaceActuelle`…) ;
- 25 morceaux de code mort ou trompeur sont enlevés ou simplifiés, sans effet sur les résultats : variables jamais utilisées, une condition toujours vraie, une boucle « densifie » qui ne faisait que recopier, deux branches identiques, `'gextgintgface'.includes(k)` remplacé par une vraie liste, et un calcul de rayon de retrait réécrit simplement ;
- la sauvegarde s'appelle `tour-express` et ne touche jamais celle de la V22 ;
- plus de reprise automatique des pièces d'une ancienne version de la V22 (départ à neuf) ;
- titre « Tour Express », fichier d'export `tour_express_sauvegarde.json` ;
- nouveau : le banc de test (`tests/`).

**Pas encore fait :** l'interface (`src/interface/interface.js`) est seulement mise en forme. Ses noms et commentaires viendront au lot 3, avec l'affichage de la version.
