import { useEffect, useId, useState } from "react";
import Icone from "@/components/Icone";
import { useModalTituloId } from "@/components/modalTitulo";
import CampoMoeda from "@/components/CampoMoeda";
import { emCentavos } from "@/lib/dinheiro";
import {
  NOMES_MESES,
  formatarEntradaMoeda,
  formatarReal,
  parseMoeda,
  rotuloAno,
} from "@/features/vendas/utils/vendas";

const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

// Crescimento inicial (%) da sugestão baseada no realizado do ano anterior.
const CRESCIMENTO_PADRAO = "10";

/** Percentual com sinal, para o rótulo do botão (ex.: "+10%", "-5%"). */
const rotuloCrescimento = (percentual) =>
  `${percentual >= 0 ? "+" : ""}${percentual.toLocaleString("pt-BR")}%`;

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
 * viajar de volta. `onSalvar` devolve { campos: { [mes]: mensagem } } com os meses
 * que o servidor recusou.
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
  const campoId = useId();
  const [errosPorMes, setErrosPorMes] = useState({});
  const [valores, setValores] = useState(() =>
    MESES.map((mes) => textoSalvo(mensais, mes))
  );

  const [crescimento, setCrescimento] = useState(CRESCIMENTO_PADRAO);
  const percentual = crescimento.trim() === "" ? NaN : Number(crescimento);
  const percentualValido = Number.isFinite(percentual) && percentual > -100;

  // Re-sincroniza ao trocar de ano ou quando as metas salvas mudam.
  useEffect(() => {
    setValores(MESES.map((mes) => textoSalvo(mensais, mes)));
    setErrosPorMes({});
  }, [mensais, ano]);

  const definir = (indice, valor) => {
    setValores((atual) => atual.map((v, i) => (i === indice ? valor : v)));
    // O erro sai quando o valor muda, e não quando o campo só o formata ao sair.
    if (parseMoeda(valor) !== parseMoeda(valores[indice]) || valor === "") {
      setErrosPorMes((atuais) => ({ ...atuais, [indice + 1]: undefined }));
    }
  };

  /** Marca os meses com erro e leva o foco ao primeiro. */
  const apontarErros = (erros) => {
    setErrosPorMes(erros);
    const primeiro = MESES.find((mes) => erros[mes]);
    if (primeiro) document.getElementById(`${campoId}-${primeiro}`)?.focus();
  };

  /** Preenche todos os meses a partir de uma função mes → número|null. */
  const preencher = (calcular) => {
    setErrosPorMes({});
    setValores(
      MESES.map((mes) => {
        const valor = calcular(mes);
        return valor == null || valor <= 0 ? "" : formatarEntradaMoeda(valor);
      })
    );
  };

  const distribuirAnual = () => {
    // Em centavos, com a sobra da divisão em dezembro: assim a soma dos doze
    // meses bate exatamente com a meta anual.
    const total = emCentavos(metaAnual);
    const porMes = Math.floor(total / 12);
    preencher((mes) => (mes === 12 ? total - porMes * 11 : porMes) / 100);
  };

  const copiarAnoAnterior = () =>
    preencher((mes) => metasAnoAnterior.get(mes)?.valor ?? null);

  const sugerirPeloRealizado = () =>
    preencher((mes) => {
      const realizado = realizadoAnterior.get(mes);
      return realizado
        ? Math.round(realizado * (1 + percentual / 100))
        : null;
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
      rotulo: `Realizado de ${rotuloAno(ano - 1)}${
        percentualValido ? ` ${rotuloCrescimento(percentual)}` : ""
      }`,
      titulo:
        "Usa o que foi vendido em cada mês do ano anterior, com o crescimento escolhido",
      desabilitada: !percentualValido,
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

  // Confere a soma do que está digitado com a meta anual, em centavos.
  const somaMensais = valores.reduce((soma, texto) => {
    const valor = parseMoeda(texto);
    return valor != null && valor > 0 ? soma + emCentavos(valor) : soma;
  }, 0);
  const diferenca = metaAnual ? somaMensais - emCentavos(metaAnual) : 0;
  const avisarDiferenca = somaMensais > 0 && diferenca !== 0;

  const submeter = async (e) => {
    e.preventDefault();
    // Só vazio ou zero removem a meta; o que não se lê como valor é recusado.
    const invalidos = {};
    MESES.forEach((mes, i) => {
      const valor = parseMoeda(valores[i]);
      if (valores[i].trim() !== "" && (valor == null || valor < 0)) {
        invalidos[mes] = "Valor inválido.";
      }
    });
    if (Object.keys(invalidos).length > 0) {
      apontarErros(invalidos);
      return;
    }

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
    const resultado = await onSalvar(alteracoes);
    apontarErros(resultado?.campos ?? {});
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
              disabled={salvando || acao.desabilitada}
              title={acao.titulo}
            >
              <Icone nome={acao.icone} tamanho={14} /> {acao.rotulo}
            </button>
          ))}
          {realizadoAnterior.size > 0 && (
            <label className="acoes-rapidas__percentual">
              Crescimento (%)
              <input
                type="number"
                step="any"
                value={crescimento}
                disabled={salvando}
                aria-invalid={!percentualValido}
                onChange={(e) => setCrescimento(e.target.value)}
                onKeyDown={(e) => {
                  // Enter aplica a sugestão; sem isto, enviaria o formulário.
                  if (e.key !== "Enter") return;
                  e.preventDefault();
                  if (percentualValido) sugerirPeloRealizado();
                }}
              />
            </label>
          )}
        </div>
      )}

      <div className="metas-grade">
        {MESES.map((mes, i) => (
          // O erro fica fora do <label>, para não entrar no nome do campo.
          <div key={mes} className="metas-grade__item">
            <label htmlFor={`${campoId}-${mes}`}>{NOMES_MESES[mes]}</label>
            <CampoMoeda
              id={`${campoId}-${mes}`}
              placeholder="—"
              valor={valores[i]}
              disabled={salvando}
              onChange={(valor) => definir(i, valor)}
              aria-invalid={Boolean(errosPorMes[mes])}
              aria-describedby={
                errosPorMes[mes] ? `${campoId}-erro-${mes}` : undefined
              }
            />
            {errosPorMes[mes] && (
              <span
                id={`${campoId}-erro-${mes}`}
                className="form__erro"
                role="alert"
              >
                {errosPorMes[mes]}
              </span>
            )}
          </div>
        ))}
      </div>

      {avisarDiferenca && (
        <p className="form__aviso" role="status">
          <Icone nome="info" tamanho={16} /> A soma das metas mensais (
          {formatarReal(somaMensais / 100)}) está{" "}
          <strong>{formatarReal(Math.abs(diferenca) / 100)}</strong>{" "}
          {diferenca > 0 ? "acima" : "abaixo"} da meta anual (
          {formatarReal(metaAnual)}).
        </p>
      )}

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
