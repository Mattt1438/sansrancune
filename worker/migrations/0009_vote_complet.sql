-- Avancer l'échéance une fois pour toutes, même si un joueur arrive demain.
-- La vue idees conserve le quorum et le calcul du verdict.
CREATE VIEW votes_complets AS
SELECT i.id FROM idees i
WHERE i.statut = 'vote' AND i.ends > unixepoch() AND i.pour + i.contre >= 2
  AND NOT EXISTS (
    SELECT 1 FROM players p WHERE p.id <> i.player
      AND NOT EXISTS (SELECT 1 FROM votes v WHERE v.idea = i.id AND v.player = p.id)
  );

UPDATE ideas SET ends = unixepoch() WHERE id IN (SELECT id FROM votes_complets);

CREATE TRIGGER dernier_vote AFTER INSERT ON votes BEGIN
  UPDATE ideas SET ends = unixepoch() WHERE id = NEW.idea AND id IN (SELECT id FROM votes_complets WHERE id = NEW.idea);
END;

-- Après la fusion de deux joueurs, il peut ne plus manquer personne.
CREATE TRIGGER apres_fusion AFTER DELETE ON players BEGIN
  UPDATE ideas SET ends = unixepoch() WHERE id IN (SELECT id FROM votes_complets);
END;
