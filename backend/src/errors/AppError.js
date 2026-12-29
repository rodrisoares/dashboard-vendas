/**
 * Erro de aplicação com status HTTP. Lançado nas camadas de service/rota e
 * traduzido pelo error handler central num JSON consistente.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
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
