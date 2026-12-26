-- Le rang de chacun, journée par journée, et le nombre de joueurs ce jour-là. Même ordre que `victoires` et que le classement du jour.
-- Les points de la saison s'en déduisent : le barème est dans public/points.js.
CREATE VIEW rangs AS SELECT day, player, game, count(*) OVER (PARTITION BY day) AS n,
  row_number() OVER (PARTITION BY day ORDER BY best DESC, first DESC, tries, time, player) AS rang FROM scores;
