// Bloco base de skeleton (placeholder animado enquanto carrega)
export const Skeleton = ({ className = "", style }) => (
  <div className={`skeleton ${className}`} style={style} aria-hidden="true" />
);

// Skeleton dos cards de resumo
export const SkeletonCards = ({ quantidade = 4 }) => (
  <div className="cards">
    {Array.from({ length: quantidade }).map((_, i) => (
      <div className="card" key={i}>
        <Skeleton className="skeleton--icone" />
        <div style={{ flex: 1 }}>
          <Skeleton className="skeleton--linha skeleton--curta" />
          <Skeleton className="skeleton--linha" />
        </div>
      </div>
    ))}
  </div>
);

// Skeleton do gráfico (barras de alturas variadas)
export const SkeletonChart = () => (
  <div className="skeleton-chart">
    {[60, 82, 45, 90, 68, 55, 85, 50].map((h, i) => (
      <div
        className="skeleton skeleton-chart__barra"
        style={{ height: `${h}%` }}
        key={i}
      />
    ))}
  </div>
);

// Skeleton de tabela (linhas x colunas)
export const SkeletonTable = ({ linhas = 5, colunas = 4 }) => (
  <div className="tabela-wrap">
    <table className="tabela">
      <tbody>
        {Array.from({ length: linhas }).map((_, r) => (
          <tr key={r}>
            {Array.from({ length: colunas }).map((_, c) => (
              <td key={c}>
                <Skeleton className="skeleton--linha" />
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);
