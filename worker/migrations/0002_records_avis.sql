CREATE INDEX scores_player_game ON scores (player, game, best);
-- kind : jeu | idee | bug. rating : 1 à 3, seulement pour kind = jeu. context : version et appareil, seulement pour kind = bug.
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY, player TEXT NOT NULL, kind TEXT NOT NULL, game TEXT, rating INTEGER, text TEXT NOT NULL, context TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX feedback_player ON feedback (player, created);
CREATE VIEW avis AS SELECT datetime(f.created, 'unixepoch') AS quand, f.kind AS type, f.game AS jeu, f.rating AS note, f.text AS texte, coalesce(p.name, '') AS de, f.context AS contexte
  FROM feedback f LEFT JOIN players p ON p.id = f.player ORDER BY f.created DESC;
