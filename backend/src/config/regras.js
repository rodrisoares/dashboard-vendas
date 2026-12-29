// Regras/limites de negócio da venda, em um único lugar. Consumidas tanto
// pelo schema de validação de entrada (Zod) quanto pelo model (Mongoose),
// evitando duplicar os números em dois arquivos.
const anoAtual = new Date().getFullYear();

export const ANO_PADRAO = anoAtual;

export const LIMITES_VENDA = {
  mes: { min: 1, max: 12 },
  ano: { min: 2000, max: anoAtual + 1 },
  valor: { min: 0 },
};
