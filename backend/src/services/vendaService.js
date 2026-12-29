import VendaMensal from "../models/VendaMensal.js";
import {
  faixaDeValor,
  mediaReais,
  somaNoBanco,
  somarReais,
  totalComoNumero,
} from "../config/dinheiro.js";
import { anoAtual } from "../config/regras.js";
import { NotFoundError } from "../errors/AppError.js";

/**
 * Camada de acesso a dados / regra de negócio das vendas.
 * Concentra todo o contato com o model Mongoose — os controllers não
 * conhecem o banco, só chamam estas funções.
 */

const CAMPOS_ORDENAVEIS = ["ano", "mes", "valorVendido", "createdAt", "updatedAt"];

// Paginação: sem `limit` explícito a listagem devolve a primeira página com
// LIMITE_PADRAO registros. Antes, sem page/limit, a rota devolvia a coleção
// inteira — um payload que crescia junto com o banco, sem teto.
const LIMITE_PADRAO = 50;
const LIMITE_MAXIMO = 100;

// Teto defensivo de anos no comparativo, para não explodir a agregação/gráfico
// com uma lista arbitrariamente grande vinda do cliente.
const MAX_ANOS_COMPARATIVO = 10;

// Variação percentual ano-a-ano; null quando não há base de comparação
// (total anterior zero), para não retornar Infinity/valor enganoso.
const variacaoPercentual = (atual, anterior) =>
  anterior === 0 ? null : ((atual - anterior) / anterior) * 100;

// Monta o objeto de filtro a partir de ano/mes e da faixa de valor
const montarFiltro = ({ ano, mes, valorMin, valorMax } = {}) => {
  const filtro = {};
  if (ano) filtro.ano = Number(ano);
  if (mes) filtro.mes = Number(mes);

  const faixaValor = faixaDeValor(valorMin, valorMax);
  if (Object.keys(faixaValor).length > 0) filtro.valorVendido = faixaValor;

  return filtro;
};

// Monta a ordenação validando o campo pedido (evita ordenar por campo arbitrário)
const montarOrdenacao = ({ sort = "ano", order = "asc" } = {}) => {
  const campo = CAMPOS_ORDENAVEIS.includes(sort) ? sort : "ano";
  const direcao = order === "desc" ? -1 : 1;
  // Ao ordenar por ano, desempata pelo mês na mesma direção. O `_id` fecha a
  // ordenação: sem um critério único, o Mongo não garante a ordem dos empates
  // entre consultas, e um registro poderia se repetir ou sumir entre páginas.
  return campo === "ano"
    ? { ano: direcao, mes: direcao, _id: direcao }
    : { [campo]: direcao, _id: direcao };
};

/**
 * Lista vendas com filtro (ano/mes/valorMin/valorMax), ordenação (sort/order) e
 * paginação (page/limit). Devolve sempre o envelope { dados, paginacao,
 * valorTotal, valorMedio, totaisPorAno }; os três últimos consideram todos os
 * registros do filtro, e não só os da página. Omitir page/limit traz a primeira página com LIMITE_PADRAO
 * registros, em vez da coleção inteira.
 */
