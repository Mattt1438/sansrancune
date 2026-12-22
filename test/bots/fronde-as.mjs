// As : aucun raté, geste très précis, décide tout de suite.
import { joue } from './fronde.mjs';
export const as = { sig: 0.012, rate: 0, hesite: 0.1, voit: 1 };
export default joue(as);
