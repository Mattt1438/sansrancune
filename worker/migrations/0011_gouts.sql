-- « Ce jeu te plaît ? » : un seul avis par joueur et par jeu, qu'il peut changer. up : 1 oui, 0 non. Sert à choisir les jeux des saisons suivantes.
CREATE TABLE gouts (player TEXT NOT NULL, game TEXT NOT NULL, up INTEGER NOT NULL, created INTEGER NOT NULL DEFAULT (unixepoch()), PRIMARY KEY (player, game)) WITHOUT ROWID;
CREATE VIEW jeux_aimes AS SELECT game, sum(up) AS pour, sum(1 - up) AS contre FROM gouts GROUP BY game ORDER BY pour * 1.0 / count(*) DESC, pour DESC, game;
-- Les notes déjà données comptent : « J'adore » pour, « Bof » contre. La plus récente l'emporte.
INSERT OR REPLACE INTO gouts (player, game, up, created) SELECT player, game, rating = 3, created FROM feedback WHERE kind = 'jeu' AND game IS NOT NULL AND rating IN (1, 3) ORDER BY id;
