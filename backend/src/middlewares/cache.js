/**
 * Cache das leituras agregadas (/resumo, /comparativo, /periodos): o navegador
 * pode guardar a resposta, mas precisa revalidá-la com o servidor antes de cada
 * uso (`no-cache` não significa "não guarde"). Com o ETag que o Express já gera
 * para o corpo JSON, uma resposta sem mudança volta como 304, sem payload.
 *
 * Não usar `max-age` aqui: dentro da janela o navegador responde sozinho, e o
 * dashboard mostraria dados antigos após salvar uma venda, ao clicar em
 * "Atualizar" e no auto-refresh.
 *
 * `private` porque o conteúdo pode variar por usuário quando houver auth.
 */
export const cacheRevalidado = (req, res, next) => {
  res.set("Cache-Control", "private, no-cache");
  next();
};
