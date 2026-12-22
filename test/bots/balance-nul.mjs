// Débutant : ne calcule pas, pose du côté qui remonte, puis échange deux objets. Après son premier verdict, il se méfie si ça penche fort.
import { joue } from './balance.mjs';
export default joue({ mode: 'pente', think: 1.8, per: 0.5, pace: 1, port: 0.7 });
