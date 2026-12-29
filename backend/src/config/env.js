// Carrega o .env ANTES de qualquer outra coisa e valida as variáveis de
// ambiente na subida. Importar este módulo primeiro garante que ninguém
// leia process.env antes do dotenv rodar.
import "dotenv/config";
import { z } from "zod";

// Mensagens de erro do Zod em português. Vale para TODOS os schemas do
// projeto (body e query), então os erros de tipo que não têm mensagem
// customizada deixam de sair em inglês no meio das demais.
z.config(z.locales.pt());

/**
 * Converte o valor de TRUST_PROXY para o que o Express espera em
 * `app.set("trust proxy", …)`: número de saltos ("1"), booleano ("true") ou
 * uma expressão de rede ("loopback", "10.0.0.0/8"). Ausente = não confia.
 */
const lerTrustProxy = (valor) => {
  if (!valor) return false;
  if (valor === "true") return true;
  if (valor === "false") return false;
  const numero = Number(valor);
  return Number.isInteger(numero) ? numero : valor;
};

/** Lista de origens separada por vírgula → string[] (vazio = não configurada). */
const lerOrigens = (valor) =>
  (valor ?? "")
    .split(",")
    .map((origem) => origem.trim())
    .filter(Boolean);

const schema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().int().positive().default(3000),
    // Opcional no schema para não travar os testes (que usam banco em
    // memória); obrigatória fora de teste — validado no refine abaixo.
    MONGO_URI: z.string().min(1).optional(),
    // Origens autorizadas a chamar a API (CORS). Obrigatória em produção;
    // vazia em desenvolvimento libera qualquer origem (porta do Vite varia).
    CORS_ORIGIN: z.string().optional().transform(lerOrigens),
    // Chave exigida nas rotas de escrita (POST/PUT/DELETE). Obrigatória em
    // produção; sem ela em desenvolvimento, a escrita fica liberada.
    // `API_KEY=` sem valor, como no .env.example, conta como não configurada.
    API_KEY: z.preprocess(
      (valor) => valor || undefined,
      z.string().min(16, "A API_KEY deve ter ao menos 16 caracteres.").optional()
    ),
    // Quantos proxies reversos há na frente da API (Render, Railway, Nginx…).
    // Sem isso o rate limiter enxerga o IP do proxy e limita todo mundo junto.
    TRUST_PROXY: z.string().optional().transform(lerTrustProxy),
  })
  .superRefine((val, ctx) => {
    const exigir = (campo, message) =>
      ctx.addIssue({ code: "custom", path: [campo], message });

    if (val.NODE_ENV !== "test" && !val.MONGO_URI) {
      exigir("MONGO_URI", "MONGO_URI é obrigatória (defina no .env).");
    }

    // Em produção, as duas travas de segurança são obrigatórias: sem elas a
    // API fica aberta a qualquer origem e a qualquer escrita.
    if (val.NODE_ENV === "production") {
      if (val.CORS_ORIGIN.length === 0) {
        exigir(
          "CORS_ORIGIN",
          "CORS_ORIGIN é obrigatória em produção (ex.: https://meuapp.com)."
        );
      }
      if (!val.API_KEY) {
        exigir(
          "API_KEY",
          "API_KEY é obrigatória em produção (protege as rotas de escrita)."
        );
      }
    }
  });

const resultado = schema.safeParse(process.env);

if (!resultado.success) {
  const mensagem = resultado.error.issues
    .map((i) => `${i.path.join(".")}: ${i.message}`)
    .join("; ");
  // Falha rápido e claro em vez de um erro críptico mais adiante
  console.error(`Configuração de ambiente inválida → ${mensagem}`);
  process.exit(1);
}

export const env = resultado.data;
