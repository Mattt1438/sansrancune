-- Un avis traité reste consultable dans l’historique.
ALTER TABLE feedback ADD COLUMN done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1));

DROP VIEW avis;
CREATE VIEW avis AS
  SELECT datetime(f.created, 'unixepoch') AS quand, f.kind AS type, f.game AS jeu,
         f.rating AS note, f.text AS texte, coalesce(p.name, '') AS de, f.context AS contexte,
         f.id, f.done
  FROM feedback f LEFT JOIN players p ON p.id = f.player ORDER BY f.created DESC;

-- Les dates évitent de cocher des lignes portant les mêmes numéros dans une autre base.
-- Badaboum (v24)
UPDATE ideas SET done = 1 WHERE id = 1 AND created = 1798081526;
-- Aide au calcul du score dans Écheveau (v25)
UPDATE feedback SET done = 1
  WHERE id = 4 AND created = 1798467595 AND kind = 'jeu' AND game = 'echeveau';
