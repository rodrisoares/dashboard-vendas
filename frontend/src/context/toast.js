import { createContext, useContext } from "react";

// Contexto de notificações (toasts). O provider fica em ToastProvider.jsx.
export const ToastContext = createContext(null);

/** Acessa `mostrarToast(mensagem, { tipo?, duracao?, acao?, onExpirar? })`. */
export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast precisa estar dentro de <ToastProvider>.");
  return ctx;
};
