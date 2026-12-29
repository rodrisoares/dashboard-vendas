import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { MAX_ANOS_COMPARATIVO, STORAGE, tipoValidoOu } from "@/config/constants";
import { SEM_ANO } from "@/features/vendas/utils/vendas";

// Converte um parâmetro numérico da URL, com fallback quando ausente/ inválido
const numOu = (valor, padrao) => {
  const n = Number(valor);
  return valor == null || valor === "" || Number.isNaN(n) ? padrao : n;
};

// Lê os filtros iniciais a partir da query string. Só é feito uma vez (na
// montagem); depois a URL passa a espelhar o estado, não a redefini-lo.
const lerFiltrosDaUrl = (params, graficoPadrao) => {
  const anos = params.get("anos");
  return {
    tipo: tipoValidoOu(params.get("tipo"), graficoPadrao),
    ano: params.has("ano") ? numOu(params.get("ano"), null) : null,
    mesInicial: numOu(params.get("de"), 1),
    mesFinal: numOu(params.get("ate"), 12),
    comparar: params.get("comparar") === "1",
    anosComparacao: anos ? anos.split(",").map(Number).filter((n) => !Number.isNaN(n)) : [],
    mostrarMedia: params.get("media") === "1",
  };
};

// Lê os últimos filtros salvos (localStorage), com a mesma forma de `inicial`.
const lerFiltrosSalvos = (graficoPadrao) => {
  let salvo;
  try {
    salvo = JSON.parse(localStorage.getItem(STORAGE.filtros));
  } catch {
    salvo = null;
  }
  if (!salvo || typeof salvo !== "object") return null;
  return {
    tipo: tipoValidoOu(salvo.tipo, graficoPadrao),
    ano: typeof salvo.ano === "number" ? salvo.ano : null,
    mesInicial: numOu(salvo.mesInicial, 1),
    mesFinal: numOu(salvo.mesFinal, 12),
    comparar: Boolean(salvo.comparar),
    anosComparacao: Array.isArray(salvo.anosComparacao)
      ? salvo.anosComparacao.filter((n) => typeof n === "number")
      : [],
    mostrarMedia: Boolean(salvo.mostrarMedia),
  };
};

// Filtros iniciais: a URL tem precedência (view compartilhável); numa URL
// "limpa", restaura a última seleção salva; sem nada salvo, usa os padrões.
const lerFiltrosIniciais = (params, graficoPadrao) => {
  const temParamsUrl = Array.from(params.keys()).length > 0;
  if (temParamsUrl) return lerFiltrosDaUrl(params, graficoPadrao);
  return lerFiltrosSalvos(graficoPadrao) ?? lerFiltrosDaUrl(params, graficoPadrao);
};

/**
 * Concentra todo o estado dos filtros do dashboard. A query string é a fonte
 * da verdade (a view fica compartilhável e sobrevive ao reload); este hook a
 * lê na montagem e a mantém sincronizada a cada mudança.
 *
 * Recebe os PERÍODOS disponíveis (anos e meses com lançamento, de
 * GET /vendas/periodos) para saber o que oferecer nos seletores. Quem busca os
 * dados do recorte selecionado é o `useResumo` — este hook só decide qual é o
 * recorte, e por isso não conhece mais nenhuma linha de venda.
 *
 * @param periodos [{ ano, meses }] disponíveis no banco
 * @param opcoes.graficoPadrao tipo de gráfico usado quando a URL não define um
 */
