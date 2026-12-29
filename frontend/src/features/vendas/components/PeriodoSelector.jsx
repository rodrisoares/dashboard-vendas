import { NOMES_MESES, rotuloAno } from "@/features/vendas/utils/vendas";

/**
 * Seletor do período exibido no modo único: ano + intervalo de meses.
 * Fica na toolbar do dashboard (ao lado das ações), por ser o controle que
 * define o recorte de tudo que está em tela — cards, gráfico e tabela.
 *
 * No modo comparativo os anos são escolhidos por chips, dentro do Filters.
 */
const PeriodoSelector = ({
  anos,
  ano,
  onAnoChange,
  mesInicial,
  mesFinal,
  onMesInicialChange,
  onMesFinalChange,
  mesesDisponiveis,
}) => (
  <div className="periodo" role="group" aria-label="Período exibido">
    <label className="periodo__campo">
      Ano
      <select
        value={ano ?? ""}
        onChange={(e) => onAnoChange(Number(e.target.value))}
        disabled={anos.length === 0}
      >
        {anos.map((a) => (
          <option key={a} value={a}>
            {rotuloAno(a)}
          </option>
        ))}
      </select>
    </label>

    <label className="periodo__campo">
      De
      <select
        value={mesInicial}
        onChange={(e) => onMesInicialChange(Number(e.target.value))}
      >
        {mesesDisponiveis.map((m) => (
          <option key={m} value={m} disabled={m > mesFinal}>
            {NOMES_MESES[m] ?? m}
          </option>
        ))}
      </select>
    </label>

    <label className="periodo__campo">
      até
      <select
        value={mesFinal}
        onChange={(e) => onMesFinalChange(Number(e.target.value))}
      >
        {mesesDisponiveis.map((m) => (
          <option key={m} value={m} disabled={m < mesInicial}>
            {NOMES_MESES[m] ?? m}
          </option>
        ))}
      </select>
    </label>
  </div>
);

export default PeriodoSelector;
