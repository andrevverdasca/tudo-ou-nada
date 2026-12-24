// Carros. n nome, p preço, d descrição, v velocidade máxima (m/s), a arranque, t viragem, g aderência, L W H medidas, bw peso nos encontrões, som timbre do motor
export const CARROS = {
  chaco: { n: 'Chaço', p: 2500, d: 'Anda. Às vezes.', v: 11, a: 7, t: 2.3, g: 6, L: 2.35, W: 1.4, H: 1.25, m: 1, som: 0.7 },
  tricar: { n: 'Três Rodas', p: 3800, d: 'Uma roda a menos, mais um susto por curva', v: 12, a: 8, t: 3.0, g: 5, L: 2.2, W: 1.3, H: 1.3, m: 0.7, som: 1.5 },
  carrinha: { n: 'Carrinha das Farturas', p: 6000, d: 'Cheira a fritos até na segunda circular', v: 12.5, a: 7, t: 2.1, g: 7, L: 2.75, W: 1.55, H: 1.6, m: 1.6, som: 0.8 },
  jipe: { n: 'Jipe Cabra do Monte', p: 9500, d: 'Sobe tudo menos o saldo', v: 14, a: 10, t: 2.4, g: 9, L: 2.5, W: 1.55, H: 1.45, m: 1.5, som: 0.75 },
  pickup: { n: 'Mata-Buracos', p: 15000, d: 'Pneus maiores do que o juízo', v: 14.5, a: 11, t: 2.2, g: 8, L: 2.75, W: 1.7, H: 1.7, m: 2.2, som: 0.55 },
  classico: { n: 'Descapotável Riviera', p: 22000, d: 'Para passear devagar e ser visto depressa', v: 15.5, a: 10, t: 2.3, g: 8, L: 2.8, W: 1.5, H: 1.0, m: 1.2, som: 0.9 },
  musculo: { n: 'Bisonte V8', p: 32000, d: 'Curvas não são com ele', v: 18, a: 15, t: 2.0, g: 5.5, L: 2.8, W: 1.6, H: 1.05, m: 1.5, som: 0.5 },
  hotrod: { n: 'Fornalha', p: 45000, d: 'Deita lume pelos escapes. De propósito', v: 19, a: 18, t: 2.2, g: 5, L: 2.65, W: 1.5, H: 1.15, m: 1.1, som: 0.6 },
  desportivo: { n: 'Vespão GT', p: 65000, d: 'Pica quem fica atrás', v: 20.5, a: 17, t: 2.6, g: 10, L: 2.75, W: 1.6, H: 0.9, m: 1.1, som: 1.2 },
  formula: { n: 'Fúria 12', p: 90000, d: 'Sem buzina, sem espelhos, sem medo', v: 22, a: 21, t: 2.8, g: 12, L: 2.95, W: 1.6, H: 0.85, m: 0.8, som: 1.8 },
  hiper: { n: 'Relâmpago', p: 140000, d: 'Quando o ouves já passou', v: 24, a: 23, t: 2.7, g: 11, L: 2.8, W: 1.65, H: 0.85, m: 1.1, som: 1.5 },
  midas: { n: 'Rei Midas', p: 250000, d: 'Ouro maciço, bancos de veludo e zero vergonha', v: 21, a: 16, t: 2.3, g: 9, L: 2.95, W: 1.65, H: 1.15, m: 2.5, som: 0.45 },
};
for (const k in CARROS) CARROS[k].k = k;
Object.setPrototypeOf(CARROS, null);
