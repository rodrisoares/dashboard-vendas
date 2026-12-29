import { Fragment, useMemo, useState } from "react";
import Icone from "@/components/Icone";
import { somarReais } from "@/lib/dinheiro";

/**
 * Tabela de dados genérica com ordenação por coluna (clique no cabeçalho).
 *
 * Ordenação interna (padrão): a própria tabela ordena `linhas`.
 * Ordenação controlada: passe `ordenacao={{ campo, ascendente }}` e
 * `onOrdenar(campo)` — aí a ordenação é externa (ex.: no servidor) e a
 * tabela apenas exibe o indicador e avisa os cliques.
 *
 * Seleção múltipla: passe `selecao={{ ids, onAlternar, onAlternarTodos }}` e
 * uma coluna de caixas aparece à esquerda.
 *
 * Totais: colunas de dinheiro com `total: "soma"` ganham um rodapé somado. Sem ele, quem
 * quisesse o total de uma coluna precisava somar de cabeça o que já estava na
 * tela. `rotuloTotal` diz o que está sendo somado (ex.: só a página).
 *
 * Grupos: com `agruparPor(linha)`, uma linha de grupo abre cada sequência de
 * linhas com a mesma chave; cada coluna diz o que mostrar nela em `grupo(chave)`.
 *
 * Abaixo de 520px a tabela vira uma lista de cartões (ver CSS): num celular,
 * rolar a tabela na horizontal esconde metade da informação. O cabeçalho vira uma
 * barra com "selecionar todos" e os botões de ordenação, e o rodapé, um cartão.
 *
 * @param colunas  [{ chave, rotulo, alinhamento?, ordenavel?, total?, formato?(valor, linha), grupo?(chave) }]
 * @param linhas   objetos com os valores brutos indexados por `chave`
 */
