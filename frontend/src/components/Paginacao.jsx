import Icone from "@/components/Icone";

/**
 * Controles de paginação (anterior/próxima) com indicador de página.
 * Não renderiza nada se houver só uma página.
 */
const Paginacao = ({ paginacao, onAnterior, onProxima }) => {
  if (!paginacao || paginacao.totalPaginas <= 1) return null;

  const { pagina, totalPaginas, total, temAnterior, temProxima } = paginacao;

  // Usa as flags do servidor quando presentes; cai para o cálculo local por
  // compatibilidade (ex.: dados antigos em cache sem as flags).
  const podeAnterior = temAnterior ?? pagina > 1;
  const podeProxima = temProxima ?? pagina < totalPaginas;

  return (
    <div className="paginacao">
      <button
        className="btn btn--pequeno"
        type="button"
        onClick={onAnterior}
        disabled={!podeAnterior}
      >
        <Icone nome="anterior" tamanho={15} /> Anterior
      </button>
      <span className="paginacao__info">
        Página {pagina} de {totalPaginas} · {total} registro(s)
      </span>
      <button
        className="btn btn--pequeno"
        type="button"
        onClick={onProxima}
        disabled={!podeProxima}
      >
        Próxima <Icone nome="proxima" tamanho={15} />
      </button>
    </div>
  );
};

export default Paginacao;
