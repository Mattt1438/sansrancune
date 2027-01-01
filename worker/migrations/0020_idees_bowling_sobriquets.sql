-- Le propriétaire a retenu le bowling. Clore le vote s'il est encore ouvert avec une majorité.
UPDATE ideas SET ends = unixepoch()
WHERE id = 5 AND text = 'Un mini jeu de Bowling?'
  AND EXISTS (SELECT 1 FROM idees WHERE id = 5 AND statut = 'vote' AND pour >= 2 AND pour > contre);

UPDATE ideas SET done = 1
WHERE ((id = 5 AND text = 'Un mini jeu de Bowling?')
    OR (id = 7 AND text LIKE 'Des sobriquets en fonction des achèvements.%'))
  AND EXISTS (SELECT 1 FROM idees WHERE idees.id = ideas.id AND statut = 'acceptee');
