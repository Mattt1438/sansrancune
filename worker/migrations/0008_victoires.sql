-- Le gagnant de chaque journée jouée à deux ou plus : gagner seul ne compte pas. Même ordre que le classement du jour.
-- La journée en cours y est aussi : à la requête de l'écarter avec `day <`.
CREATE VIEW victoires AS SELECT day, player FROM (SELECT day, player, count(*) OVER (PARTITION BY day) AS n,
  row_number() OVER (PARTITION BY day ORDER BY best DESC, first DESC, tries, time, player) AS rang FROM scores) WHERE rang = 1 AND n > 1;
