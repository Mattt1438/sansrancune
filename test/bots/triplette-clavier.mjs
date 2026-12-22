// Clavier seul : flèches pour choisir, Entrée pour prendre. Il ne vérifie que l'accès, pas la qualité du jeu.
export default (game, t, act, mem) => { mem.n = (mem.n ?? 0) + 1; game.key(mem.n % 12 === 0 ? 'Enter' : mem.n % 12 === 4 ? ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'][mem.n / 12 % 4 | 0] : 'x'); };
