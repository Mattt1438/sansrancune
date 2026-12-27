-- Ce que le nouveau meneur a lancé : tarte, ballon, octave ou bouquet (PROJECTILES dans public/grimaces.js). Sans choix, c'est la tarte.
ALTER TABLE tartes ADD COLUMN quoi TEXT NOT NULL DEFAULT 'tarte';