export const listar = async (query = {}) => {
  const filtro = montarFiltro(query);
  const ordenacao = montarOrdenacao(query);

  const pagina = Math.max(1, Number(query.page) || 1);
  const limite = Math.min(
    LIMITE_MAXIMO,
    Math.max(1, Number(query.limit) || LIMITE_PADRAO)
  );
  // Contagem, soma e subtotais saem da mesma agregação por ano.
  const [totaisPorAno, dados] = await Promise.all([
    VendaMensal.aggregate([
      { $match: filtro },
      {
        $group: {
          _id: { $ifNull: ["$ano", null] },
          total: somaNoBanco("$valorVendido"),
          quantidade: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      {
        $project: {
          _id: 0,
          ano: "$_id",
          total: totalComoNumero("$total"),
          quantidade: 1,
        },
      },
    ]),
    VendaMensal.find(filtro)
      .sort(ordenacao)
      .skip((pagina - 1) * limite)
      .limit(limite),
  ]);
  const total = totaisPorAno.reduce((soma, a) => soma + a.quantidade, 0);
  const valorTotal = somarReais(totaisPorAno.map((a) => a.total));

  const totalPaginas = Math.ceil(total / limite);

  return {
    dados,
    paginacao: {
      total,
      pagina,
      limite,
      totalPaginas,
      // Flags de navegação calculadas no servidor: o cliente só habilita/desabilita
      // os botões, sem repetir a aritmética de limites.
      temAnterior: pagina > 1,
      temProxima: pagina < totalPaginas,
    },
    valorTotal,
    valorMedio: mediaReais(valorTotal, total),
    totaisPorAno,
  };
};

/**
 * Agrega as vendas somadas por mês (e ano), via pipeline do MongoDB.
 * O agrupamento acontece no banco, não no cliente.
 *
 * `de`/`ate` recortam o intervalo de meses: sem eles a rota devolve o ano
 * inteiro (ou todos os anos, sem `ano`), que era o que o dashboard baixava
 * para depois descartar quase tudo no navegador.
 */
export const resumoPorMes = ({ ano, de, ate } = {}) => {
  const match = {};
  if (ano) match.ano = Number(ano);

  const faixaMes = {};
  if (de != null) faixaMes.$gte = Number(de);
  if (ate != null) faixaMes.$lte = Number(ate);
  if (Object.keys(faixaMes).length > 0) match.mes = faixaMes;

  return VendaMensal.aggregate([
    { $match: match },
    {
      $group: {
        _id: { ano: "$ano", mes: "$mes" },
        total: somaNoBanco("$valorVendido"),
        quantidade: { $sum: 1 },
      },
    },
    { $sort: { "_id.ano": 1, "_id.mes": 1 } },
    {
      $project: {
        _id: 0,
        ano: "$_id.ano",
        mes: "$_id.mes",
        total: totalComoNumero("$total"),
        quantidade: 1,
      },
    },
  ]);
};

/**
 * Anos com vendas cadastradas e, para cada um, os meses que têm lançamento.
 *
 * Existe para o dashboard poder pedir o resumo só do período em tela: o
 * seletor de ano e o intervalo de meses precisam saber o que existe no banco,
 * informação que um resumo já recortado por `ano`/`de`/`ate` não carrega.
 * É uma linha por ano — payload minúsculo perto do resumo completo.
 */
export const periodosDisponiveis = () =>
  VendaMensal.aggregate([
    { $group: { _id: { ano: "$ano", mes: "$mes" } } },
    { $group: { _id: "$_id.ano", meses: { $addToSet: "$_id.mes" } } },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        ano: "$_id",
        // $addToSet não garante ordem; ordenamos para o cliente não precisar.
        meses: { $sortArray: { input: "$meses", sortBy: 1 } },
      },
    },
  ]);

/**
 * Comparativo de vendas por mês entre vários anos. Aceita uma lista de anos
 * (?anos=2022,2023,2024), um ano único (?ano=) ou, sem nada, o ano atual.
 * Para cada ano selecionado devolve os 12 totais mensais, o total do ano e a
 * variação percentual YoY (vs. o ano imediatamente anterior — buscado mesmo
 * quando não está na seleção). Todo o cruzamento é feito numa única agregação
 * no MongoDB, então o cliente só desenha o resultado.
 *
 * O ano corrente ainda está em andamento: sua variação considera só os meses até
 * o último com lançamento, contra os mesmos meses do ano anterior. Comparar um
 * ano parcial com um inteiro mostraria queda mesmo com as vendas crescendo.
 * `mesFinalComparado` informa até que mês a comparação foi feita.
 */
