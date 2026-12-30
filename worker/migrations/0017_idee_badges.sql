-- Les badges sont en ligne depuis la PR 20.
UPDATE ideas SET done = 1
WHERE id = 2 AND text LIKE '%badges (achievements)%'
  AND EXISTS (SELECT 1 FROM idees WHERE id = 2 AND statut = 'acceptee');
