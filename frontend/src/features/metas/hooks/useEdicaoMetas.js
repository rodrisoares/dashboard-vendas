import { useCallback, useEffect, useMemo, useState } from "react";
import { useToast } from "@/context/toast";
import { useMetasAno } from "@/features/metas/hooks/useMetasAno";
import { useMetasMutations } from "@/features/metas/hooks/useMetasMutations";
import {
  formatarEntradaMoeda,
  formatarReal,
  parseMoeda,
} from "@/features/vendas/utils/vendas";
import { emCentavos, somarReais } from "@/lib/dinheiro";

/**
 * Metas do ano em tela no dashboard: leitura, edição da anual no próprio card e
 * gravação das mensais, com os avisos de cada resultado.
 *
 * @returns {
 *   anual      meta anual salva (número) ou null
 *   emTela     a anual que os gráficos usam: a digitada, durante a edição
 *   mensais    Map<mes, valor>
 *   documentos Map<mes, meta>, para o editor de metas mensais
 *   edicao     estado e ações do card "% da Meta"
 *   salvarMensais(alteracoes) → { ok, campos }
 *   recarregar()
 * }
 */
export const useEdicaoMetas = (ano) => {
  const { mostrarToast } = useToast();
  // Metas persistidas do ano selecionado (anual + mensais). `metaInput` é o
  // valor editável (string) do campo anual; espelha o servidor e é confirmado
  // ao sair do campo (blur/Enter), quando persistimos via mutação.
  const metasAno = useMetasAno(ano);
  const { salvarMetaAnual, salvarMetasMensais, salvando: salvandoMeta } =
    useMetasMutations();
  const [metaInput, setMetaInput] = useState("");
  const [editandoMeta, setEditandoMeta] = useState(false);

  // Valor salvo da meta anual, como número (null = sem meta).
  const metaSalva = metasAno.anual?.valor ?? null;

  // Sai do modo de edição e volta o campo para o que está salvo.
  const descartarEdicaoMeta = useCallback(() => {
    setMetaInput(metaSalva == null ? "" : formatarEntradaMoeda(metaSalva));
    setEditandoMeta(false);
  }, [metaSalva]);

  // Trocar de ano (ou receber um valor novo do servidor) recarrega o campo.
  useEffect(() => {
    descartarEdicaoMeta();
  }, [descartarEdicaoMeta, ano]);

  const comitarMeta = async () => {
    const digitada = parseMoeda(metaInput);
    // Só vazio ou zero removem a meta; o que não se lê como valor é recusado.
    if (metaInput.trim() !== "" && (digitada == null || digitada < 0)) {
      mostrarToast("Informe um valor válido para a meta.", {
        tipo: "erro",
        duracao: 5000,
      });
      return;
    }
    const desejada = digitada > 0 ? digitada : null;

    // Sem mudança em relação ao que já está salvo: não faz nada. A comparação
    // é numérica porque "45000", "45.000,00" e "45000,00" são a mesma meta.
    if (desejada === metaSalva) {
      descartarEdicaoMeta();
      return;
    }
    setEditandoMeta(false);

    const r = await salvarMetaAnual(ano, desejada, metasAno.anual);
    if (!r.ok) {
      mostrarToast(r.erro || "Não foi possível salvar a meta.", {
        tipo: "erro",
        duracao: 5000,
      });
      descartarEdicaoMeta();
      return;
    }
    if (r.vazio) return;
    if (r.removida) {
      mostrarToast("Meta removida.");
      return;
    }
    // As mensais não acompanham a anual sozinhas: avisa quando deixam de bater.
    const somaMensais = somarReais([...mapaMetasMensais.values()]);
    const difere =
      somaMensais > 0 &&
      emCentavos(somaMensais) !== emCentavos(desejada);
    if (difere) {
      mostrarToast(
        `Meta salva! A soma das metas mensais (${formatarReal(somaMensais)}) é diferente da anual.`,
        { tipo: "info", duracao: 6000 }
      );
    } else {
      mostrarToast("Meta salva!");
    }
  };

  // O que o card "% da Meta" precisa para virar um campo editável. Enquanto a
  // edição está aberta, o gráfico e a barra de progresso acompanham o que
  // está sendo digitado — o efeito da meta aparece antes de confirmar.
  const metaDigitada = parseMoeda(metaInput);
  const metaEmTela = editandoMeta
    ? metaDigitada != null && metaDigitada > 0
      ? metaDigitada
      : null
    : metaSalva;

  const edicaoMeta = useMemo(
    () => ({
      editando: editandoMeta,
      texto: metaInput,
      salvando: salvandoMeta,
      onTextoChange: setMetaInput,
      onAbrir: () => setEditandoMeta(true),
      onConfirmar: comitarMeta,
      onCancelar: descartarEdicaoMeta,
    }),
    // `comitarMeta` é recriada a cada render; incluí-la aqui anularia o memo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editandoMeta, metaInput, salvandoMeta, descartarEdicaoMeta]
  );

  // Map<mes, valor> das metas mensais, para a linha de alvo e as colunas da
  // tabela (o view-model não precisa conhecer o formato do documento de meta).
  const mapaMetasMensais = useMemo(
    () => new Map([...metasAno.mensais].map(([mes, m]) => [mes, m.valor])),
    [metasAno.mensais]
  );

  const salvarMensais = async (alteracoes) => {
    const r = await salvarMetasMensais(alteracoes);
    if (r.ok) {
      mostrarToast(
        r.vazio ? "Nenhuma alteração nas metas." : "Metas mensais salvas!"
      );
    } else {
      mostrarToast(r.erro || "Não foi possível salvar as metas.", {
        tipo: "erro",
        duracao: 5000,
      });
    }
    return r;
  };

  return {
    anual: metaSalva,
    emTela: metaEmTela,
    mensais: mapaMetasMensais,
    documentos: metasAno.mensais,
    edicao: edicaoMeta,
    salvando: salvandoMeta,
    salvarMensais,
    recarregar: metasAno.recarregar,
  };
};
