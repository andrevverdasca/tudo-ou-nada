// provisório até chegarem os modelos
import { THREE as V, B, geo as g } from './gfx.js';
import { CARROS } from '../shared/carros.js';
export function makeCar(k) { const S = CARROS[k], b = new B(); b.add(g.rbox(S.W, S.H * 0.6, S.L, 0.1), 0xd9483b, 0, S.H * 0.45, 0, 0, 0, 0, 1, 1, 1, 'shiny'); const root = b.build(); return { root, rodas: [], banco: [0, S.H * 0.4, 0], escape: [[0, 0.3, -S.L / 2]], update() {} }; }
export const thumbCar = (k) => makeCar(k).root;