export const comparativoAnual = async ({ ano, anos } = {}) => {
  // `anos` chega como string CSV ("2023,2024") vinda da query — o middleware
  // valida mas não reescreve req.query (read-only no Express 5), então aqui
  // normalizamos para number[] (também aceita array, por robustez).
  const anosLista = Array.isArray(anos)
    ? anos.map(Number)
    : typeof anos === "string"
      ? anos.split(",").map(Number).filter(Number.isFinite)
      : [];

  // Precedência: lista explícita > ano único > ano padrão.
  const solicitados =
    anosLista.length > 0
      ? anosLista
      : ano != null
        ? [Number(ano)]
        : [anoAtual()];

  // Dedup + ordena; acima do teto defensivo, ficam os anos mais recentes.
  const anosSelecionados = [...new Set(solicitados)]
    .sort((a, b) => a - b)
    .slice(-MAX_ANOS_COMPARATIVO);

  // Inclui cada (ano - 1) para permitir a variação YoY, mesmo fora da seleção.
  const anosParaBuscar = [
    ...new Set(anosSelecionados.flatMap((a) => [a, a - 1])),
  ];

  const agregado = await VendaMensal.aggregate([
    { $match: { ano: { $in: anosParaBuscar } } },
    {
      $group: {
        _id: { ano: "$ano", mes: "$mes" },
        total: somaNoBanco("$valorVendido"),
      },
    },
    { $project: { total: totalComoNumero("$total") } },
  ]);

  // Indexa total por ano → (mês → total) para preencher os 12 meses de cada ano.
  const porAno = new Map();
  for (const { _id, total } of agregado) {
    if (!porAno.has(_id.ano)) porAno.set(_id.ano, new Map());
    porAno.get(_id.ano).set(_id.mes, total);
  }

  // Total de um ano de Janeiro até `mesFinal`, inclusive.
  const totalAteMes = (a, mesFinal) =>
    somarReais(
      [...(porAno.get(a) ?? [])]
        .filter(([mes]) => mes <= mesFinal)
        .map(([, valor]) => valor)
    );

  // Lido a cada chamada: o servidor pode atravessar a virada do ano no ar.
  const anoCorrente = anoAtual();

  // series[].valores é sempre um array de 12 posições (índice 0 = Janeiro).
  const series = anosSelecionados.map((a) => {
    const mapa = porAno.get(a) ?? new Map();
    const valores = Array.from({ length: 12 }, (_, i) => mapa.get(i + 1) ?? 0);
    const total = somarReais(valores);
    // 0 = ano corrente sem lançamentos: não há o que comparar (variação null).
    const mesFinalComparado =
      a >= anoCorrente ? Math.max(0, ...mapa.keys()) : 12;
    const variacao = variacaoPercentual(
      total,
      totalAteMes(a - 1, mesFinalComparado)
    );
    return { ano: a, valores, total, variacao, mesFinalComparado };
  });

  return { anos: anosSelecionados, series };
};

export const buscarPorId = async (id) => {
  const venda = await VendaMensal.findById(id);
  if (!venda) throw new NotFoundError("Venda não encontrada.");
  return venda;
};

export const criar = (dados) => VendaMensal.create(dados);

export const atualizar = async (id, dados) => {
  const venda = await VendaMensal.findByIdAndUpdate(id, dados, {
    new: true,
    runValidators: true,
    // Num update, os validadores rodam fora de um documento: sem isto, `this`
    // fica indefinido dentro deles. Hoje o schema só usa min/max/required, que
    // não dependem de `this`, mas o dia em que entrar um validador de função
    // ele funciona — em vez de falhar em silêncio.
    context: "query",
  });
  if (!venda) throw new NotFoundError("Venda não encontrada.");
  return venda;
};

/**
 * Remove vários registros de uma vez. `deleteMany` resolve tudo numa operação
 * no banco, e o resultado informa quantos realmente existiam — ids já
 * removidos por outra aba simplesmente não entram na contagem, sem erro.
 */
export const removerLote = async (ids) => {
  const { deletedCount } = await VendaMensal.deleteMany({ _id: { $in: ids } });
  return { removidas: deletedCount };
};

export const remover = async (id) => {
  const venda = await VendaMensal.findByIdAndDelete(id);
  if (!venda) throw new NotFoundError("Venda não encontrada.");
  return venda;
};
