/**
 * Atalhos de período do dashboard. A tela mostra um ano por vez, então todos,
 * menos "Este ano", valem dentro do ano selecionado, e só alcançam meses com
 * lançamento.
 *
 * @returns [{ id, rotulo, dica, ano, de, ate, disponivel, ativo }]
 */
export const montarAtalhos = ({
  periodos,
  ano,
  mesDe,
  mesAte,
  hoje = new Date(),
}) => {
  const mesesDe = (a) => periodos.find((p) => p.ano === a)?.meses ?? [];
  const anoCorrente = hoje.getFullYear();
  const meses = mesesDe(ano);

  const criar = (id, rotulo, dica, anoAlvo, mesesAlvo) => {
    const de = mesesAlvo[0];
    const ate = mesesAlvo[mesesAlvo.length - 1];
    const disponivel = mesesAlvo.length > 0;
    return {
      id,
      rotulo,
      dica,
      ano: anoAlvo,
      de,
      ate,
      disponivel,
      ativo: disponivel && ano === anoAlvo && mesDe === de && mesAte === ate,
    };
  };

  return [
    criar("ano", "Este ano", `Todos os meses de ${anoCorrente}`, anoCorrente, mesesDe(anoCorrente)),
    criar("ultimos3", "Últimos 3 meses", "Os três últimos meses lançados no ano em tela", ano, meses.slice(-3)),
    criar("sem1", "1º semestre", "Janeiro a junho do ano em tela", ano, meses.filter((m) => m <= 6)),
    criar("sem2", "2º semestre", "Julho a dezembro do ano em tela", ano, meses.filter((m) => m > 6)),
  ];
};
