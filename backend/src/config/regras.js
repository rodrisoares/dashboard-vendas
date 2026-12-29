// Regras/limites de negócio da venda, em um único lugar. Consumidas tanto
// pelo schema de validação de entrada (Zod) quanto pelo model (Mongoose),
// evitando duplicar os números em dois arquivos.

/**
 * Ano corrente e último ano aceito. São funções, e não constantes: o servidor
 * pode atravessar a virada do ano no ar, e um valor lido na subida recusaria os
 * lançamentos do ano novo até alguém reiniciá-lo.
 */
export const anoAtual = () => new Date().getFullYear();
export const anoMaximo = () => anoAtual() + 1;

export const LIMITES_VENDA = {
  mes: { min: 1, max: 12 },
  ano: { min: 2000 },
  // O teto mantém os centavos exatos nos números de ponto flutuante do JSON.
  valor: { min: 0, max: 999_999_999_999.99 },
};

export const MENSAGENS = {
  anoMin: `O ano deve ser maior ou igual a ${LIMITES_VENDA.ano.min}.`,
  anoMax: () => `O ano deve ser menor ou igual a ${anoMaximo()}.`,
  valorCasas: "Use no máximo duas casas decimais.",
  valorMax: "O valor máximo é 999.999.999.999,99.",
};
