import { useEffect, useId, useState } from "react";
import CampoMoeda from "@/components/CampoMoeda";
import Icone from "@/components/Icone";
import {
  NOMES_MESES_COMPLETOS,
  formatarEntradaMoeda,
  parseMoeda,
} from "@/features/vendas/utils/vendas";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

/** Lê um limite digitado: vazio = sem limite (null); inválido = undefined. */
const lerLimite = (texto) => {
  if (texto.trim() === "") return null;
  const valor = parseMoeda(texto);
  return valor == null || valor < 0 ? undefined : valor;
};

/**
 * Filtros da tela de gestão: ano, mês e faixa de valor. Ano e mês valem na hora;
 * os valores, ao sair do campo ou com Enter, para não consultar a cada tecla.
 * No celular ficam recolhidos atrás do botão "Filtros" (ver CSS).
 *
 * @param filtros  { ano, mes, valorMin, valorMax } em vigor (null = sem filtro)
 * @param anos     anos com lançamentos
 * @param onMudar  recebe só os campos alterados
 */
const FiltrosGestao = ({ filtros, anos, onMudar, onLimpar, ativo }) => {
  const erroId = useId();
  const { ano, mes, valorMin, valorMax } = filtros;
  const [textoMin, setTextoMin] = useState("");
  const [textoMax, setTextoMax] = useState("");
  const [erro, setErro] = useState(null);
  const [aberto, setAberto] = useState(false);
  const painelId = useId();
  const quantidade = Object.values(filtros).filter((f) => f != null).length;

  // Os campos acompanham o filtro em vigor (link compartilhado, "Limpar").
  useEffect(() => {
    setTextoMin(formatarEntradaMoeda(valorMin));
    setTextoMax(formatarEntradaMoeda(valorMax));
    setErro(null);
  }, [valorMin, valorMax]);

  const confirmarValores = () => {
    const min = lerLimite(textoMin);
    const max = lerLimite(textoMax);
    if (min === undefined || max === undefined) {
      setErro("Informe um valor válido, sem sinal negativo.");
      return;
    }
    if (min != null && max != null && min > max) {
      setErro("O valor mínimo não pode ser maior que o máximo.");
      return;
    }
    setErro(null);
    if (min !== valorMin || max !== valorMax) {
      onMudar({ valorMin: min, valorMax: max });
    }
  };

  const propsValor = {
    placeholder: "0,00",
    onBlur: confirmarValores,
    onKeyDown: (e) => {
      if (e.key === "Enter") confirmarValores();
    },
    "aria-invalid": Boolean(erro),
    "aria-describedby": erro ? erroId : undefined,
  };

  const limpar = () => {
    // Descarta também um valor inválido, que nunca chegou a virar filtro.
    setTextoMin("");
    setTextoMax("");
    setErro(null);
    onLimpar();
  };

  // Um link pode apontar para um ano sem lançamentos: ele continua na lista.
  const opcoesAno =
    ano == null || anos.includes(ano) ? anos : [...anos, ano].sort((a, b) => a - b);

  return (
    <>
      <button
        className="btn filtros-gestao__alternar"
        type="button"
        onClick={() => setAberto((a) => !a)}
        aria-expanded={aberto}
        aria-controls={painelId}
      >
        <Icone nome="filtrar" tamanho={16} /> Filtros
        {quantidade > 0 && ` (${quantidade})`}
      </button>
      <div
        id={painelId}
        className={`filtros-gestao ${aberto ? "filtros-gestao--aberto" : ""}`}
        role="group"
        aria-label="Filtros da lista"
      >
        <label className="filtros-gestao__campo">
          Ano
          <select
            value={ano ?? ""}
            onChange={(e) => onMudar({ ano: e.target.value })}
          >
            <option value="">Todos</option>
            {opcoesAno.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </label>

        <label className="filtros-gestao__campo">
          Mês
          <select
            value={mes ?? ""}
            onChange={(e) => onMudar({ mes: e.target.value })}
          >
            <option value="">Todos</option>
            {MESES.map((m) => (
              <option key={m} value={m}>
                {NOMES_MESES_COMPLETOS[m]}
              </option>
            ))}
          </select>
        </label>

        <label className="filtros-gestao__campo">
          Valor mínimo (R$)
          <CampoMoeda valor={textoMin} onChange={setTextoMin} {...propsValor} />
        </label>

        <label className="filtros-gestao__campo">
          Valor máximo (R$)
          <CampoMoeda valor={textoMax} onChange={setTextoMax} {...propsValor} />
        </label>

        {(ativo || textoMin || textoMax) && (
          <button className="btn btn--pequeno" type="button" onClick={limpar}>
            <Icone nome="fechar" tamanho={14} /> Limpar filtros
          </button>
        )}

        {erro && (
          <p id={erroId} className="form__erro filtros-gestao__erro" role="alert">
            {erro}
          </p>
        )}
      </div>
    </>
  );
};

export default FiltrosGestao;
