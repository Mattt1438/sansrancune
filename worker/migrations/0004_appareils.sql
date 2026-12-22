-- Un joueur peut avoir plusieurs appareils. `id` : empreinte du jeton de l'appareil ; sans ligne ici, l'appareil est le joueur du même id.
CREATE TABLE devices (id TEXT PRIMARY KEY, player TEXT NOT NULL) WITHOUT ROWID;
