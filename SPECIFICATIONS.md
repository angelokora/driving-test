# Driving Test : spécifications

Simulateur de conduite dans le navigateur (Three.js) pour **comprendre le lien entre les tours de volant, l'angle des roues et la trajectoire de la voiture**. Public : une personne qui prépare le permis de conduire et qui a du mal à se représenter ce que veut dire « un demi-tour de volant » ou pourquoi une voiture ne va pas forcément tout droit volant droit.

Ce n'est pas un jeu de course : vitesses d'auto-école, précision de la direction, lisibilité avant tout.

## 1. Principes pédagogiques

1. **Les flèches tournent le volant, pas la voiture.** La voiture réagit à l'angle des roues avant et à sa vitesse. À l'arrêt, tourner le volant ne fait pas tourner la voiture (mais les roues bougent, et on le voit).
2. **Le volant se compte en tours**, comme le dit le moniteur : « un quart de tour », « un demi-tour », « deux tours ».
3. **Le volant reste où on l'a mis** quand on relâche les touches (option de retour au centre désactivée par défaut).
4. **Volant droit ne veut pas dire voiture droite.** Une dérive réglable simule une voiture qui tire d'un côté : il faut par exemple garder environ 0,1 tour à droite pour rouler droit.
5. **Tout ce qui est invisible en vrai est rendu visible** : angle des roues, trajectoire prévue, traces des pneus.

## 2. Modèle physique (`src/sim/`)

Le dossier `src/sim/` ne dépend pas de Three.js. Il est entièrement testé avec Vitest.

### 2.1 Unités et repère

- Mètres, secondes, radians en interne. Les degrés et les tours ne servent qu'à l'affichage et aux réglages.
- Repère Three.js : Y vers le haut, la voiture roule sur le plan XZ.
- État de la voiture : position `(x, z)` du **milieu de l'essieu arrière**, cap `heading` (radians), vitesse signée `speed` (m/s, négative en marche arrière).
- Vecteur avant : `forward = (sin(heading), 0, cos(heading))`.
- Convention de signe pour toute la direction : **positif = droite**.

### 2.2 Volant (`steering.ts`)

| Grandeur | Défaut | Réglable |
|---|---|---|
| Position du volant `wheelTurns` | 0 (en tours, positif = droite) | non |
| Butée | ±1,5 tour | oui (1 à 2) |
| Pas par appui `stepTurns` | 0,1 tour (36°) | oui (0,05 à 0,5) |
| Répétition en maintenant la touche | 1 pas toutes les 150 ms | oui |
| Démultiplication `steeringRatio` | 15 (1 tour de volant = 24° aux roues) | oui (12 à 18) |
| Dérive `biasTurns` | -0,12 tour (la voiture tire à gauche) | oui (-0,3 à 0,3) |
| Retour au centre | désactivé | oui (vitesse de retour de 0 à 5 tours/s, défaut 1) |

Angle des roues avant :

```
roadWheelAngle = (wheelTurns + biasTurns) × 360° / steeringRatio
```

Exprimer la dérive en tours de volant permet de dire simplement : « avec cette voiture, il faut garder 0,12 tour à droite pour aller droit ».

Arrondir `wheelTurns` au pas le plus proche n'est **pas** demandé : la souris et le tactile donnent des valeurs continues.

### 2.3 Véhicule (`vehicle.ts`)

Modèle cinématique dit « bicyclette » (pas de glissement, adapté aux basses vitesses) :

```
x       += speed × sin(heading) × dt
z       += speed × cos(heading) × dt
heading -= (speed / wheelbase) × tan(roadWheelAngle) × dt
```

Le signe moins garantit que « roues à droite + marche avant » fait tourner la voiture vers sa droite. Un test unitaire le vérifie (voir 2.5).

