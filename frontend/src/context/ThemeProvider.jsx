import { useEffect, useState } from "react";
import { STORAGE } from "@/config/constants";
import { ThemeContext } from "@/context/theme";

/**
 * Fornece o tema (claro/escuro) para toda a árvore. Persiste a escolha no
 * localStorage e acompanha a preferência do sistema enquanto o usuário não
 * escolher manualmente.
 */
export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    const salvo = localStorage.getItem(STORAGE.tema);
    if (salvo === "dark" || salvo === "light") return salvo === "dark";
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
  });

  // Aplica o tema no <html> para o CSS reagir
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  // Acompanha mudanças do sistema enquanto não houver escolha manual
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const aoMudar = (e) => {
      if (!localStorage.getItem(STORAGE.tema)) setDark(e.matches);
    };
    mq.addEventListener("change", aoMudar);
    return () => mq.removeEventListener("change", aoMudar);
  }, []);

  const alternarTema = () =>
    setDark((d) => {
      const novo = !d;
      localStorage.setItem(STORAGE.tema, novo ? "dark" : "light");
      return novo;
    });

  return (
    <ThemeContext.Provider value={{ dark, alternarTema }}>
      {children}
    </ThemeContext.Provider>
  );
}
