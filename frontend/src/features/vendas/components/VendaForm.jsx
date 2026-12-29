import { useEffect, useId, useMemo, useRef, useState } from "react";
import Icone from "@/components/Icone";
import { useModalTituloId } from "@/components/modalTitulo";
import CampoMoeda from "@/components/CampoMoeda";
import { LIMITES_VENDA } from "@/config/constants";
import { somarReais } from "@/lib/dinheiro";
import { useLancamentosDoMes } from "@/features/vendas/hooks/useLancamentosDoMes";
import {
  NOMES_MESES,
  formatarEntradaMoeda,
  formatarReal,
  parseMoeda,
  rotuloAno,
} from "@/features/vendas/utils/vendas";

const { mes: L_MES, ano: L_ANO, valor: L_VALOR } = LIMITES_VENDA;
const anoAtual = () => new Date().getFullYear();
const mesAtual = () => new Date().getMonth() + 1;
const CAMPOS = ["mes", "ano", "valorVendido"];
const MESES = Array.from({ length: 12 }, (_, i) => i + 1);

/**
 * Valida os campos e devolve um objeto de erros (chave = campo). Espelha os
 * limites do servidor (LIMITES_VENDA) para dar feedback imediato — o backend
 * ainda revalida no POST/PUT.
 */
const validarCampos = ({ mes, ano, valorVendido }) => {
  const erros = {};

  const m = Number(mes);
  if (!Number.isInteger(m) || m < L_MES.min || m > L_MES.max) {
    erros.mes = "Selecione um mês válido.";
  }

  const a = Number(ano);
  if (ano === "" || ano == null || !Number.isInteger(a)) {
    erros.ano = "Informe o ano.";
  } else if (a < L_ANO.min || a > L_ANO.max) {
    erros.ano = `O ano deve estar entre ${L_ANO.min} e ${L_ANO.max}.`;
  }

  if (String(valorVendido).trim() === "") {
    erros.valorVendido = "Informe o valor vendido.";
  } else {
    const v = parseMoeda(valorVendido);
    if (v == null) erros.valorVendido = "Valor inválido.";
    else if (v < L_VALOR.min) erros.valorVendido = "O valor não pode ser negativo.";
    else if (v > L_VALOR.max) erros.valorVendido = "Valor acima do permitido.";
  }

  return erros;
};

/**
 * Formulário de venda usado tanto para adicionar quanto para editar.
 * Quando `vendaInicial` é fornecida, entra em modo de edição e pré-preenche
 * os campos. Valida em tempo real (mensagem por campo) e só chama `onSalvar`
 * com os dados já convertidos para número quando tudo está válido.
 *
 * `periodoInicial` ({ mes, ano }) abre o cadastro num mês específico, em vez do
 * atual.
 *
 * `onSalvar` devolve { ok, campos }: com `campos` ({ [campo]: mensagem }), o
 * formulário marca os que o servidor recusou e leva o foco ao primeiro.
 *
 * "Salvar e adicionar outro" chama `onSalvar(dados, { continuar: true })`; se
 * salvar, o formulário fica aberto no mês seguinte, pronto para
 * digitar um histórico em sequência.
 *
 * `onEditarExistente` (opcional) recebe um lançamento já cadastrado no mesmo
 * mês, vindo do aviso de duplicidade.
 */
