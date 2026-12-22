-- Records de tous les temps, tous joueurs confondus.
CREATE INDEX scores_game ON scores (game, player, best);
