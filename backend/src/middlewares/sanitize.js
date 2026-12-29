/**
 * Defesa em profundidade contra NoSQL injection: remove do corpo chaves que
 * são operadores do MongoDB (começam com "$" ou contêm "."). Atua só no
 * req.body — que é gravável (req.query/params são somente-leitura no Express
 * 5). O corpo já passa pelo Zod; isto é uma camada extra de proteção.
 */
const chaveSuspeita = (chave) => chave.startsWith("$") || chave.includes(".");

const limpar = (valor) => {
  if (Array.isArray(valor)) return valor.map(limpar);
  if (valor && typeof valor === "object") {
    for (const chave of Object.keys(valor)) {
      if (chaveSuspeita(chave)) {
        delete valor[chave];
      } else {
        valor[chave] = limpar(valor[chave]);
      }
    }
  }
  return valor;
};

export const sanitizarBody = (req, res, next) => {
  if (req.body && typeof req.body === "object") limpar(req.body);
  next();
};
