// La consigne vient du catalogue. Ici, le calcul du score et une astuce par jeu.
export const AIDE = {
  bowling: [
    'Cinq manches, deux lancers par manche. Chaque quille vaut 10 points. Un spare ajoute 65 points. Un strike ajoute de 150 à 350 points selon la précision et la force, puis 60 de plus à chaque strike d’affilée.',
    'La boule suit ton doigt : trace une courbe pour contourner le seau. Arrête-toi dans la zone claire de la jauge, car trop fort, les quilles volent sans s’entraîner. Les flèches au sol montrent où Octave va s’arrêter.',
  ],
  lancer: [
    'Tu as trois lancers. Seule la meilleure distance compte, rebonds compris.',
    'Lâche Pépin quand il monte vers la droite. Tape à nouveau juste avant de toucher le sol pour rebondir plus loin.',
  ],
  tremplin: [
    'Les trois sauts s’additionnent. La distance, le style et la réception comptent.',
    'En vol, appuie pour te pencher en avant. Relâche pour te redresser avant de toucher la neige.',
  ],
  curling: [
    'Sur tes six lancers, plus tu finis près du centre, plus tu marques. Bats la meilleure pierre d’Octave pour doubler tes points de précision.',
    'Si ta pierre risque de s’arrêter trop tôt, frotte juste devant elle. Elle ira plus loin et plus droit.',
  ],
  golf: [
    'Tu as 75 secondes. Rentre la balle en peu de coups et ramasse les étoiles en chemin.',
    'Une planète attire la balle. Vise à côté pour contourner un obstacle et gagner un bonus d’orbite.',
  ],
  penalty: [
    'Sur tes 15 tirs, enchaîne les buts et vise les coins. Une étoile dans le but rapporte 100 points de plus.',
    'Commence ton trait d’un côté, puis courbe-le vers l’autre. Quand Octave met ses lunettes, surprends-le avec un tir droit.',
  ],
  rover: [
    'Chaque salto réussi ajoute des mètres à la distance parcourue. Une réception bien à plat rapporte davantage.',
    'En l’air, accélère pour lever le nez et relâche pour le baisser. Aligne les roues avec la pente.',
  ],
  arc: [
    'Les cibles lointaines rapportent davantage. Enchaîne les tirs au centre pour faire grimper le multiplicateur.',
    'Si le vent souffle vers la droite, vise à gauche. Plus la flèche vole longtemps, plus elle dévie.',
  ],
  sumo: [
    'Les coups et les parades rapportent des points. Le gros lot, c’est de faire sortir un rival juste après l’avoir touché.',
    'Quand un rival te fonce dessus, lâche juste avant le choc pour le sonner. Pousse-le ensuite vers le bord.',
  ],
  fronde: [
    'La hauteur et les sauts parfaits rapportent des points. Une série de huit sauts parfaits transforme Pépin en comète.',
    'Tape quand Pépin se dirige vers le centre de la prochaine planète. Revenir sur une planète déjà visitée casse ta série.',
  ],
  alunissage: [
    'Sur les six livraisons, vise le centre et pose-toi en douceur. Le carburant qui reste rapporte aussi des points.',
    'Appuie sur un côté pour incliner la navette. Pour freiner tout droit, appuie au milieu ou avec les deux pouces.',
  ],
  demolition: [
    'Un tir enlève tout le groupe de même couleur. Dès trois blocs, tu gagnes un bonus. Après la chute, quatre blocs réunis déclenchent une cascade.',
    'Tourne la tour pour repérer deux groupes de même couleur, puis retire les blocs qui les séparent.',
  ],
  chamboule: [
    'Tu as trois balles par pile. Plus tu fais tomber d’objets d’un coup, plus chacun rapporte. Les balles économisées donnent un bonus.',
    'Vise le support qui porte le plus d’objets. S’il est trop lourd, frappe juste au-dessus.',
  ],
  slalom: [
    'Ton score, c’est la distance parcourue avant que l’avalanche te rattrape. Frôler un piquet te donne de l’élan.',
    'Chaque tape inverse ton virage. Regarde déjà la porte suivante quand tu passes près du piquet.',
  ],
  hockey: [
    'Les arrêts en série paient davantage. Avance sur la glace pour passer à ×2 ou ×3, au risque de te faire lober.',
    'Place le centre du gardien sur la trajectoire. Un arrêt du bout du bras peut renvoyer la rondelle en jeu.',
  ],
  basket: [
    'Les paniers sans toucher le cercle font monter ton multiplicateur. Un panier au dernier instant vaut double.',
    'Arrête de taper juste au-dessus du panier. Laisse le ballon redescendre au milieu du cercle.',
  ],
  grandprix: [
    'Chaque mètre compte. Passe au secteur suivant avant la fin du chrono pour récupérer du temps.',
    'La voiture accélère toute seule. Freine juste avant la courbe, puis relâche pour ressortir vite.',
  ],
  peche: [
    'Tu as trois lancers. Les trois premières prises ordinaires de la même espèce à la suite valent 5, puis 15, puis 25 points.',
    'Le premier contact déclenche la remontée. Descends dans un passage libre juste à côté d’un groupe de comètes identiques.',
  ],
  moitie: [
    'Sur les 16 desserts, plus les deux parts sont proches de 50 %, plus tu marques. Les coupes précises en série paient davantage.',
    'Compare la surface des deux parts. Si le gâteau est plus large d’un côté, décale ta coupe vers ce côté.',
  ],
  foule: [
    'Trouve les bons Pépins à la suite et le plus vite possible. Une erreur te coûte 3 secondes.',
    'Ignore la couleur. Repère un détail rare sur l’affiche, puis vérifie les autres détails avant de taper.',
  ],
  fanfare: [
    'Tape pile sur le temps pour enchaîner les notes parfaites. Plus il y a de musiciens, plus tes notes rapportent.',
    'Regarde le tambour. Tape quand la note touche la peau et garde le doigt posé pour les roulements.',
  ],
  dalles: [
    'Refais le chemin dès la première démonstration pour marquer ×3. Après la deuxième, c’est ×2, puis ×1.',
    'Mémorise les virages par petits groupes, comme « deux à droite, un en haut ». Repère aussi les étoiles.',
  ],
  tourneboule: [
    'Enchaîne les passages vers de nouveaux anneaux pour augmenter tes gains. Sortir de la roue rapporte 50 points de plus.',
    'Amène la prochaine ouverture sous Pépin, puis ralentis la rotation pour le laisser tomber dedans.',
  ],
  evasion: [
    'La distance rapporte des points. Frôler des obstacles fait grimper le multiplicateur.',
    'Glisse vers le haut pour sauter et vers le bas pour rouler. Pour un passage serré, change de voie au dernier moment.',
  ],
  essaim: [
    'Chaque drone vaut 3 points en arrivant au rempart et 10 de plus s’il le traverse en vie. Évite les pertes pour enchaîner les bonus.',
    'Compare les portails avec ton effectif actuel. Avec 8 drones, +10 bat ×2. Avec 20, c’est l’inverse.',
  ],
  trounoir: [
    'Laisse moins de 1,1 seconde entre deux objets pour garder ta série. Tu passes à ×1,5 après 8 objets et à ×2 après 22.',
    'Garde quelques petits objets entre deux gros groupes pour prolonger la série. Une mine la remet à zéro.',
  ],
  goupilles: [
    'Plus tu recueilles de carburant, plus tu marques. Enchaîne les tableaux réussis pour multiplier les points.',
    'Pars de la navette et remonte le trajet du carburant. Dégage le passage avant d’ouvrir le réservoir.',
  ],
  rempart: [
    'Protège Pépin du premier coup avec le moins d’encre possible. Chaque nouvel essai réduit le gain.',
    'Ton trait devient solide et peut tomber. Pose ses extrémités sur deux appuis pour fabriquer un toit.',
  ],
  cascade: [
    'Les billes récupérées passent à l’étage suivant. Remplis chaque cuve à ras bord pour le bonus et franchis les paliers de la dernière.',
    'Repose le doigt pour fermer la trappe. Verse par petites doses le temps de voir où les billes rebondissent.',
  ],
  boule: [
    'Plus ta boule est grosse, plus les objets écrasés rapportent. À la fin, envoie Octave le plus loin possible.',
    'Roule dans la neige fraîche pour grossir. Aligne-toi sur Octave avant la fin pour le frapper en plein centre.',
  ],
  passerelle: [
    'Ton rang et ta vitesse comptent à l’arrivée. Chaque planche restante ajoute une marche et augmente ton multiplicateur.',
    'Coupe les grands virages, mais garde tes planches quand le détour est court. Elles serviront dans l’escalier final.',
  ],
  tour: [
    'Ta force finale rapporte des points à chaque tour. Dès la deuxième tour, le meilleur ordre des salles vaut ×3.',
    'Une potion double ta force. Si tu as 10 et qu’un coffre donne 5, ouvre-le avant de boire pour finir à 30 au lieu de 25.',
  ],
  lavage: [
    'Chaque tache nettoyée rapporte des points. Tu peux sonner dès 90 % une fois les limaces chassées, ou finir à 100 % pour le bonus.',
    'Contourne le chat avec le jet. Le garder au sec sur plusieurs livraisons de suite rapporte de plus en plus.',
  ],
  peinture: [
    'Couvre le sol en un minimum de glissades. Le bonus augmente quand tu enchaînes les tableaux parfaits.',
    'La boule roule jusqu’au mur. Pour atteindre une case isolée, cherche d’abord le mur qui te permettra de t’arrêter en face.',
  ],
  carrousel: [
    'Chaque quai prend les cubes de sa couleur. Enchaîne les livraisons pour multiplier leur valeur, jusqu’à ×6.',
    'Quand l’anneau se remplit, choisis la couleur du prochain quai pour libérer de la place avant l’explosion.',
  ],
  fioles: [
    'Réunis chaque couleur dans sa fiole. Moins tu verses et plus tu termines vite, plus le bonus est élevé.',
    'Garde si possible une fiole vide. Elle te permettra de déplacer la couleur du dessus pour atteindre celle du dessous.',
  ],
  bouchon: [
    'Enchaîne les départs pour augmenter le multiplicateur. Plus tu libères le VIP tôt, plus sa prime est grosse.',
    'Suis la flèche du VIP jusqu’au premier obstacle. Répète avec le vaisseau qui le bloque pour trouver lequel sortir en premier.',
  ],
  boulons: [
    'Remplis les boîtes et fais tomber plusieurs plaques à la suite. Plus tu utilises la réserve, plus le bonus final diminue.',
    'Repère les plaques qui ne tiennent plus que par un boulon. Si sa couleur est demandée, enlève-le pour découvrir la suite.',
  ],
  echeveau: [
    'Octave avale les câbles sans croisement. Un câble vaut 30 points, deux d’un coup 240 et trois d’un coup 810, hors bonus.',
    'Glisse un bout sur plusieurs prises libres sans lâcher. Compare les gains en haut à droite et choisis la meilleure prise.',
  ],
  soute: [
    'Plus la soute est remplie au décollage, plus tu marques. Enchaîne les chargements à 100 % pour augmenter ton bonus.',
    'Cale les gros bagages dans les coins et garde les petits pour les trous. Tape un bagage pour tester une autre orientation.',
  ],
  aiguillage: [
    'Les wagons de même couleur qui se suivent s’attellent. Livrer un long train à la bonne gare rapporte plus que des wagons séparés.',
    'Envoie le wagon qui gêne faire un tour de boucle. Règle les aiguillages avant le passage d’un long train.',
  ],
  triplette: [
    'Chaque jouet rapporte 10 points. Complète des trios à la suite pour gagner des bonus. Le plateau n’a que sept places.',
    'Repère le troisième exemplaire avant de prendre les deux premiers. S’il est caché, compte les jouets à dégager.',
  ],
  fusion: [
    'Deux planètes identiques fusionnent en une plus grosse. Plusieurs fusions déclenchées par le même tir multiplient les gains.',
    'Vise une paire près d’une planète de la taille suivante. La nouvelle planète pourra fusionner aussitôt avec sa voisine.',
  ],
  balance: [
    'Un mobile bien à plat vaut trois étoiles et augmente le multiplicateur du suivant. À trois étoiles, la vitesse rapporte aussi.',
    'Un poids deux fois plus lourd équilibre un poids léger si tu l’accroches deux fois plus près du pivot, de l’autre côté.',
  ],
};
