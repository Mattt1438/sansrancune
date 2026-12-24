-- Boîte à idées : chacun propose, les autres votent pendant 3 jours, tout le monde commente.
-- `done` : passé à 1 à la main quand l'idée est en ligne. `votes.yes` : 1 pour, 0 contre.
CREATE TABLE ideas (
  id INTEGER PRIMARY KEY, player TEXT NOT NULL, text TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL DEFAULT (unixepoch()), ends INTEGER NOT NULL DEFAULT (unixepoch() + 259200)
);
CREATE TABLE votes (idea INTEGER NOT NULL, player TEXT NOT NULL, yes INTEGER NOT NULL, PRIMARY KEY (idea, player)) WITHOUT ROWID;
CREATE TABLE comments (id INTEGER PRIMARY KEY, idea INTEGER NOT NULL, player TEXT NOT NULL, text TEXT NOT NULL, created INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX comments_idea ON comments (idea);
-- La règle du vote est ici et nulle part ailleurs : acceptée si au moins 2 pour, et plus de pour que de contre. L'auteur ne compte pas.
CREATE VIEW idees AS SELECT *, CASE WHEN done THEN 'faite' WHEN ends > unixepoch() THEN 'vote' WHEN pour >= 2 AND pour > contre THEN 'acceptee' ELSE 'refusee' END AS statut
  FROM (SELECT i.id, coalesce(p.name, '') AS de, i.text AS texte,
    (SELECT count(*) FROM votes v WHERE v.idea = i.id AND v.yes = 1 AND v.player <> i.player) AS pour,
    (SELECT count(*) FROM votes v WHERE v.idea = i.id AND v.yes = 0 AND v.player <> i.player) AS contre,
    (SELECT group_concat(coalesce(q.name, '') || ' : ' || c.text, char(10)) FROM comments c LEFT JOIN players q ON q.id = c.player WHERE c.idea = i.id) AS commentaires,
    i.player, i.done, i.ends FROM ideas i LEFT JOIN players p ON p.id = i.player);
