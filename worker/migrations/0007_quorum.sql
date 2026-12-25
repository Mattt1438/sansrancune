-- Une idée n'est plus refusée par silence : le vote dure 3 jours, et reste ouvert tant qu'il n'y a pas 2 votes. Mêmes colonnes qu'avant.
DROP VIEW idees;
CREATE VIEW idees AS SELECT *, CASE WHEN done THEN 'faite' WHEN ends > unixepoch() OR pour + contre < 2 THEN 'vote' WHEN pour >= 2 AND pour > contre THEN 'acceptee' ELSE 'refusee' END AS statut
  FROM (SELECT i.id, coalesce(p.name, '') AS de, i.text AS texte,
    (SELECT count(*) FROM votes v WHERE v.idea = i.id AND v.yes = 1 AND v.player <> i.player) AS pour,
    (SELECT count(*) FROM votes v WHERE v.idea = i.id AND v.yes = 0 AND v.player <> i.player) AS contre,
    (SELECT group_concat(coalesce(q.name, '') || ' : ' || c.text, char(10)) FROM comments c LEFT JOIN players q ON q.id = c.player WHERE c.idea = i.id) AS commentaires,
    i.player, i.done, i.ends FROM ideas i LEFT JOIN players p ON p.id = i.player);
