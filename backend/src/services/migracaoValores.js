import Meta from "../models/Meta.js";
import VendaMensal from "../models/VendaMensal.js";

const CAMPOS = [
  { model: VendaMensal, campo: "valorVendido" },
  { model: Meta, campo: "valor" },
];

/**
 * Converte para Decimal128 os valores gravados como Double (ou inteiro) antes da
 * mudança de tipo, arredondados para o centavo. A API funciona sem isto; a
 * conversão só deixa o banco uniforme.
 *
 * Pode ser repetida: só toca no que ainda não é Decimal128. Vai direto na coleção
 * para não mexer em `updatedAt`, que a tela mostra como "Última alteração".
 *
 * @returns [{ colecao, pendentes, convertidos }]
 */
export const migrarValores = async ({ simular = false } = {}) => {
  const resultado = [];
  for (const { model, campo } of CAMPOS) {
    const filtro = { [campo]: { $type: ["double", "int", "long"] } };
    const pendentes = await model.collection.countDocuments(filtro);
    let convertidos = 0;
    if (!simular && pendentes > 0) {
      const { modifiedCount } = await model.collection.updateMany(filtro, [
        { $set: { [campo]: { $round: [{ $toDecimal: `$${campo}` }, 2] } } },
      ]);
      convertidos = modifiedCount;
    }
    resultado.push({ colecao: model.collection.name, pendentes, convertidos });
  }
  return resultado;
};
