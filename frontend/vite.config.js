/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Importações absolutas a partir de src: "@/features/..."
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Configuração dos testes (Vitest + Testing Library)
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: false,
    // O pool padrão ("forks") não consegue subir workers neste ambiente
    // Windows — todos os arquivos falham com "Timeout waiting for worker to
    // respond", antes mesmo de rodar qualquer teste. Com threads funciona.
    pool: 'threads',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{js,jsx}'],
      exclude: [
        'src/main.jsx', // só monta a árvore
        'src/test/**', // utilitários de teste
        '**/*.test.{js,jsx}',
      ],
    },
  },
})
