import { describe, it, expect } from "vitest";
import { calcularProjecao, metaDoMes, metaDoPeriodo, situacaoDoMes } from "./indicadores";
import { SEM_ANO } from "./vendas";

const meses = (...totais) => totais.map((total, i) => ({ mes: i + 1, total }));
const ANTERIOR = meses(100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 300);
const em = (mes) => new Date(2026, mes - 1, 15);

describe("calcularProjecao", () => {
  it("projeta os meses restantes pela sazonalidade do ano anterior", () => {
    // Jan–Mar cresceu 50%; Abr–Nov (8 × 100) e Dez (300) crescem o mesmo.
    const r = calcularProjecao({
      ano: 2026,
      vendas: meses(150, 150, 150),
      vendasAnteriores: ANTERIOR,
      hoje: em(4),
    });
    expect(r.metodo).toBe("sazonal");
    expect(r.valor).toBeCloseTo(450 + 1100 * 1.5);
  });

  it("ignora o mês em andamento no cálculo do ritmo", () => {
    const projetar = (vendas) =>
      calcularProjecao({ ano: 2026, vendas, vendasAnteriores: ANTERIOR, hoje: em(4) }).valor;
    // Um abril parcial, ainda baixo, não derruba a projeção.
    expect(projetar(meses(150, 150, 150, 10))).toBeCloseTo(projetar(meses(150, 150, 150)));
  });

  it("usa o realizado quando o mês em andamento já passou da estimativa", () => {
    const r = calcularProjecao({
      ano: 2026,
      vendas: meses(100, 500),
      hoje: em(2),
    });
    // Jan 100 + Fev 500 (já vendido) + 10 meses na média de 100.
    expect(r).toEqual({ valor: 1600, metodo: "media" });
  });

  it("cai na média quando não há ano anterior", () => {
    const r = calcularProjecao({ ano: 2026, vendas: meses(100, 200), hoje: em(3) });
    expect(r).toEqual({ valor: 1800, metodo: "media" });
  });

  it("fica indisponível sem nenhum mês encerrado", () => {
    const r = calcularProjecao({ ano: 2026, vendas: meses(100), hoje: em(1) });
    expect(r).toEqual({ valor: null, metodo: "indisponivel" });
  });

  it("não projeta ano encerrado nem registros sem ano", () => {
    expect(calcularProjecao({ ano: 2025, vendas: ANTERIOR, hoje: em(4) })).toBeNull();
    expect(calcularProjecao({ ano: SEM_ANO, vendas: ANTERIOR, hoje: em(4) })).toBeNull();
  });
});

describe("metaDoMes", () => {
  it("prefere a meta mensal e cai para a anual dividida por 12", () => {
    const metasMensais = new Map([[1, 500]]);
    expect(metaDoMes({ mes: 1, metaAnual: 1200, metasMensais })).toBe(500);
    expect(metaDoMes({ mes: 2, metaAnual: 1200, metasMensais })).toBe(100);
    expect(metaDoMes({ mes: 2, metaAnual: null, metasMensais })).toBeNull();
  });
});

describe("situacaoDoMes", () => {
  const hoje = new Date(2026, 5, 10);
  const situacao = (over) =>
    situacaoDoMes({ ano: 2026, mes: 5, total: 90, meta: 100, hoje, ...over });

  it("compara o total com a meta", () => {
    expect(situacao()).toBe("abaixo");
    expect(situacao({ total: 100 })).toBe("atingida");
    expect(situacao({ meta: null })).toBeNull();
  });

  it("não cobra o mês em andamento nem os futuros", () => {
    expect(situacao({ mes: 6 })).toBeNull();
    expect(situacao({ ano: 2027, mes: 1 })).toBeNull();
    expect(situacao({ mes: 6, total: 100 })).toBe("atingida");
  });
});

describe("metaDoPeriodo", () => {
  it("divide a meta igualmente entre os meses", () => {
    expect(metaDoPeriodo({ metaAnual: 1200, metasMensais: null, de: 1, ate: 3 })).toBe(300);
  });

  it("segue o peso das metas mensais quando as doze existem", () => {
    const metasMensais = new Map(ANTERIOR.map((v) => [v.mes, v.total]));
    // Dezembro pesa 300 de 1400.
    expect(
      metaDoPeriodo({ metaAnual: 2800, metasMensais, de: 12, ate: 12 })
    ).toBeCloseTo(600);
  });

  it("ignora metas mensais incompletas", () => {
    const metasMensais = new Map([[1, 999]]);
    expect(metaDoPeriodo({ metaAnual: 1200, metasMensais, de: 1, ate: 1 })).toBe(100);
  });
});
