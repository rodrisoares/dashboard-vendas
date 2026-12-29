import mongoose from "mongoose";
import { ANO_PADRAO, LIMITES_VENDA } from "../config/regras.js";

const { mes, ano, valor } = LIMITES_VENDA;

const VendaMensalSchema = new mongoose.Schema(
  {
    mes: {
      type: Number,
      required: [true, "O mês é obrigatório."],
      min: [mes.min, "O mês deve ser entre 1 e 12."],
      max: [mes.max, "O mês deve ser entre 1 e 12."],
    },
    ano: {
      type: Number,
      required: [true, "O ano é obrigatório."],
      min: [ano.min, `O ano deve ser maior ou igual a ${ano.min}.`],
      max: [ano.max, `O ano deve ser menor ou igual a ${ano.max}.`],
      default: ANO_PADRAO,
    },
    valorVendido: {
      type: Number,
      required: [true, "O valor vendido é obrigatório."],
      min: [valor.min, "O valor vendido não pode ser negativo."],
    },
  },
  {
    timestamps: true,
    // Mantém o versionKey (__v) no banco para o controle de concorrência do
    // Mongoose, mas o omite das respostas JSON da API (é ruído para o cliente).
    toJSON: { versionKey: false },
  }
);

// Índice composto (não-único) para acelerar o padrão de acesso dominante:
// ordenação por ano/mês (GET /vendas) e o $match/$group das agregações
// (/resumo, /comparativo). NÃO é único de propósito: o domínio permite mais de
// uma venda no mesmo mês/ano — o /resumo soma os valores e conta `quantidade`.
VendaMensalSchema.index({ ano: 1, mes: 1 });

export default mongoose.model("VendaMensal", VendaMensalSchema);
