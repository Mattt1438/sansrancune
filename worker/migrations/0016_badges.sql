-- Premier résultat positif après un départ à zéro et défi propre au jeu.
ALTER TABLE scores ADD COLUMN positive INTEGER NOT NULL DEFAULT 0;
ALTER TABLE scores ADD COLUMN feat INTEGER NOT NULL DEFAULT 0;
