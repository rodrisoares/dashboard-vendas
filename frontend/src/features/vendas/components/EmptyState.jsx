import Icone from "@/components/Icone";

const VARIANTES = {
  // Não há nenhuma venda cadastrada no sistema.
  vazio: {
    titulo: "Nenhuma venda cadastrada",
    texto: "Adicione sua primeira venda para os gráficos ganharem vida.",
    acao: "Adicionar primeira venda",
    icone: "adicionar",
  },
  // Há vendas, mas nenhuma cai no recorte selecionado.
  periodo: {
    titulo: "Nenhuma venda neste período",
    texto: "Os meses selecionados não têm lançamentos. Tente ampliar o recorte.",
    acao: "Ver o ano inteiro",
    icone: "atualizar",
  },
  // Comparativo com todos os anos desmarcados.
  semAnos: {
    titulo: "Nenhum ano selecionado",
    texto: "Escolha acima ao menos um ano para comparar.",
  },
};

/**
 * Estado vazio "rico": ilustração + explicação + uma saída.
 *
 * A variante `periodo` existe porque um recorte sem dados caía num parágrafo
 * seco no meio do painel, enquanto o estado vazio global era ilustrado — duas
 * respostas visuais bem diferentes para a mesma situação (não há o que
 * mostrar), e a versão seca ainda deixava o usuário sem saída óbvia.
 *
 * @param variante   "vazio" (padrão), "periodo" ou "semAnos" (sem botão)
 * @param onAdicionar ação do botão
 * @param podeLimpar  na variante "periodo", esconde o botão quando não há
 *                    recorte a desfazer (o ano inteiro já está em tela)
 */
const EmptyState = ({ variante = "vazio", onAdicionar, podeLimpar = true }) => {
  const conteudo = VARIANTES[variante] ?? VARIANTES.vazio;
  const mostrarAcao = Boolean(onAdicionar) && (variante !== "periodo" || podeLimpar);

  return (
    <div className="empty">
      <svg
        className="empty__ilustracao"
        viewBox="0 0 120 90"
        fill="none"
        aria-hidden="true"
      >
        <rect x="4" y="6" width="112" height="78" rx="8" className="empty__quadro" />
        <line x1="16" y1="70" x2="104" y2="70" className="empty__eixo" />
        <rect x="24" y="48" width="14" height="22" rx="2" className="empty__barra" />
        <rect x="46" y="36" width="14" height="34" rx="2" className="empty__barra" />
        <rect x="68" y="52" width="14" height="18" rx="2" className="empty__barra" />
        <rect x="90" y="28" width="14" height="42" rx="2" className="empty__barra empty__barra--destaque" />
      </svg>

      <h3 className="empty__titulo">{conteudo.titulo}</h3>
      <p className="empty__texto">{conteudo.texto}</p>

      {mostrarAcao && (
        <button className="btn btn--primaria" type="button" onClick={onAdicionar}>
          <Icone nome={conteudo.icone} tamanho={16} /> {conteudo.acao}
        </button>
      )}
    </div>
  );
};

export default EmptyState;
