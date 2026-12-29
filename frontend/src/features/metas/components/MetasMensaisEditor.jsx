import { useEffect, useState } from "react";
import Icone from "@/components/Icone";
import { useModalTituloId } from "@/components/modalTitulo";
import CampoMoeda from "@/components/CampoMoeda";
import {
  NOMES_MESES,
  formatarEntradaMoeda,
  parseMoeda,
  rotuloAno,
} from "@/features/vendas/utils/vendas";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

// Quanto a sugestão baseada no realizado do ano anterior cresce.
const CRESCIMENTO_SUGERIDO = 1.1;

/** Valor salvo de um mês (número), ou null quando não há meta. */
const valorSalvo = (mensais, mes) => mensais.get(mes)?.valor ?? null;

/** Valor salvo formatado para o campo ("" quando não há meta). */
const textoSalvo = (mensais, mes) => {
  const valor = valorSalvo(mensais, mes);
  return valor == null ? "" : formatarEntradaMoeda(valor);
};

/**
 * Editor das metas mensais de um ano: 12 campos (um por mês) pré-preenchidos
 * com as metas já salvas. Ao salvar, calcula o diff (só os meses que mudaram)
 * e o entrega em `onSalvar` no formato aceito pelas mutações:
 *   [{ ano, mes, valor }]
 * Valor vazio/0 num mês que tinha meta significa remover aquela meta — o
 * servidor resolve pelo par (ano, mês), então o id da meta atual não precisa
 * viajar de volta.
 *
 * As ações rápidas no topo existem porque preencher doze campos à mão é
 * trabalhoso e raramente é o que se quer: na prática a meta costuma ser uma
 * divisão do anual, uma repetição do ano passado ou o realizado anterior com
 * um acréscimo. Cada ação apenas preenche os campos — nada é salvo até
 * confirmar, então dá para ajustar meses individuais depois.
 *
 * @param metaAnual       meta anual salva (número) ou null
 * @param metasAnoAnterior Map<mes, meta> do ano anterior, para "copiar"
 * @param realizadoAnterior Map<mes, total> vendido no ano anterior
 */
const MetasMensaisEditor = ({
  ano,
  mensais,
  onSalvar,
  salvando,
  onCancelar,
  metaAnual = null,
  metasAnoAnterior = new Map(),
  realizadoAnterior = new Map(),
}) => {
  const tituloId = useModalTituloId();
  const [valores, setValores] = useState(() =>
    MESES.map((mes) => textoSalvo(mensais, mes))
  );

  // Re-sincroniza ao trocar de ano ou quando as metas salvas mudam.
  useEffect(() => {
    setValores(MESES.map((mes) => textoSalvo(mensais, mes)));
  }, [mensais, ano]);

  const definir = (indice, valor) =>
    setValores((atual) => atual.map((v, i) => (i === indice ? valor : v)));

  /** Preenche todos os meses a partir de uma função mes → número|null. */
  const preencher = (calcular) =>
    setValores(
      MESES.map((mes) => {
        const valor = calcular(mes);
        return valor == null || valor <= 0 ? "" : formatarEntradaMoeda(valor);
      })
    );

  const distribuirAnual = () => {
    const porMes = metaAnual / 12;
    preencher(() => Math.round(porMes * 100) / 100);
  };

  const copiarAnoAnterior = () =>
    preencher((mes) => metasAnoAnterior.get(mes)?.valor ?? null);

  const sugerirPeloRealizado = () =>
    preencher((mes) => {
      const realizado = realizadoAnterior.get(mes);
      return realizado ? Math.round(realizado * CRESCIMENTO_SUGERIDO) : null;
    });

  const limparTudo = () => preencher(() => null);

  const acoes = [
    {
      id: "distribuir",
      icone: "distribuir",
      rotulo: "Dividir a meta anual",
      titulo: metaAnual
        ? `Divide ${formatarEntradaMoeda(metaAnual)} igualmente pelos 12 meses`
        : "Defina a meta anual no dashboard para usar esta ação",
      onClick: distribuirAnual,
      disponivel: Boolean(metaAnual && metaAnual > 0),
    },
    {
      id: "copiar",
      icone: "copiar",
      rotulo: `Copiar metas de ${rotuloAno(ano - 1)}`,
      titulo: "Repete as metas mensais do ano anterior",
      onClick: copiarAnoAnterior,
      disponivel: metasAnoAnterior.size > 0,
    },
    {
      id: "realizado",
      icone: "alta",
      rotulo: `Realizado de ${rotuloAno(ano - 1)} +10%`,
      titulo: "Usa o que foi vendido em cada mês do ano anterior, com 10% a mais",
      onClick: sugerirPeloRealizado,
      disponivel: realizadoAnterior.size > 0,
    },
    {
      id: "limpar",
      icone: "fechar",
      rotulo: "Limpar tudo",
      titulo: "Esvazia os 12 campos (remove as metas ao salvar)",
      onClick: limparTudo,
      disponivel: true,
    },
  ].filter((a) => a.disponivel);

  const submeter = (e) => {
    e.preventDefault();
    const alteracoes = [];
    MESES.forEach((mes, i) => {
      // Vazio ou zero significam "sem meta", igual a não ter registro.
      const digitado = parseMoeda(valores[i]);
      const atual = digitado != null && digitado > 0 ? digitado : null;
      const salvo = valorSalvo(mensais, mes);
      if (atual !== salvo) {
        alteracoes.push({ ano, mes, valor: atual });
      }
    });
    onSalvar(alteracoes);
  };

  return (
    <form className="form" onSubmit={submeter}>
      <h2 className="form__titulo" id={tituloId}>
        <Icone nome="meta" tamanho={19} /> Metas mensais · {rotuloAno(ano)}
      </h2>
      <p className="form__ajuda">
        Defina a meta de cada mês. Deixe em branco (ou 0) para remover a meta do mês.
      </p>

      {acoes.length > 0 && (
        <div className="acoes-rapidas" role="group" aria-label="Preenchimento rápido">
          {acoes.map((acao) => (
            <button
              key={acao.id}
              type="button"
              className="btn btn--pequeno"
              onClick={acao.onClick}
              disabled={salvando}
              title={acao.titulo}
            >
              <Icone nome={acao.icone} tamanho={14} /> {acao.rotulo}
            </button>
          ))}
        </div>
      )}

      <div className="metas-grade">
        {MESES.map((mes, i) => (
          <label key={mes} className="metas-grade__item">
            <span>{NOMES_MESES[mes]}</span>
            <CampoMoeda
              placeholder="—"
              valor={valores[i]}
              disabled={salvando}
              onChange={(valor) => definir(i, valor)}
            />
          </label>
        ))}
      </div>

      <div className="form__acoes">
        <button className="btn btn--primaria" type="submit" disabled={salvando}>
          {salvando ? "Salvando…" : "Salvar metas"}
        </button>
        <button
          className="btn"
          type="button"
          onClick={onCancelar}
          disabled={salvando}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
};

export default MetasMensaisEditor;
