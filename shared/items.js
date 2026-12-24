import { CARROS } from './carros.js';
// Catálogo. id: [nome, preço]
export const SLOTS = { hat: 'Chapéu', face: 'Cara', hair: 'Cabelo', top: 'Roupa', shoes: 'Calçado', back: 'Costas', col: 'Cor', pat: 'Padrão', emote: 'Gestos', carro: 'Carro' };
const C = {
  hat: { boina: ['Boina do Avô', 90], palha: ['Chapéu de Palha', 110], cone: ['Cone de Trânsito', 130], gorro: ['Gorro com Pompom', 140], chef: ['Chapéu de Cozinheiro', 170], balde: ['Balde na Cabeça', 80], festa: ['Chapéu de Festa', 100], cartola: ['Cartola', 260], cowboy: ['Chapéu de Cowboy', 280], viking: ['Capacete Viking', 340], panela: ['Panela de Sopa', 150], frita: ['Ovo Estrelado', 190], helice: ['Boné com Hélice', 240], mago: ['Chapéu de Mago', 320], sardinha: ['Sardinha', 210], capacete: ['Capacete de Obra', 160], galo: ['Crista de Galo', 290], aureola: ['Auréola', 600], cornos: ['Corninhos', 450], bolo: ['Bolo de Anos', 380], roleta: ['Roleta Giratória', 1500], coroa: ['Coroa de Ouro', 2500] },
  face: { redondos: ['Óculos Redondos', 90], sol: ['Óculos de Sol', 150], tresd: ['Óculos 3D', 130], coracao: ['Óculos de Coração', 200], monoculo: ['Monóculo', 260], pala: ['Pala de Pirata', 140], mergulho: ['Máscara de Mergulho', 220], ladrao: ['Mascarilha', 170], palhaco: ['Nariz de Palhaço', 120], charuto: ['Palhinha na Boca', 110], pisca: ['Óculos de Festa', 480], laser: ['Visor Futurista', 900] },
  hair: { tigela: ['Corte à Tigela', 100], afro: ['Afro', 220], crista: ['Crista Punk', 240], rabo: ['Rabo de Cavalo', 160], caracois: ['Caracóis', 190], careca: ['Careca com Cabelos ao Lado', 130], bigode: ['Bigode Farfalhudo', 150], barba: ['Barba Comprida', 210], tranças: ['Tranças', 200], topete: ['Topete', 260], bigodefino: ['Bigode Fininho', 120], arcoiris: ['Afro Arco-Íris', 700] },
  top: { tshirt: ['T-shirt às Riscas', 120], colete: ['Colete Refletor', 140], fato: ['Fato e Gravata', 420], avental: ['Avental', 110], cachecol: ['Cachecol', 130], camisola: ['Camisola de Lã', 180], futebol: ['Equipamento de Futebol', 220], roupao: ['Roupão', 260], fraque: ['Fraque de Casino', 800], suspensorios: ['Suspensórios', 150], boia: ['Boia de Pato', 340], ouro: ['Fio de Ouro', 1200] },
  shoes: { tenis: ['Ténis', 100], galochas: ['Galochas', 120], pantufas: ['Pantufas', 140], socas: ['Socas', 90], barbatanas: ['Barbatanas', 180], botas: ['Botas de Cowboy', 240], patins: ['Patins', 300], meias: ['Meias Desencontradas', 60], dourados: ['Sapatos Dourados', 1100] },
  back: { capa: ['Capa de Herói', 260], mochila: ['Mochila', 120], asas: ['Asas de Anjo', 600], morcego: ['Asas de Morcego', 560], casca: ['Carapaça', 300], balao: ['Balão', 170], guitarra: ['Guitarra', 340], chave: ['Chave de Corda', 280], foguete: ['Foguetão', 720], saco: ['Saco de Dinheiro', 1800] },
  col: { amarelo: ['Amarelo', 0, 0xf2c230], azul: ['Azul', 0, 0x3d8ee8], verde: ['Verde', 0, 0x4fb84a], rosa: ['Rosa', 0, 0xf070b4], laranja: ['Laranja', 0, 0xf08a2c], roxo: ['Roxo', 60, 0x8f5be0], vermelho: ['Vermelho', 60, 0xdf4238], menta: ['Menta', 80, 0x7ce0bd], ciano: ['Ciano', 80, 0x35c6d6], castanho: ['Castanho', 60, 0x94623c], branco: ['Branco', 120, 0xf1ece0], preto: ['Preto', 160, 0x34323a], lima: ['Lima', 80, 0xb5dc3a], bordo: ['Bordô', 90, 0x8c2743], salmao: ['Salmão', 80, 0xf59a82], ouro: ['Dourado', 1400, 0xd9a520] },
  pat: { liso: ['Liso', 0], riscas: ['Riscas', 150], bolas: ['Bolinhas', 170], xadrez: ['Xadrez', 220], vaca: ['Vaca', 260], zebra: ['Zebra', 280], coracoes: ['Corações', 300], estrelas: ['Estrelas', 340], arlequim: ['Arlequim', 420], notas: ['Notas de Banco', 900] },
  emote: { acenar: ['Acenar', 0], rir: ['Rir', 0], danca1: ['Bate Palmas', 0], chorar: ['Fazer Birra', 120], danca2: ['Danço do Robô', 200], danca3: ['Pés de Chumbo', 240], roda: ['Rodopio', 180], vira: ['Vira', 320], flexoes: ['Flexões', 260], minhoca: ['Minhoca', 500] },
};
C.emote.danca2[0] = 'Dança do Robô';
C.hair.trancas = C.hair['tranças']; delete C.hair['tranças'];
export const ITEMS = Object.create(null);
for (const slot in C) for (const k in C[slot]) { const [n, p, c] = C[slot][k]; ITEMS[slot + ':' + k] = { id: slot + ':' + k, slot, k, n, p, c }; }
for (const k in CARROS) ITEMS['carro:' + k] = { id: 'carro:' + k, slot: 'carro', k, n: CARROS[k].n, p: CARROS[k].p };
export const bySlot = (s) => Object.values(ITEMS).filter((i) => i.slot === s);
export const FREE = Object.values(ITEMS).filter((i) => i.p === 0).map((i) => i.id);
export const resale = (id) => Math.max(5, Math.round((ITEMS[id].p * 0.5) / 5) * 5);
export const START_MONEY = 300;
export const colorOf = (eq) => ITEMS['col:' + (eq?.col || 'amarelo')]?.c ?? 0xf2c230;
