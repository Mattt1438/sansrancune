// Les grimaces du meneur : identifiant, nom, emoji pour les notifications. Partagé avec le serveur : n'importe rien.
// Les dessins sont dans narguer.js, sous le même identifiant. Ne pas renommer un identifiant : il est enregistré en base.
export const GRIMACES = {
  langue: ['Langue sortie', '😜'], lunettes: ['Trop facile', '😎'], baille: ['Bâillement', '🥱'],
  boxeur: ['Viens te battre', '🥊'], reverence: ['Révérence', '🎩'], bisou: ['Gros bisou', '😘'],
};
// Ce qu'on lance au meneur qu'on détrône : identifiant, nom. Mêmes règles : enregistré en base, dessiné dans narguer.js. Le premier part si on ne choisit pas.
export const PROJECTILES = { tarte: 'Tarte', ballon: 'Ballon', octave: 'Octave', bouquet: 'Bouquet' };
