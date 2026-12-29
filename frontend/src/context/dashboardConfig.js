import { createContext, useContext } from "react";

// Contexto das preferências do dashboard (ordem/visibilidade dos cards e
// gráfico padrão). O provider fica em DashboardConfigProvider.jsx.
export const DashboardConfigContext = createContext(null);

/** Acessa a configuração do dashboard e as ações para alterá-la. */
export const useDashboardConfig = () => {
  const ctx = useContext(DashboardConfigContext);
  if (!ctx) {
    throw new Error(
      "useDashboardConfig precisa estar dentro de <DashboardConfigProvider>."
    );
  }
  return ctx;
};