export const useFiltrosVendas = (periodos = [], { graficoPadrao = "bar" } = {}) => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Lê os filtros da URL apenas na montagem (deps vazias, de propósito): depois
  // o efeito de sincronização abaixo é quem escreve na URL.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const inicial = useMemo(() => lerFiltrosIniciais(searchParams, graficoPadrao), []);

  const [tipoEscolhido, setTipo] = useState(inicial.tipo);
  const [ano, setAno] = useState(inicial.ano);
  const [mesInicial, setMesInicial] = useState(inicial.mesInicial);
  const [mesFinal, setMesFinal] = useState(inicial.mesFinal);
  const [comparar, setComparar] = useState(inicial.comparar);
  const [anosComparacao, setAnosComparacao] = useState(inicial.anosComparacao);
  const [mostrarMedia, setMostrarMedia] = useState(inicial.mostrarMedia);

  const anos = useMemo(
    () => periodos.map((p) => p.ano).sort((a, b) => a - b),
    [periodos]
  );

  // Seleção do ano: ajuste durante o render (sem efeito). Depende só de
  // `anos`/`ano`; após o set, `ano` fica válido e não dispara de novo.
  if (anos.length > 0 && !anos.includes(ano)) {
    setAno(anos[anos.length - 1]);
  }

  // A rosca mostra uma série só: no comparativo, dá lugar às barras.
  const tipo = comparar && tipoEscolhido === "pie" ? "bar" : tipoEscolhido;

  // O comparativo é por ano, então registros sem ano ficam de fora.
  const anosComparaveis = useMemo(() => anos.filter((a) => a !== SEM_ANO), [anos]);

  // Tira da comparação os anos que não existem mais (ou vieram a mais na URL):
  // sem lançamentos, eles nem têm botão para serem desmarcados.
  if (anos.length > 0) {
    const validos = [...new Set(anosComparacao)]
      .filter((a) => anosComparaveis.includes(a))
      .sort((a, b) => a - b)
      .slice(-MAX_ANOS_COMPARATIVO);
    if (validos.join() !== anosComparacao.join()) setAnosComparacao(validos);
  }

  const mesesDisponiveis = useMemo(
    () => periodos.find((p) => p.ano === ano)?.meses ?? [],
    [periodos, ano]
  );

  // Ano usado para a comparação ano-a-ano dos cards. O sentinela SEM_ANO não
  // tem "ano anterior" que faça sentido.
  const anoAnterior =
    ano != null && ano !== SEM_ANO ? ano - 1 : null;

  // Intervalo de meses: reseta ao trocar de ano; no mesmo ano preserva a
  // escolha do usuário (só corrige para o mês com lançamento mais próximo). Quem está vendo
  // o ano inteiro continua vendo o ano inteiro quando entra um mês novo. Fica num
  // efeito porque precisa reagir aos dados sem apagar a interação do usuário.
  const limitesRef = useRef({ ano, min: null, max: null });
  useEffect(() => {
    if (mesesDisponiveis.length === 0) return;
    const min = mesesDisponiveis[0];
    const max = mesesDisponiveis[mesesDisponiveis.length - 1];

    const anteriores = limitesRef.current;
    limitesRef.current = { ano, min, max };

    const limitesMudaram = anteriores.min !== min || anteriores.max !== max;
    const viaAnoInteiro =
      mesInicial === anteriores.min && mesFinal === anteriores.max;

    if (anteriores.ano !== ano || (limitesMudaram && viaAnoInteiro)) {
      setMesInicial(min);
      setMesFinal(max);
    } else {
      const de = mesesDisponiveis.find((m) => m >= mesInicial) ?? min;
      const ate = mesesDisponiveis.filter((m) => m <= mesFinal).at(-1) ?? max;
      // O recorte só pegava meses sem lançamento: volta ao ano inteiro.
      const vazio = mesInicial <= mesFinal && de > ate;
      setMesInicial(vazio ? min : de);
      setMesFinal(vazio ? max : ate);
    }
  }, [mesesDisponiveis, ano, mesInicial, mesFinal]);

  // Espelha os filtros atuais na query string (replace: não polui o histórico).
  // `tipo` só entra na URL quando difere do gráfico padrão, para que a
  // preferência de gráfico padrão continue valendo em visitas "limpas".
  useEffect(() => {
    const desejado = new URLSearchParams();
    if (comparar) {
      desejado.set("comparar", "1");
      if (anosComparacao.length) desejado.set("anos", anosComparacao.join(","));
    } else {
      if (ano != null) desejado.set("ano", String(ano));
      desejado.set("de", String(mesInicial));
      desejado.set("ate", String(mesFinal));
      if (mostrarMedia) desejado.set("media", "1");
    }
    if (tipo !== graficoPadrao) desejado.set("tipo", tipo);

    if (desejado.toString() !== searchParams.toString()) {
      setSearchParams(desejado, { replace: true });
    }

    // Guarda a última seleção para restaurar numa próxima visita "limpa".
    try {
      localStorage.setItem(
        STORAGE.filtros,
        JSON.stringify({
          tipo,
          ano,
          mesInicial,
          mesFinal,
          comparar,
          anosComparacao,
          mostrarMedia,
        })
      );
    } catch {
      // localStorage indisponível (ex.: modo privado) — ignora silenciosamente.
    }
  }, [
    tipo,
    ano,
    mesInicial,
    mesFinal,
    comparar,
    anosComparacao,
    mostrarMedia,
    graficoPadrao,
    searchParams,
    setSearchParams,
  ]);

  // Intervalo normalizado (o usuário pode inverter os selects).
  const [mesDe, mesAte] = useMemo(
    () =>
      mesInicial <= mesFinal ? [mesInicial, mesFinal] : [mesFinal, mesInicial],
    [mesInicial, mesFinal]
  );

  const alternarComparar = (valor) => {
    setComparar(valor);
    if (valor && anosComparacao.length === 0) {
      setAnosComparacao(anosComparaveis.slice(-2));
    }
  };

  const alternarAnoComparacao = (a) => {
    setAnosComparacao((prev) =>
      prev.includes(a)
        ? prev.filter((x) => x !== a)
        : [...prev, a].sort((x, y) => x - y)
    );
  };

  return {
    // estado + setters
    tipo,
    setTipo,
    ano,
    setAno,
    mesInicial,
    setMesInicial,
    mesFinal,
    setMesFinal,
    comparar,
    anosComparacao,
    mostrarMedia,
    setMostrarMedia,
    // ações compostas
    alternarComparar,
    alternarAnoComparacao,
    // recorte derivado (o que vai na query do resumo)
    anos,
    anosComparaveis,
    anoAnterior,
    mesesDisponiveis,
    mesDe,
    mesAte,
  };
};