const TabelaDados = ({
  colunas,
  linhas,
  ordenacao,
  onOrdenar,
  selecao,
  agruparPor,
  className = "",
  rotuloTotal = "Total",
}) => {
  const controlado = typeof onOrdenar === "function";
  const primeiraOrdenavel = colunas.find((c) => c.ordenavel !== false)?.chave;

  const [ordenarPorInterno, setOrdenarPorInterno] = useState(primeiraOrdenavel);
  const [ascendenteInterno, setAscendenteInterno] = useState(true);

  const ordenarPor = controlado ? ordenacao?.campo : ordenarPorInterno;
  const ascendente = controlado ? ordenacao?.ascendente : ascendenteInterno;

  // No modo controlado, as linhas já vêm ordenadas (do servidor)
  const linhasExibidas = useMemo(() => {
    if (controlado) return linhas;
    const arr = [...linhas];
    arr.sort((a, b) => {
      const va = a[ordenarPorInterno];
      const vb = b[ordenarPorInterno];
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === "number" && typeof vb === "number") {
        return ascendenteInterno ? va - vb : vb - va;
      }
      return ascendenteInterno
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
    return arr;
  }, [controlado, linhas, ordenarPorInterno, ascendenteInterno]);

  const clicarColuna = (chave) => {
    if (controlado) {
      onOrdenar(chave);
      return;
    }
    if (chave === ordenarPorInterno) {
      setAscendenteInterno((a) => !a);
    } else {
      setOrdenarPorInterno(chave);
      setAscendenteInterno(true);
    }
  };

  // Colunas marcadas com total: "soma" ganham o somatório no rodapé.
  const temTotais = colunas.some((c) => c.total === "soma");
  const totais = useMemo(() => {
    if (!temTotais) return null;
    const acumulado = {};
    for (const coluna of colunas) {
      if (coluna.total !== "soma") continue;
      acumulado[coluna.chave] = somarReais(
        linhasExibidas.map((linha) => Number(linha[coluna.chave]) || 0)
      );
    }
    return acumulado;
  }, [temTotais, colunas, linhasExibidas]);

  const idsSelecionados = selecao?.ids ?? [];
  const todosSelecionados =
    linhasExibidas.length > 0 &&
    linhasExibidas.every((l) => idsSelecionados.includes(l._id));
  const algunsSelecionados = idsSelecionados.length > 0 && !todosSelecionados;

  const classeAlinhamento = (coluna) =>
    coluna.alinhamento === "right" ? "tabela__num" : "";

  return (
    <div className="tabela-wrap">
      <table className={`tabela ${className}`}>
        <thead>
          <tr>
            {selecao && (
              <th className="tabela__selecao">
                <label className="tabela__todos">
                  <input
                    type="checkbox"
                    checked={todosSelecionados}
                    ref={(el) => {
                      // Estado indeterminado só existe via DOM, não por atributo.
                      if (el) el.indeterminate = algunsSelecionados;
                    }}
                    onChange={() => selecao.onAlternarTodos(linhasExibidas)}
                    aria-label="Selecionar todos os registros da página"
                  />
                  {/* Visível só no celular, onde não há coluna que o explique. */}
                  <span aria-hidden="true">Selecionar todos</span>
                </label>
              </th>
            )}
            {colunas.map((col) => (
              <th
                key={col.chave}
                className={`${classeAlinhamento(col)} ${
                  col.ordenavel === false ? "tabela__fixa" : ""
                }`}
                aria-sort={
                  col.ordenavel !== false && ordenarPor === col.chave
                    ? ascendente
                      ? "ascending"
                      : "descending"
                    : undefined
                }
              >
                {col.ordenavel === false ? (
                  col.rotulo
                ) : (
                  <button
                    className="tabela__ordenar"
                    type="button"
                    onClick={() => clicarColuna(col.chave)}
                  >
                    {col.rotulo}
                    {ordenarPor === col.chave && (
                      <Icone
                        nome={ascendente ? "alta" : "baixa"}
                        tamanho={13}
                        className="tabela__seta"
                      />
                    )}
                  </button>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhasExibidas.map((linha, i) => {
            const selecionada = idsSelecionados.includes(linha._id);
            const grupo = agruparPor?.(linha);
            const abreGrupo =
              agruparPor && (i === 0 || agruparPor(linhasExibidas[i - 1]) !== grupo);
            return (
              <Fragment key={linha._id ?? linha.mes ?? i}>
                {abreGrupo && (
                  <tr className="tabela__grupo">
                    {selecao && <td />}
                    {colunas.map((col) => (
                      <td key={col.chave} className={classeAlinhamento(col)}>
                        {col.grupo?.(grupo)}
                      </td>
                    ))}
                  </tr>
                )}
                <tr className={selecionada ? "tabela__linha--selecionada" : ""}>
                  {selecao && (
                    <td className="tabela__selecao">
                      <input
                        type="checkbox"
                        checked={selecionada}
                        onChange={() => selecao.onAlternar(linha._id)}
                        aria-label={`Selecionar registro ${i + 1}`}
                      />
                    </td>
                  )}
                  {colunas.map((col) => (
                    <td
                      key={col.chave}
                      className={`tabela__col--${col.chave} ${classeAlinhamento(col)}`}
                      // Rótulo da coluna para o layout de cartões no celular.
                      data-rotulo={col.rotulo}
                    >
                      {col.formato
                        ? col.formato(linha[col.chave], linha)
                        : linha[col.chave]}
                    </td>
                  ))}
                </tr>
              </Fragment>
            );
          })}
        </tbody>
        {temTotais && linhasExibidas.length > 0 && (
          <tfoot>
            <tr>
              {selecao && <td className="tabela__selecao" />}
              {colunas.map((col, i) => (
                <td key={col.chave} className={classeAlinhamento(col)}>
                  {col.total === "soma"
                    ? (col.formato?.(totais[col.chave]) ?? totais[col.chave])
                    : i === 0
                      ? rotuloTotal
                      : ""}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};

export default TabelaDados;
