import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CARDS_DASHBOARD,
  CONFIG_PADRAO,
  STORAGE,
  tipoValidoOu,
} from "@/config/constants";
import { DashboardConfigContext } from "@/context/dashboardConfig";

const IDS_VALIDOS = CARDS_DASHBOARD.map((c) => c.id);

// Ordem padrão de quando melhor e pior mês eram dois cards.
const ORDEM_ANTIGA = [
  "total", "media", "melhorMes", "piorMes", "variacao", "meta", "projecao",
];

// Converte preferências salvas antes da união de melhor e pior mês: quem nunca
// mexeu na ordem recebe a nova; quem mexeu mantém a sua, com o card unido no
// lugar do "melhor mês".
const migrar = (salvo) => {
  const ordem = Array.isArray(salvo.ordemCards) ? salvo.ordemCards : [];
  if (!ordem.includes("melhorMes")) return salvo;

  const ocultos = Array.isArray(salvo.cardsOcultos) ? salvo.cardsOcultos : [];
  const ambosOcultos =
    ocultos.includes("melhorMes") && ocultos.includes("piorMes");
  return {
    ...salvo,
    ordemCards:
      ordem.join() === ORDEM_ANTIGA.join()
        ? CONFIG_PADRAO.ordemCards
        : ordem.map((id) => (id === "melhorMes" ? "extremos" : id)),
    cardsOcultos: ambosOcultos ? [...ocultos, "extremos"] : ocultos,
  };
};

// Lê a config salva e a "sanitiza" contra a lista atual de cards: ignora ids
// desconhecidos (ex.: cards removidos numa versão nova) e garante que todos os
// cards existentes apareçam na ordem, mesmo os que forem adicionados depois.
const lerConfigSalva = () => {
  let salvo = {};
  try {
    salvo = JSON.parse(localStorage.getItem(STORAGE.config)) || {};
  } catch {
    salvo = {};
  }
  salvo = migrar(salvo);

  const ordemSalva = Array.isArray(salvo.ordemCards) ? salvo.ordemCards : [];
  const ordemCards = [
    ...ordemSalva.filter((id) => IDS_VALIDOS.includes(id)),
    ...IDS_VALIDOS.filter((id) => !ordemSalva.includes(id)),
  ];

  const cardsOcultos = Array.isArray(salvo.cardsOcultos)
    ? salvo.cardsOcultos.filter((id) => IDS_VALIDOS.includes(id))
    : [];

  const graficoPadrao = tipoValidoOu(
    salvo.graficoPadrao,
    CONFIG_PADRAO.graficoPadrao
  );

  return { ordemCards, cardsOcultos, graficoPadrao };
};

/**
 * Fornece as preferências do dashboard (ordem e visibilidade dos cards e tipo
 * de gráfico padrão) para a árvore, persistindo cada mudança no localStorage.
 */
export function DashboardConfigProvider({ children }) {
  const [config, setConfig] = useState(lerConfigSalva);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE.config, JSON.stringify(config));
    } catch {
      // localStorage indisponível ou cheio (modo privado, cota estourada).
      // A preferência vale só para esta sessão — não é motivo para derrubar
      // o dashboard inteiro, que é o que uma exceção aqui causaria.
    }
  }, [config]);

  // Alterna a visibilidade de um card
  const alternarCard = useCallback((id) => {
    setConfig((atual) => {
      const oculto = atual.cardsOcultos.includes(id);
      return {
        ...atual,
        cardsOcultos: oculto
          ? atual.cardsOcultos.filter((x) => x !== id)
          : [...atual.cardsOcultos, id],
      };
    });
  }, []);

  // Move um card uma posição para cima (-1) ou para baixo (+1)
  const moverCard = useCallback((id, direcao) => {
    setConfig((atual) => {
      const ordem = [...atual.ordemCards];
      const de = ordem.indexOf(id);
      const para = de + direcao;
      if (de < 0 || para < 0 || para >= ordem.length) return atual;
      [ordem[de], ordem[para]] = [ordem[para], ordem[de]];
      return { ...atual, ordemCards: ordem };
    });
  }, []);

  const definirGraficoPadrao = useCallback((graficoPadrao) => {
    setConfig((atual) => ({ ...atual, graficoPadrao }));
  }, []);

  const restaurarPadrao = useCallback(() => {
    setConfig({ ...CONFIG_PADRAO });
  }, []);

  const valor = useMemo(
    () => ({
      config,
      alternarCard,
      moverCard,
      definirGraficoPadrao,
      restaurarPadrao,
    }),
    [config, alternarCard, moverCard, definirGraficoPadrao, restaurarPadrao]
  );

  return (
    <DashboardConfigContext.Provider value={valor}>
      {children}
    </DashboardConfigContext.Provider>
  );
}
