/**
 * Valores em reais. No banco são Decimal128, que guarda 0,10 como 0,10; na API e
 * no código são números, e toda soma é feita em centavos inteiros (aqui) ou em
 * decimal (no MongoDB), para não acumular erro: em ponto flutuante,
 * 0,1 + 0,2 = 0,30000000000000004.
 */
import mongoose from "mongoose";
import { LIMITES_VENDA, MENSAGENS } from "./regras.js";

const { valor } = LIMITES_VENDA;

export const emCentavos = (reais) => Math.round(reais * 100);

export const somarReais = (valores) =>
  valores.reduce((soma, v) => soma + emCentavos(v), 0) / 100;

/** Média arredondada para o centavo; 0 sem itens. */
export const mediaReais = (total, quantidade) =>
  quantidade > 0 ? Math.round(emCentavos(total) / quantidade) / 100 : 0;

export const temAteDuasCasas = (numero) => Number(numero.toFixed(2)) === numero;

/** Decimal128 (ou número, em registros antigos) → número. */
export const paraNumero = (v) => (v == null ? v : Number(v.toString()));

/**
 * Campo de dinheiro do Mongoose. O getter faz documentos e respostas JSON
 * trazerem número, e não { $numberDecimal }, arredondado para o centavo (registros
 * antigos podem ter mais casas). O tipo não aceita min/max, então os
 * limites são validadores.
 */
export const campoDinheiro = ({ obrigatorio, negativo }) => ({
  type: mongoose.Schema.Types.Decimal128,
  required: [true, obrigatorio],
  get: (v) => (v == null ? v : emCentavos(paraNumero(v)) / 100),
  validate: [
    { validator: (v) => paraNumero(v) >= valor.min, message: negativo },
    { validator: (v) => paraNumero(v) <= valor.max, message: MENSAGENS.valorMax },
    { validator: (v) => temAteDuasCasas(paraNumero(v)), message: MENSAGENS.valorCasas },
  ],
});

/** toJSON dos models com dinheiro: aplica o getter, sem o virtual `id`. */
export const JSON_COM_DINHEIRO = { getters: true, virtuals: false, versionKey: false };

/**
 * Soma de um campo num $group. A conversão alcança os registros gravados como
 * Double antes da adoção do Decimal128, que assim também somam sem erro.
 */
export const somaNoBanco = (campo) => ({
  $sum: { $round: [{ $toDecimal: campo }, 2] },
});

/** Resultado de `somaNoBanco` como número, num $project. */
export const totalComoNumero = (campo) => ({ $toDouble: campo });

/**
 * Faixa de valores, com os limites inclusos. Compara com meio centavo de folga:
 * um Double antigo de 1500,10 vale 1500,0999… e ficaria de fora de "a partir de
 * 1500,10".
 */
export const faixaDeValor = (min, max) => {
  const decimal = (centavos) =>
    mongoose.Types.Decimal128.fromString((centavos / 100).toFixed(3));
  const faixa = {};
  if (min != null) faixa.$gte = decimal(emCentavos(min) - 0.5);
  if (max != null) faixa.$lt = decimal(emCentavos(max) + 0.5);
  return faixa;
};
