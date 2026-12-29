/**
 * Define Cache-Control nas leituras agregadas (/resumo, /comparativo), que
 * mudam pouco. Combinado ao ETag que o Express já gera para o corpo JSON,
 * permite respostas 304 (Not Modified) e reduz o payload em refreshes/auto-
 * refresh do dashboard.
 *
 * `max-age` curto (o padrão de 30s cobre bem o intervalo do auto-refresh);
 * `private` porque o conteúdo pode variar por usuário quando houver auth.
 */
export const cacheLeitura = (segundos = 30) => (req, res, next) => {
  res.set("Cache-Control", `private, max-age=${segundos}`);
  next();
};
