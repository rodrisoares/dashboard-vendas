import Meta from "../models/Meta.js";
import { NotFoundError } from "../errors/AppError.js";

/**
 * Camada de acesso a dados das metas. Segue o mesmo desenho do vendaService:
 * os controllers não conhecem o Mongoose, só chamam estas funções. A violação
 * de meta duplicada (índice único { ano, mes }) sobe como erro de chave
 * duplicada (code 11000) e o error handler central a traduz para 409.
 */

// Lista metas, opcionalmente filtrando por ano; ordena por ano e mês
// (metas anuais — mes null — primeiro dentro de cada ano).
export const listar = ({ ano } = {}) => {
  const filtro = {};
  if (ano) filtro.ano = Number(ano);
  return Meta.find(filtro).sort({ ano: 1, mes: 1 });
};

export const buscarPorId = async (id) => {
  const meta = await Meta.findById(id);
  if (!meta) throw new NotFoundError("Meta não encontrada.");
  return meta;
};

export const criar = (dados) => Meta.create(dados);

/**
 * Aplica um lote de metas mensais de um ano numa única ida ao banco
 * (bulkWrite): valores positivos viram upsert (cria ou atualiza), valores
 * nulos ou zero removem a meta daquele mês.
 *
 * O editor de metas mensais antes fazia uma requisição por mês — 12 escritas
 * sequenciais que, com o limitador de escrita, bloqueavam o usuário depois de
 * dois salvamentos. Aqui é uma requisição e uma operação atômica por mês.
 */
export const salvarLote = async ({ ano, metas }) => {
  const operacoes = metas.map(({ mes, valor }) =>
    valor == null || valor <= 0
      ? { deleteOne: { filter: { ano, mes } } }
      : {
          updateOne: {
            filter: { ano, mes },
            update: { $set: { valor } },
            upsert: true,
          },
        }
  );

  // `ordered: false` deixa o Mongo aplicar as 12 operações sem parar na
  // primeira que não casar — elas são independentes entre si (um mês cada).
  const resultado = await Meta.bulkWrite(operacoes, { ordered: false });

  return {
    ano,
    criadas: resultado.upsertedCount ?? 0,
    atualizadas: resultado.modifiedCount ?? 0,
    removidas: resultado.deletedCount ?? 0,
  };
};

export const atualizar = async (id, dados) => {
  const meta = await Meta.findByIdAndUpdate(id, dados, {
    new: true,
    runValidators: true,
    context: "query", // validadores rodam fora do documento (ver vendaService)
  });
  if (!meta) throw new NotFoundError("Meta não encontrada.");
  return meta;
};

export const remover = async (id) => {
  const meta = await Meta.findByIdAndDelete(id);
  if (!meta) throw new NotFoundError("Meta não encontrada.");
  return meta;
};
