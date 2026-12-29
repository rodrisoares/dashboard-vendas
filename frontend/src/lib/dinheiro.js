// Contas em reais. A API devolve números, e somar ponto flutuante acumula erro
// (0,1 + 0,2 = 0,30000000000000004): as somas são feitas em centavos inteiros.

export const emCentavos = (reais) => Math.round(reais * 100);

export const somarReais = (valores) =>
  valores.reduce((soma, v) => soma + emCentavos(v), 0) / 100;
