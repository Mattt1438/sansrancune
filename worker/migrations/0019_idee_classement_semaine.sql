UPDATE ideas SET done = 1
WHERE id = 3 AND text = 'Rappeler le classement général de la semaine en cours'
  AND EXISTS (SELECT 1 FROM idees WHERE id = 3 AND statut = 'acceptee');