const VendaForm = ({
  vendaInicial,
  periodoInicial,
  onSalvar,
  onCancelar,
  salvando,
  onEditarExistente,
}) => {
  const tituloId = useModalTituloId();
  // Ids explícitos em vez de <label> envolvendo o campo: com o rótulo
  // envolvendo tudo, a mensagem de erro ficava DENTRO dele e passava a fazer
  // parte do nome acessível do campo ("Valor vendido (R$)Valor inválido.").
  // Com htmlFor/id, o nome é só o rótulo e o erro entra por aria-describedby.
  const campoId = useId();
  const idDe = (campo) => `${campoId}-${campo}`;
  const idErro = (campo) => `${campoId}-erro-${campo}`;
  const editando = Boolean(vendaInicial);
  const [mes, setMes] = useState(mesAtual);
  const [ano, setAno] = useState(anoAtual);
  const [valorVendido, setValorVendido] = useState("");
  const [tocado, setTocado] = useState({});
  const [errosServidor, setErrosServidor] = useState({});
  const valorRef = useRef(null);

  // Sincroniza os campos quando entra/sai do modo de edição
  useEffect(() => {
    setMes(vendaInicial?.mes ?? periodoInicial?.mes ?? mesAtual());
    setAno(vendaInicial?.ano ?? periodoInicial?.ano ?? anoAtual());
    setValorVendido(
      vendaInicial?.valorVendido != null
        ? formatarEntradaMoeda(vendaInicial.valorVendido)
        : ""
    );
    setTocado({});
    setErrosServidor({});
  }, [vendaInicial, periodoInicial]);

  // O que o servidor recusou vale para os valores enviados: mudou, sai.
  const valorLido = parseMoeda(valorVendido);
  useEffect(() => setErrosServidor({}), [mes, ano, valorLido]);

  const erros = useMemo(
    () => validarCampos({ mes, ano, valorVendido }),
    [mes, ano, valorVendido]
  );
  const invalido = Object.keys(erros).length > 0;

  // Lançamentos já existentes no mês selecionado (sem contar o que está sendo
  // editado). Serve para avisar, não para bloquear: o domínio aceita vários
  // lançamentos no mesmo mês e o dashboard os soma.
  const { existentes } = useLancamentosDoMes(
    Number(ano),
    Number(mes),
    vendaInicial?._id
  );

  const marcarTocado = (campo) => setTocado((t) => ({ ...t, [campo]: true }));

  const lerDados = () => ({
    mes: Number(mes),
    ano: Number(ano),
    valorVendido: parseMoeda(valorVendido),
  });

  /** Envia e marca os campos recusados. Devolve se salvou. */
  const enviar = async (dados, opcoes) => {
    const resultado = await onSalvar(dados, ...(opcoes ? [opcoes] : []));
    const recusados = resultado?.campos ?? {};
    setErrosServidor(recusados);
    const primeiro = CAMPOS.find((campo) => recusados[campo]);
    if (primeiro) document.getElementById(idDe(primeiro))?.focus();
    return Boolean(resultado?.ok);
  };

  const submeter = (e) => {
    e.preventDefault();
    if (invalido) {
      // Revela todos os erros ao tentar enviar
      setTocado({ mes: true, ano: true, valorVendido: true });
      return;
    }
    enviar(lerDados());
  };

  const salvarEContinuar = async () => {
    const dados = lerDados();
    const salvou = await enviar(dados, { continuar: true });
    if (!salvou) return;

    // Avança para o mês seguinte, sem passar do último ano aceito.
    if (dados.mes < L_MES.max) {
      setMes(dados.mes + 1);
    } else if (dados.ano < L_ANO.max) {
      setMes(L_MES.min);
      setAno(dados.ano + 1);
    }
    setValorVendido("");
    setTocado({});
    valorRef.current?.focus();
  };

  // Mostra o erro de um campo só depois de tocado (evita "gritar" no início)
  const erroDe = (campo) =>
    errosServidor[campo] ?? (tocado[campo] ? erros[campo] : null);

  const totalExistente = somarReais(existentes.map((v) => v.valorVendido));
  const periodo = `${NOMES_MESES[Number(mes)] ?? mes}/${rotuloAno(Number(ano))}`;

  return (
    <form className="form" onSubmit={submeter} noValidate>
      <h2 className="form__titulo" id={tituloId}>
        <Icone nome={editando ? "editar" : "adicionar"} tamanho={19} />{" "}
        {editando ? "Editar venda" : "Adicionar venda"}
      </h2>

      <div className="form__campos">
        <div className="form__campo">
          <label htmlFor={idDe("mes")}>Mês</label>
          <select
            id={idDe("mes")}
            value={mes}
            onChange={(e) => setMes(Number(e.target.value))}
            onBlur={() => marcarTocado("mes")}
            aria-invalid={Boolean(erroDe("mes"))}
            aria-describedby={erroDe("mes") ? idErro("mes") : undefined}
          >
            {MESES.map((m) => (
              <option key={m} value={m}>
                {NOMES_MESES[m]}
              </option>
            ))}
          </select>
          {erroDe("mes") && (
            <span id={idErro("mes")} className="form__erro" role="alert">
              {erroDe("mes")}
            </span>
          )}
        </div>

        <div className="form__campo">
          <label htmlFor={idDe("ano")}>Ano</label>
          <input
            id={idDe("ano")}
            type="number"
            value={ano}
            min={L_ANO.min}
            max={L_ANO.max}
            onChange={(e) => setAno(e.target.value)}
            onBlur={() => marcarTocado("ano")}
            aria-invalid={Boolean(erroDe("ano"))}
            aria-describedby={erroDe("ano") ? idErro("ano") : undefined}
          />
          {erroDe("ano") && (
            <span id={idErro("ano")} className="form__erro" role="alert">
              {erroDe("ano")}
            </span>
          )}
        </div>

        <div className="form__campo">
          <label htmlFor={idDe("valorVendido")}>Valor vendido (R$)</label>
          <CampoMoeda
            id={idDe("valorVendido")}
            ref={valorRef}
            valor={valorVendido}
            onChange={setValorVendido}
            placeholder="0,00"
            onBlur={() => marcarTocado("valorVendido")}
            aria-invalid={Boolean(erroDe("valorVendido"))}
            aria-describedby={
              erroDe("valorVendido") ? idErro("valorVendido") : undefined
            }
          />
          {erroDe("valorVendido") && (
            <span id={idErro("valorVendido")} className="form__erro" role="alert">
              {erroDe("valorVendido")}
            </span>
          )}
        </div>
      </div>

      {existentes.length > 0 && (
        <p className="form__aviso" role="status">
          <Icone nome="info" tamanho={16} />{" "}
          {existentes.length === 1 ? (
            <>
              Já existe um lançamento para <strong>{periodo}</strong> (
              {formatarReal(totalExistente)}). Este será somado ao total do mês.
            </>
          ) : (
            <>
              Já existem <strong>{existentes.length} lançamentos</strong> para{" "}
              {periodo} ({formatarReal(totalExistente)} no total). Este será
              somado a eles.
            </>
          )}
          {onEditarExistente && existentes.length === 1 && (
            <>
              {" "}
              <button
                className="btn-link"
                type="button"
                onClick={() => onEditarExistente(existentes[0])}
              >
                Editar o existente
              </button>
            </>
          )}
        </p>
      )}

      <div className="form__acoes">
        <button
          className="btn btn--primaria"
          type="submit"
          disabled={salvando || invalido}
        >
          {salvando
            ? "Salvando…"
            : editando
              ? "Salvar alterações"
              : "Adicionar"}
        </button>
        {!editando && (
          <button
            className="btn"
            type="button"
            onClick={salvarEContinuar}
            disabled={salvando || invalido}
          >
            Salvar e adicionar outro
          </button>
        )}
        {onCancelar && (
          <button
            className="btn"
            type="button"
            onClick={onCancelar}
            disabled={salvando}
          >
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
};

export default VendaForm;
