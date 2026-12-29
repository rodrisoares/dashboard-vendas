// Cliente HTTP compartilhado. Centraliza a URL base da API e o tratamento de
// erro: falha de rede e respostas não-2xx viram sempre um ApiError com
// mensagem amigável, então os módulos de API (vendas, metas, …) e os hooks só
// precisam exibir `erro.message`.
const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

// Prefixo versionado dos recursos da API. VITE_API_URL aponta para a raiz do
// servidor (sem o prefixo), então ele é acrescentado aqui — assim migrar para
// uma /api/v2 no futuro é uma linha, e não uma caçada por toda a base.
const PREFIXO_API = "/api/v1";

// Chave exigida pela API nas rotas de escrita. Não é um segredo de verdade —
// tudo que vai para o bundle é visível no navegador —, mas impede que
// qualquer site aberto em outra aba dispare escritas na API. Em produção o
// que protege de fato é a API estar restrita às origens conhecidas (CORS).
const API_KEY = import.meta.env.VITE_API_KEY ?? "";

const MSG_SEM_CONEXAO =
  "Não foi possível conectar à API. Verifique se o servidor está no ar.";

/**
 * Erro de API com mensagem já pronta para exibição. Quando houve resposta, traz
 * também o status HTTP, o `codigo` do erro e os `campos` recusados
 * ({ [campo]: mensagem }), para o formulário apontar onde está o problema.
 */
export class ApiError extends Error {
  constructor(mensagem, { status, codigo, campos = [] } = {}) {
    // Com campos, a mensagem da API vem prefixada com o nome técnico de cada um
    // ("valorVendido: …"); para a tela, bastam os textos.
    const textos = [...new Set(campos.map((c) => c.mensagem))];
    super(textos.length > 0 ? textos.join(" ") : mensagem);
    this.name = "ApiError";
    this.status = status;
    this.codigo = codigo;
    this.campos = Object.fromEntries(campos.map((c) => [c.campo, c.mensagem]));
  }
}

/**
 * Faz a requisição e trata a resposta num único lugar: extrai o JSON e
 * lança ApiError com a mensagem vinda da API (ou uma amigável de rede).
 */
export const request = async (caminho, opcoes = {}) => {
  let resposta;
  try {
    resposta = await fetch(`${API_URL}${PREFIXO_API}${caminho}`, {
      ...opcoes,
      headers: {
        ...(API_KEY ? { "x-api-key": API_KEY } : {}),
        ...opcoes.headers,
      },
    });
  } catch {
    // fetch só rejeita por falha de rede/CORS — não por status HTTP
    throw new ApiError(MSG_SEM_CONEXAO);
  }

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new ApiError(
      dados.error || `Erro ${resposta.status} na requisição.`,
      { status: resposta.status, codigo: dados.codigo, campos: dados.campos }
    );
  }
  return dados;
};

// Constrói a query string a partir de um objeto, ignorando valores vazios
export const querystring = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([chave, valor]) => {
    if (valor !== undefined && valor !== null && valor !== "") {
      q.append(chave, valor);
    }
  });
  const s = q.toString();
  return s ? `?${s}` : "";
};

// Monta as opções de requisições com corpo JSON (POST/PUT)
export const comCorpo = (metodo, corpo) => ({
  method: metodo,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(corpo),
});
