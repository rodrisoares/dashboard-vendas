import { montarAtalhos } from "@/features/vendas/utils/atalhos";

/**
 * Botões de período do dashboard (ver utils/atalhos.js).
 *
 * @param f        filtros (useFiltrosVendas)
 * @param periodos [{ ano, meses }] com lançamento
 */
const AtalhosPeriodo = ({ f, periodos }) => {
  const atalhos = montarAtalhos({
    periodos,
    ano: f.ano,
    mesDe: f.mesDe,
    mesAte: f.mesAte,
  });

  const aplicar = (atalho) => {
    // Trocar de ano já abre todos os meses dele (ver useFiltrosVendas).
    if (atalho.ano !== f.ano) {
      f.setAno(atalho.ano);
      return;
    }
    f.setMesInicial(atalho.de);
    f.setMesFinal(atalho.ate);
  };

  return (
    <div className="atalhos" role="group" aria-label="Atalhos de período">
      {atalhos.map((atalho) => (
        <button
          key={atalho.id}
          type="button"
          className={`chip chip--pequeno ${atalho.ativo ? "chip--ativo" : ""}`}
          onClick={() => aplicar(atalho)}
          disabled={!atalho.disponivel}
          aria-pressed={atalho.ativo}
          title={atalho.dica}
        >
          {atalho.rotulo}
        </button>
      ))}
    </div>
  );
};

export default AtalhosPeriodo;
