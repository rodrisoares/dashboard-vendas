import { describe, it, expect, afterEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { DashboardConfigProvider } from "./DashboardConfigProvider";
import { useDashboardConfig } from "./dashboardConfig";
import { CONFIG_PADRAO, STORAGE } from "@/config/constants";

const lerCom = (salvo) => {
  localStorage.setItem(STORAGE.config, JSON.stringify(salvo));
  return renderHook(() => useDashboardConfig(), { wrapper: DashboardConfigProvider })
    .result.current.config;
};

afterEach(() => localStorage.clear());

describe("DashboardConfigProvider — preferências antigas", () => {
  it("troca a ordem padrão antiga pela nova", () => {
    const config = lerCom({
      ordemCards: ["total", "media", "melhorMes", "piorMes", "variacao", "meta", "projecao"],
    });
    expect(config.ordemCards).toEqual(CONFIG_PADRAO.ordemCards);
  });

  it("preserva uma ordem personalizada, com o card unido", () => {
    const config = lerCom({
      ordemCards: ["melhorMes", "total", "piorMes", "media", "variacao", "meta", "projecao"],
      cardsOcultos: ["piorMes"],
    });
    expect(config.ordemCards).toEqual([
      "extremos", "total", "media", "variacao", "meta", "projecao",
    ]);
    // Só um dos dois estava oculto: o card unido continua visível.
    expect(config.cardsOcultos).toEqual([]);
  });

  it("mantém oculto quando os dois estavam ocultos", () => {
    const config = lerCom({
      ordemCards: ["total", "melhorMes", "piorMes"],
      cardsOcultos: ["melhorMes", "piorMes"],
    });
    expect(config.cardsOcultos).toEqual(["extremos"]);
  });
});
