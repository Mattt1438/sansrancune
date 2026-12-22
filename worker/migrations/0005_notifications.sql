-- Un navigateur qui accepte les notifications. `endpoint` : adresse donnée par Apple, Google, Mozilla ou Microsoft. `reminded` : dernier jour rappelé.
CREATE TABLE subs (endpoint TEXT PRIMARY KEY, player TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, tz TEXT NOT NULL, reminded INTEGER NOT NULL DEFAULT 0) WITHOUT ROWID;
CREATE INDEX subs_player ON subs (player);
