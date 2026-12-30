-- Dès Boule de neige, le 29 décembre 2026, deux premiers laissent la troisième place au suivant.
-- Conserver le départage initial pour les journées précédentes.
DROP VIEW victoires;
DROP VIEW rangs;
CREATE VIEW rangs AS
  SELECT day, player, game, count(*) OVER (PARTITION BY day) AS n,
    CASE WHEN day < 20261229
      THEN row_number() OVER (PARTITION BY day ORDER BY best DESC, first DESC, tries, time, player)
      ELSE rank() OVER (PARTITION BY day ORDER BY best DESC)
    END AS rang
  FROM scores;

CREATE VIEW victoires AS
  SELECT day, player FROM rangs WHERE rang = 1 AND n > 1;
