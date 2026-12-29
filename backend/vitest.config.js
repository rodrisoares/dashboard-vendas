import { defineConfig } from "vitest/config";

// Ambiente de testes da API: roda em Node e sobe um MongoDB em memória
// (via setup) antes de cada suíte, isolando os testes do banco real.
export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    setupFiles: ["./src/test/setup.js"],
    // O download do binário do mongodb-memory-server na 1ª execução pode
    // demorar; damos folga no timeout dos hooks.
    hookTimeout: 120000,
  },
});
