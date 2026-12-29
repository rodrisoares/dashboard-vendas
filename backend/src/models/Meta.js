import mongoose from "mongoose";
import { ANO_PADRAO, LIMITES_VENDA } from "../config/regras.js";

// A meta compartilha os limites de ano/mês/valor da venda (mesma fonte).
const { mes, ano, valor } = LIMITES_VENDA;

/**
 * Meta de vendas de um período. `mes` é opcional: quando ausente (null), a
 * meta é ANUAL; quando presente, é MENSAL. Há no máximo uma meta por período
 * (índice único { ano, mes }), então a mesma célula não recebe duas metas.
 */
const MetaSchema = new mongoose.Schema(
  {
    ano: {
      type: Number,
      required: [true, "O ano é obrigatório."],
      min: [ano.min, `O ano deve ser maior ou igual a ${ano.min}.`],
      max: [ano.max, `O ano deve ser menor ou igual a ${ano.max}.`],
      default: ANO_PADRAO,
    },
    // null = meta anual; 1..12 = meta daquele mês.
    mes: {
      type: Number,
      default: null,
      min: [mes.min, "O mês deve ser entre 1 e 12."],
      max: [mes.max, "O mês deve ser entre 1 e 12."],
    },
    valor: {
      type: Number,
      required: [true, "O valor da meta é obrigatório."],
      min: [valor.min, "O valor da meta não pode ser negativo."],
    },
  },
  {
    timestamps: true,
    toJSON: { versionKey: false },
  }
);

// Uma meta por período (anual quando mes = null, mensal caso contrário).
MetaSchema.index({ ano: 1, mes: 1 }, { unique: true });

export default mongoose.model("Meta", MetaSchema);
