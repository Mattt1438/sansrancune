// As : lit la roue pendant la chute, enchaîne les anneaux et prend les étoiles qui valent le détour.
const { joue } = await import(typeof document === 'undefined' ? './tourneboule.mjs' : '/test/bots/tourneboule.mjs');
export default joue({ vite: 5, pense: 0.1, vise: 0.03, erreur: 0.01, etoile: 1.1, frein: 8 });
