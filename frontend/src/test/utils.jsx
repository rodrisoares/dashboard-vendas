import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@/context/ThemeProvider";
import { ToastProvider } from "@/context/ToastProvider";
import { DashboardConfigProvider } from "@/context/DashboardConfigProvider";

/**
 * render() com todos os provedores globais da aplicação. Cada chamada usa um
 * QueryClient novo (sem retry) para os testes ficarem isolados e rápidos.
 */
export function renderComProviders(ui, { rota = "/" } = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[rota]}>
        <ThemeProvider>
          <DashboardConfigProvider>
            <ToastProvider>{ui}</ToastProvider>
          </DashboardConfigProvider>
        </ThemeProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}
