// Código usado quando o erro não informa um próprio.
const CODIGO_POR_STATUS = {
  400: "REQUISICAO_INVALIDA",
  401: "NAO_AUTORIZADO",
  403: "ACESSO_NEGADO",
  404: "NAO_ENCONTRADO",
  409: "CONFLITO",
  413: "CORPO_GRANDE_DEMAIS",
  415: "FORMATO_NAO_SUPORTADO",
  429: "LIMITE_EXCEDIDO",
};

/**
 * Corpo de erro da API, o mesmo para toda resposta não-2xx:
 * - `error`:  mensagem pronta para exibição;
 * - `codigo`: identificador estável, para o cliente decidir sem ler o texto;
 * - `campos`: [{ campo, mensagem }], só quando o erro aponta campos.
 */
export const corpoDeErro = ({ mensagem, status, codigo, campos = [] }) => ({
  error: mensagem,
  codigo: codigo ?? CODIGO_POR_STATUS[status] ?? "ERRO_INTERNO",
  ...(campos.length > 0 ? { campos } : {}),
});

/**
 * Erro de aplicação com status HTTP. Lançado nas camadas de service/rota e
 * traduzido pelo error handler central num JSON consistente.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, { codigo, campos } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.codigo = codigo;
    this.campos = campos;
  }
}

/** Recurso inexistente → 404. */
export class NotFoundError extends AppError {
  constructor(message = "Recurso não encontrado.") {
    super(message, 404);
  }
}

/** Conflito com o estado atual (ex.: registro duplicado) → 409. */
export class ConflictError extends AppError {
  constructor(message = "Recurso já existente.") {
    super(message, 409);
  }
}