| Grandeur | Défaut |
|---|---|
| Empattement `wheelbase` | 2,5 m |
| Longueur / largeur de caisse | mesurées sur le modèle 3D de la voiture (environ 4,4 m / 1,7 m, voir section 4) |
| Vitesse max avant | 30 km/h (réglable 10 à 50) |
| Vitesse max arrière | 10 km/h |
| Accélération (↑ maintenue) | 2 m/s² |
| Freinage (↓ maintenue en marche avant) | 5 m/s² |
| Ralentissement naturel (rien d'appuyé) | 1 m/s² |

Marche arrière : à l'arrêt complet, si ↓ est maintenue plus de 300 ms, la voiture recule. En marche arrière, ↑ freine.

### 2.4 Boucle de simulation

- Pas de temps fixe de 1/60 s, découplé du rendu (accumulateur). Le rendu interpole ou lit le dernier état.
- Pause (Espace) : la simulation s'arrête, le rendu et les caméras continuent.
- Ralenti : facteur de temps réglable (0,25 à 1).

### 2.5 Tests minimum de `src/sim/`

- Volant à 0 et dérive à 0 : la voiture avance en ligne droite.
- Volant à droite et marche avant : la voiture tourne vers sa droite (produit vectoriel `forward_avant × forward_après` dans le bon sens).
- Volant à droite et marche arrière : l'avant de la voiture part vers la gauche (comportement réel).
- Dérive négative et volant à 0 : la voiture tourne à gauche ; volant à `-biasTurns` : ligne droite.
- À vitesse nulle, tourner le volant ne change pas le cap.
- La butée est respectée.
- Rayon de braquage à la butée cohérent avec `wheelbase / tan(angle max)` : environ 3,44 m au milieu de l'essieu arrière avec les valeurs par défaut (butée 1,5 tour, démultiplication 15, soit 36° aux roues).

## 3. Circuit (`src/sim/track.ts` + `src/scene/trackMesh.ts`)

Circuit en boucle, route de 6 m de large (deux voies de 3 m), décrit par des données dans `track.ts` ; le mesh en découle. Dans l'ordre de parcours :

1. **Parking de départ** : un petit parking (environ 24 × 16 m) relié à la boucle par une allée. Il compte 6 places en bataille (2,5 × 5,5 m) marquées au sol, dont 3 occupées par des voitures garées. La voiture de l'élève démarre dans une place libre, garée en marche arrière (le nez vers l'allée), volant droit. La touche R et « Replacer la voiture » la ramènent à cette place.
2. **Longue ligne droite** d'au moins 80 m, pour l'exercice « trouver le vrai tout droit ».
3. **Virage large** (rayon d'environ 18 m).
4. **Rue de créneau** : ligne droite avec, à droite, une bande de stationnement de 2,2 m et un trottoir. Des voitures garées y laissent **trois places libres** de longueurs différentes : facile (environ 8,5 m), normale (environ 7 m), difficile (environ 6,2 m, soit 1,3 fois la longueur de la voiture).
5. **Chicane** (S) : deux virages enchaînés de sens opposé.
6. **Épingle** : virage serré proche de la limite de braquage (rayon d'environ 6 m).
7. **Virage à angle droit** (rayon d'environ 8 m) qui ramène vers le début de la boucle.

- La boucle se referme exactement (écart de moins de 1 cm, vérifié par un test).
- Le parking, son allée et la bande de stationnement comptent comme surface roulable (pas d'indicateur « hors piste »).
- Hors piste : herbe, la voiture continue de rouler (pas de mur), un indicateur « hors piste » s'affiche.

## 4. Rendu 3D (`src/scene/`, `src/cameras/`)

- Voiture de l'élève : modèle **Kiri 86** de Daniel Zhabotinsky (Sketchfab, licence CC BY 4.0), au format FBX dans `public/assets/models/kiri86/`, chargé avec `FBXLoader`. Il a quatre roues séparées (`kiri86_Wheel_FL`, `_FR`, `_RL`, `_RR`), un volant séparé (`kiri86_Steering_Wheel`) et un intérieur texturé (`kiri86_Interior`). Le modèle est mis à l'échelle de façon **uniforme** pour que son empattement fasse exactement 2,5 m ; la longueur et la largeur de la simulation sont celles mesurées sur le modèle. Les roues avant pivotent selon `roadWheelAngle`, toutes les roues tournent selon la distance parcourue.
- Habitacle : celui du modèle. Le volant du modèle tourne de `wheelTurns × 360°` autour de l'axe de sa colonne ; un repère `--color-accent` est ajouté à midi. Seul le compteur de vitesse construit par le code est conservé s'il trouve sa place ; les autres éléments de l'habitacle construits par le code sont retirés.
- Repli : si le modèle ne se charge pas, la berline `sedan.glb` du Car Kit de Kenney (CC0) est utilisée.
- Voitures garées et décor : autres modèles du Car Kit (`suv`, `van`, `taxi`, `hatchback-sports`).
- Sol : textures CC0 d'ambientCG dans `public/assets/textures/` (asphalte `Asphalt031`, herbe `Grass004`), répétées en tuiles ; les lignes de marquage restent dessinées par le code par-dessus.
- Crédits des assets : `public/assets/CREDITS.md`.
- Volant 3D dans l'habitacle, qui tourne exactement de `wheelTurns × 360°`.
- Une lumière directionnelle et une lumière ambiante. Ombres activables dans les réglages (désactivées par défaut sur mobile).
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`.

### Vues

| Vue | Touche | Description |
|---|---|---|
| Dessus | 1 | Caméra au-dessus de la voiture, qui la suit. Option : orientée vers le nord ou dans le sens de la voiture. La caisse devient semi-transparente pour montrer les quatre roues à leur vraie place ; les roues avant sont colorées et une petite flèche au sol indique leur direction. Aucun repère ne dépasse de la taille réelle des roues. |
| Habitacle | 2 | Place du conducteur (à gauche), regard vers l'avant. Habitacle stylisé construit par le code : planche de bord, bloc compteur avec un compteur de vitesse dont l'aiguille suit la vitesse, montants de pare-brise, bord du toit, rétroviseur intérieur ; le capot reste visible. Volant à trois branches avec repère à midi. |
| Arrière | 3 | Troisième personne, derrière la voiture et légèrement au-dessus, avec un suivi lissé. |

La touche V passe à la vue suivante. Un menu à l'écran permet aussi de choisir.

## 5. Interface (`src/ui/`)

### 5.1 Volant à l'écran (HUD)

- Grand volant 2D (SVG) en bas de l'écran, qui tourne de `wheelTurns × 360°`, avec un **repère à midi**.
- Texte : « Volant : 0,5 tour à droite », « droit » à 0. Format français : virgule décimale, jusqu'à deux décimales sans zéro inutile (« 0,25 tour », « 0,5 tour », « 1,5 tour »), pour que les quarts de tour du moniteur s'affichent tels quels.
- Sous le texte : « Roues : 12° à droite ».
- Indication visuelle de la butée.
- Option : afficher la dérive (« cette voiture tire à gauche »), masquée par défaut pendant l'exercice « vrai tout droit ».

### 5.2 Volant à la souris ou au doigt

- Glisser autour du centre du volant HUD le fait tourner. Les angles s'accumulent pour permettre plusieurs tours, dans la limite de la butée.
- Sur écran tactile, deux boutons « avancer » et « freiner / reculer » remplacent ↑ et ↓.

### 5.3 Aides visuelles

- **Trajectoire prévue** : on intègre le modèle sur les 15 prochains mètres avec l'angle actuel des roues, et on dessine une ligne au sol (devant en marche avant, derrière en marche arrière). Activée par défaut.
- **Traces de pneus** : traces au sol des quatre roues, avec un nombre de points limité (buffer circulaire). Bouton « effacer les traces ».
- **Rétroviseur** : rectangle en haut à gauche de l'écran (sans chevaucher la barre du haut) qui montre ce qui se passe derrière la voiture, vu depuis le rétroviseur intérieur. L'image est inversée gauche-droite, comme dans un vrai miroir. Disponible dans les trois vues. Désactivé par défaut, activé avec la touche M ou dans les réglages ; l'état est mémorisé.

### 5.4 Panneau de réglages

Avec `lil-gui`, sur le côté. Groupes :

- Volant : pas, répétition, butée, démultiplication, retour au centre.
- Voiture : dérive, dérive aléatoire (bouton), vitesse max.
- Affichage : vue, orientation de la vue de dessus, trajectoire, traces, roues en évidence, rétroviseur, ombres.
- Simulation : pause, ralenti, réinitialiser la position.

Les réglages sont gardés dans `localStorage` (lecture et écriture dans un `try/catch`, avec repli sur les valeurs par défaut).

### 5.5 Contrôles clavier

| Touche | Action |
|---|---|
| ← / → | Tourner le volant d'un pas (maintien = répétition) |
| ↑ | Accélérer (en marche arrière : freiner) |
| ↓ | Freiner, puis reculer après l'arrêt |
| C | Remettre le volant droit (position 0) |
| V, 1, 2, 3 | Changer de vue |
| Espace | Pause |
| R | Replacer la voiture au départ |
| M | Afficher ou masquer le rétroviseur |

Quand la fenêtre perd le focus (changement d'application, d'onglet), toutes les touches sont considérées comme relâchées.

### 5.6 Design

Version légère du design system : `src/styles/tokens.css` (couleurs, espacements, typographie, rayons) et composants réutilisables dans `src/ui/`. Pas de style isolé dans le code des fonctionnalités.

## 6. Exercices guidés (`src/exercises/`)

Un menu « Exercices » propose : conduite libre (par défaut), consignes du moniteur, trouver le vrai tout droit, créneau. Chaque exercice a un écran de consigne, un déroulé et un écran de résultat.

### 6.1 Consignes du moniteur

- L'appli affiche (et peut lire à voix haute avec `speechSynthesis` si activé) une consigne **relative à la position actuelle** du volant : « un quart de tour à gauche », « un demi-tour à droite », « un tour à gauche », « remettez droit ».
- Réussite quand le volant atteint la cible à ±0,05 tour et y reste 1 s. Les roues et la trajectoire prévue montrent l'effet.
- Faisable à l'arrêt. Une série de 10 consignes, avec le score et le temps moyen à la fin.

### 6.2 Trouver le vrai tout droit

- Dérive tirée au hasard entre -0,25 et 0,25 tour, cachée.
- La voiture est placée au début de la longue ligne droite et roule à vitesse constante (15 km/h, sans ↑).
- Objectif : rester à moins de 0,5 m de l'axe pendant 5 s.
- Fin : on révèle la dérive et la position du volant qui allait droit.

### 6.3 Créneau

- Se fait dans la rue de créneau (section 3). L'élève choisit la place : facile, normale ou difficile. La voiture démarre en parallèle, devant la place choisie.
- Réussite : voiture entièrement dans la place, écart d'angle de moins de 5°, aucun contact.
- Collisions : test de boîtes orientées (OBB) avec les voitures garées et le trottoir.
- Résultat : nombre de manœuvres, nombre total de tours de volant effectués.

## 7. Hors périmètre (V1)

- Physique réaliste (adhérence, glissement, transferts de masse), boîte de vitesses, embrayage.
- Autres usagers, feux, panneaux.
- Volant de jeu physique (Gamepad API) : piste pour une V2.

## 8. Stack

- Vite, TypeScript (strict), Three.js, lil-gui, Vitest.
- Aucun framework d'interface.
- Scripts : `npm run dev`, `npm run build`, `npm run test`, `npm run typecheck`.
