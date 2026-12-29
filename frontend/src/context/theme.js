import { createContext, useContext } from "react";

// Contexto de tema (claro/escuro). O provider fica em ThemeProvider.jsx.
export const ThemeContext = createContext(null);

/** Acessa o tema atual e a ação de alternar. */
export const useTema = () => {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTema precisa estar dentro de <ThemeProvider>.");
  return ctx;
};
