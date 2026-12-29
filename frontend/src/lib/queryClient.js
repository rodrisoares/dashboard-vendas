import { QueryClient } from "@tanstack/react-query";

/**
 * Cliente do React Query com padrões sensatos para o app: sem refetch ao
 * focar a janela, cache "fresco" por alguns segundos e apenas 1 retry.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 10_000,
    },
  },
});
