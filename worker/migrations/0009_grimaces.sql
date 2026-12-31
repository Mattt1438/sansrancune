-- La grimace choisie par chaque joueur. Le meneur du jour la montre à tous.
ALTER TABLE players ADD COLUMN grimace TEXT NOT NULL DEFAULT 'langue';
-- Une ligne par meneur détrôné. `seen` = 0 : elle l'attend à sa prochaine visite. On les garde toutes, pour les compter en fin de saison.
CREATE TABLE tartes (id INTEGER PRIMARY KEY, day INTEGER NOT NULL, victim TEXT NOT NULL, player TEXT NOT NULL, seen INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL DEFAULT (unixepoch()));
CREATE INDEX tartes_victim ON tartes (victim, day);
