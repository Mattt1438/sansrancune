# Contrat d'un mini-jeu Sans rancune

Un jeu par jour, le même pour tous, rejouable à volonté. On compare : 1er score, meilleur score, essais, temps de jeu.
Références d'esprit : les jeux Flash à un geste, les jeux des pubs mobiles (mais honnêtes) et les casse-têtes de tri.
On reprend des **genres**, jamais un jeu existant : pas de nom, de personnage, de niveau, d'image ni de musique empruntés.

## Ajouter un jeu, du début à la fin

1. **Le jeu** : `public/games/<id>.js`, selon le contrat plus bas. `<id>` en minuscules sans accent, définitif : les records y sont liés.
2. **Le catalogue** : une entrée dans `GAMES` (`public/games/index.js`), avec nom, consigne, geste, palette et `load`. Dans `public/aide.js`, ajouter une explication du score et une astuce sous le même identifiant. Ne pas toucher à `SEASONS` (`public/saisons.js`) pour l'instant.
3. **Le cache** : ajouter `<id>` à la liste de `public/sw.js`, sinon le jeu ne marche pas hors ligne. Un test le vérifie.
4. **Les robots** : `test/bots/<id>.mjs` (bon), `-moyen`, `-nul`, `-as`, et `<id>-robots.mjs` qui mesure les scores sans navigateur. Régler jusqu'à respecter la barre de qualité.
5. **Les captures** : `node test/voir.mjs <id> --at 0,3,10,25,60`, en 390x844 puis en 360x640, avec le bon robot et le débutant. Les regarder vraiment.
6. **La version** : même numéro dans `VERSION` de `public/app.js` et de `public/sw.js`, plus une ligne en tête de `NEWS`. Puis `node --test test/base.test.mjs`.
7. **Où le jeu se joue** :
   - **À l'entraînement seulement** : l'étape normale pour un jeu neuf. Il n'y a rien de plus à faire. Absent de `SEASONS`, il apparaît en tête de « S'entraîner » avec l'étiquette « À l'essai », hors classement. Les règles peuvent encore changer, et les avis des joueurs disent s'il est prêt. Il peut y rester aussi longtemps qu'il le faut.
   - **Dans une saison** : quand le propriétaire le décide. L'ajouter à une liste de `SEASONS` qui n'a pas commencé, ou en créer une (`semaine: true`, 18 jeux au moins, à partir d'un lundi), publiée au moins deux jours avant son début. Jamais dans une liste entamée. Changer une liste rebat tout son ordre : revérifier l'écart entre deux passages d'un même jeu. Ensuite, plus de changement de règles le jour où il est joué.

## Barre de qualité

1. **Compris en 2 secondes.** Un seul geste. La première action réussit presque toujours.
2. **« Encore une. »** Une partie dure de 20 à 75 s. On perd par sa faute, et on voit tout de suite quoi faire mieux.
3. **Un score qui départage.** Plus haut = mieux. Il est assez fin pour que deux bons joueurs ne finissent pas à égalité, et il reste de la marge après 20 essais. Un débutant ne fait pas 0. Un bon joueur fait au moins 3 fois mieux qu'un débutant.
4. **Chaque action se sent.** Son, mouvement (anticipation, écrasement, rebond), particules, secousse dosée. Les enchaînements montent en hauteur (`snd.note`, `snd.pop`).
5. **Lisible.** Le joueur, le danger et le but se distinguent par la forme et pas seulement par la couleur (daltonisme). Rien d'important sous le HUD (y < 90) ni sous le pouce.
6. **Une surprise.** Au moins un moment drôle ou spectaculaire qu'on veut raconter.
7. **La difficulté monte** au fil de la partie, avec un élément neuf toutes les 10 à 15 s.

### Leçons des jeux pilotes

- **Durée** : la mesurer avec trois robots (débutant, bon, as). Même l'as reste sous 90 s.
- **Tolérance** : tout geste de précision pardonne 80 à 100 ms de retard. Tester un robot qui tape 80 ms trop tard.
- **Un geste n'empire jamais la situation par surprise.**
- **Nouveautés** : la première arrive avant le moment où un débutant perd. Un contenu que le bon robot n'atteint jamais est à avancer ou à retirer.
- **Alarme** (rouge, sirène, personnage furieux) : réservée au danger réel. Mesurer la part du temps où elle s'affiche.
- **Une seule annonce à la fois**, accrochée à l'écran, jamais sur une information à lire.
- **Pas de secousse continue** pendant une lecture ou un choix.
- **La défaite dit ce qui a manqué** en cinq mots. Une bonne partie finit sur un son de réussite.
- **Un choix dont la couleur donne la réponse n'est pas un choix.**
- **HUD lisible** sur le décor le plus chargé du jeu, vérifié en 360x640.
- **Consigne** : une phrase, 8 mots au plus. Le reste s'apprend en jouant.
- **Écriture** : le multiplicateur est « × », les nombres passent par `nf`.
- **Générosité égale d'un jour à l'autre** : le record absolu compare des jours différents.

### Leçons de la première vague

- **Le choix doit compter.** Trois robots de même vitesse (coup valide au hasard, meilleur coup, pire coup) : à moins de 10 % d'écart, c'est un jeu de vitesse déguisé. Un robot qui bâcle par le plus court chemin reste sous 60 % du bon joueur.
- **Aucun geste décoratif.** Bloquer chaque geste (toujours à fond, toujours la même direction, jamais relâché) : le score doit perdre au moins un tiers. Pareil pour le coup spectaculaire : le chercher doit rapporter plus que l'éviter.
- **Un obstacle change un geste.** Un robot qui l'ignore ne le touche ni 0 % ni 100 % du temps.
- **Casse-tête à solution** : `perTry`, sinon il meurt au deuxième essai. Un robot qui rejoue la même journée en retenant ses ratés doit encore progresser après le 3e essai.
- **Pas de rente.** Un robot « navette » répète l'action la mieux payée jusqu'au bout : il ne doit pas battre le bon robot. Une prime qui grimpe est liée à du terrain ou à un objet neuf.
- **Fin garantie.** Un robot « pressé » agit à la première image permise, un autre ne fait rien, un autre martèle : fin avant 90 s dans tous les cas. Dès `env.end`, le score est figé.
- **Le hasard pur** reste nettement sous le débutant.
- **Le retour mesure ce qui rapporte.** Une zone dessinée « parfaite » donne au moins 90 % du maximum partout. Ignorer la mécanique principale fait chuter les notes autant que le score. Ne rien faire n'est jamais fêté.
- **Le conseil affiché était jouable** au moment où il aurait fallu le suivre. Une manche perdue s'annonce tout de suite et montre la faute.
- **`direct`** : le premier toucher, sans aucun `update` avant lui, change bien l'état.
- **Répartition** : compter les échecs par dixième de partie (une durée médiane correcte peut cacher un mur) et le taux de ramassage de chaque bonus.
- **Écart entre jours** : au moins 12 jours et 16 parties par jour.
- **Manette flottante** : après une chute, ne jamais recaler le cap sous le pouce.
- **Le meilleur du jeu arrive tôt** : un débutant voit au moins un moment drôle.

## Direction artistique : « jouets dans l'espace »

- Volumes pleins et ronds : une face claire, une tranche foncée, une ombre courte. Lumière en haut à gauche.
- Couleurs franches en aplats, fond coloré selon `pal.bg`. Les ombres tirent vers l'encre (`dark()`), jamais vers le gris.
- Pas de halo, de flou, de dégradé néon, de contour noir partout, ni d'émoji. `ctx.filter` et `shadowBlur` sont interdits (lents sur mobile).
- Le fond couvre tout l'écran : dessiner de `view.x0,y0` à `view.x1,y1`, pas seulement 400×720.
- Le décor a de la profondeur et de la vie (au moins 2 plans), sans nuire à la lisibilité.
- Texte dans le jeu : `label()` seulement, très peu de mots, français, tutoiement bref. Pas de tiret cadratin.

## Le module `public/games/<id>.js`

```js
import { W, H, clamp, ... } from '../core.js';
export function create(env) {
  return { update(dt) {}, draw(ctx, t) {}, down(x, y) {}, move(x, y) {}, up(x, y) {} };
}
```

- Terrain virtuel 400×720 (portrait), centré dans l'écran. `update` est appelé à pas fixe (`STEP`, 120 Hz), `draw` une fois par image. `t` = secondes d'horloge, pour les animations de décor. Avant le premier toucher, seul `draw` tourne : l'image de départ doit déjà donner envie.
- `env.rng` : hasard **seedé** (`rng()`, `.range`, `.int`, `.pick`, `.shuffle`) pour tout ce qui touche au jeu. `Math.random` seulement pour le décoratif. Tirer le niveau dans `create`, pas pendant `update`, pour que tous aient la même partie quoi qu'ils fassent.
- `env.score(n)` : score courant affiché. `env.side(texte, urgent)` : pastille à droite (chrono, niveau, vies). `env.end(delai)` : fin de partie ; `update` et `draw` continuent pendant `delai` secondes pour l'animation finale (0,9 à 1,6 s).
- `env.fx` : `burst`, `ring`, `text`, `shake`, `freeze` (arrêt sur image, 0,04 à 0,1 s). `env.snd` : `note`, `pop`, `tap`, `thud`, `good`, `bad`, `win`, `tone`, `noise`. `env.vib(ms)`. `env.fx.shift(dx, dy)` décale les effets quand la caméra bouge.
- `env.n` : numéro de l'essai du jour (0 au premier). `env.base` : graine du jour, la même à tous les essais. Avec `perTry`, `env.rng` change à chaque essai ; `env.base` et `env.n` permettent de passer en revue tous les gabarits avant d'en répéter un.
- `env.pal`, `env.view`. Personnages : `perso.js` (`pepin`, `octave`), à utiliser quand ils ajoutent du charme.
- `down/move/up` : dans un jeu de tape, `up` arrive quand le dernier doigt se lève ; Espace maintenu vaut un doigt au centre. Facultatif : `cancel()`, appelé à la place de `up` quand le téléphone reprend le geste ou à la pause (à fournir pour tout jeu où lâcher joue un coup).
- Jeux de tape à deux pouces, facultatif : `lift(x, y)`, quand un doigt se lève et qu'un autre reste posé ; `keyUp(k)`, quand une touche est relâchée.
- L'objet retourné expose aussi `g`, l'état lisible par les robots de test.
- Facultatif sur l'objet retourné : `hint: [x, y]`, l'endroit où la main de départ montre le geste (elle ne doit rien cacher), et `key(k)`, qui joue une touche du clavier (`'1'`, `'ArrowLeft'`…) et renvoie `true` si elle sert. Les jeux `glisse` reçoivent les flèches comme un doigt virtuel. `keyboardStart: [x, y]` permet de choisir son point de départ. Espace tape au centre.
- L'écran de jeu n'est jamais plus large que 3:4. La consigne n'apparaît qu'au premier essai ; ensuite un jeu de tape démarre tout de suite, sans attendre un toucher.
- `direct: true` dans le catalogue : le premier toucher joue déjà le coup.
- `create` et `update` ne touchent jamais au DOM : ils tournent aussi dans Node. Créer les `sprite()` à la première image.
- Performance : 60 i/s sur un téléphone moyen. Sprites pour ce qui se répète plus de 30 fois, aucune allocation massive par image.
- Pas de dépendance, pas de fichier image ou son. Un seul fichier par jeu, 250 à 500 lignes.
- Les lancers et la physique bougent à l'échelle du pas fixe : aucun `Date.now`, aucun `setTimeout`.

## Leçons des vagues 2 et 3

Les robots mentent quand ils sont trop bons ou trop réguliers. En plus du débutant, du moyen et du bon, essayer :
- **La main vraie.** Doigt décalé de 40 puis 80 px, trait lent, trait commencé trop tôt, double tape, relais entre deux pouces : le bon robot doit garder l'essentiel de son score.
- **La recette.** Le meilleur geste fixe, joué sans regarder ou en miroir, et la règle enseignée appliquée seule : moins de 80 % du bon.
- **Celui qui lit l'écran** sans connaître la solution : c'est lui qui dit si un casse-tête enlise, pas le robot qui la calcule.
- **Le hasard rapide** (un geste toutes les 0,2 à 0,5 s) et le métronome : nettement sous le débutant.
- **La suppression.** Enlever chaque obstacle, jauge ou nouveauté un par un : moins de 5 à 10 % d'écart, c'est du décor.
- **Le temps.** Points par tranche de 10 s : la fin doit être la plus riche.

Et pour le joueur : le premier geste montré par la main doit réussir ; une faute a un seul prix, celui qui est affiché ; ne jamais punir ce qu'il ne pouvait pas voir ; le message d'un raté s'affiche avec les conditions de ce raté.

### Leçons du chamboule-tout et du slalom

- **Mesurer « ne rien faire » dès le premier réglage.** Au slalom, descendre tout droit battait le bon joueur : tourner coûtait plus de vitesse que rater une porte. Comparer aussi le martèlement et un rythme fixe.
- **La faute se paie dans la monnaie du jeu.** Au slalom, tout est vitesse : frôler en donne, rater en enlève, et l'avalanche tranche. Pas besoin de chrono ni de vies.
- **Pardonner au bord, récompenser au centre.** Un piquet couché laisse passer sans élan. La faute franche reste rare, et viser juste rapporte quand même plus.
- **Une menace se montre dès la première image.** L'avalanche est visible au départ, donc la pastille « 22 m » se comprend sans texte.
- **Physique : tester le repos d'abord.** Chaque pile du chamboule-tout doit rester immobile 3 s (moins de 0,5 px) avant tout réglage des chocs.
- **La force du choc règle la difficulté.** Trop fort, tout tombe où qu'on vise et le choix ne compte plus. Mesurer l'écart entre une cible au hasard et la meilleure.
- **Payer l'enchaînement plus que le nombre.** La n-ième boîte du même lancer vaut plus que la précédente : réfléchir bat mitrailler.
- **Un obstacle se mesure là où il est.** Sur la partie entière, le volet semblait inutile. Sur ses seules piles, l'ignorer coûte 25 %.
- **Vingt parties avant de conclure.** Avec six, un coup de chance sur la dernière pile doublait le score du débutant.
- **Taille des cibles** : au moins 40 px de large sur le terrain virtuel. La simulation peut garder son échelle et le dessin l'agrandir.

### Leçons du bowling

- **Une force sans excès possible est un geste décoratif.** Lancer à fond était toujours le meilleur choix. Une zone idéale, visible sur la jauge, rend le dosage utile : à fond, on perd plus d'un tiers.
- **Un obstacle au rythme fixe se contourne en comptant.** Mesurer des robots qui attendent un délai fixe sans regarder. Tirer le rythme d'avance, avec la graine du jour.
- **Un signal « libre ou bloqué » joue à la place du joueur.** La croix disait quand lancer, donc le jeu restait trop facile. Montrer l'intention de l'adversaire (sa prochaine étape au sol) et laisser juger.
- **Un seul geste peut porter deux choix.** La boule suit le tracé du doigt, et un obstacle posé sur la ligne droite rend la courbe utile : ne jamais courber coûte la moitié du score.
- **Regarder la silhouette, pas l'intention.** Un bras rose qui s'allonge depuis le bord se lit autrement qu'un bras. Montrer chaque animation à quelqu'un qui ne connaît pas l'idée.
- **Un pointillé qui va jusqu'à la cible joue à la place du joueur.** Complet à la première manche, plus court ensuite.

## Tester

```bash
node test/voir.mjs <id> --at 0,3,10,25,60 --out <dossier>
```

Si Chrome n'est pas trouvé, donner son chemin dans la variable `CHROME`. Un robot qui importe le jeu doit le faire comme `chamboule.mjs`, pour marcher dans Node et dans Chrome.

Écrit des captures (à regarder vraiment) et affiche score, durée et erreurs. Le robot est `test/bots/<id>.mjs` :
`export default (game, t, act, mem) => { ... }`, appelé 20 fois par seconde, avec `act.down/move/up(x, y)`.
Prévoir un robot moyen (`<id>.mjs`) et un robot débutant ou au hasard (`<id>-nul.mjs`, lancé avec `--bot`), pour vérifier l'écart de score.
