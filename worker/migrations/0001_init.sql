-- `id` est l'empreinte SHA-256 du jeton gardé sur le téléphone : la base ne contient aucun secret ni courriel.
CREATE TABLE players (id TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL DEFAULT (unixepoch())) WITHOUT ROWID;
CREATE TABLE crews (code TEXT PRIMARY KEY, name TEXT NOT NULL, created INTEGER NOT NULL DEFAULT (unixepoch())) WITHOUT ROWID;
CREATE TABLE members (crew TEXT NOT NULL, player TEXT NOT NULL, PRIMARY KEY (crew, player)) WITHOUT ROWID;
CREATE TABLE scores (
  day INTEGER NOT NULL, player TEXT NOT NULL, game TEXT NOT NULL,
  first INTEGER NOT NULL, best INTEGER NOT NULL, tries INTEGER NOT NULL, time INTEGER NOT NULL,
  PRIMARY KEY (day, player)
) WITHOUT ROWID;
