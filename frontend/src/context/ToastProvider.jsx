import { useCallback, useEffect, useRef, useState } from "react";
import { ToastContext } from "@/context/toast";
import ToastContainer from "@/components/ToastContainer";

let idSeq = 0;

/**
 * Fornece as notificações (toasts) para toda a árvore e já renderiza a
 * pilha de toasts.
 *
 *   mostrarToast("Venda salva!");
 *   mostrarToast("Falhou.", { tipo: "erro", duracao: 5000 });
 *   mostrarToast("Venda excluída.", { acao: { rotulo: "Desfazer", onAcao } });
 *
 * Um toast com `acao` vira a janela de arrependimento de uma operação: quem o
 * dispara agenda o efeito real para quando ele expirar (`onExpirar`) e o
 * cancela se o usuário clicar na ação.
 *
 * Os timers ficam numa ref e são cancelados no fechamento manual e no unmount;
 * sem isso cada toast deixava um setTimeout pendente tentando atualizar estado
 * de um componente que já saiu.
 */
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  // Guarda os callbacks fora do estado: eles não influenciam a renderização e
  // precisam ser alcançáveis pelo timer mesmo depois do toast sair da lista.
  const callbacksRef = useRef(new Map());

  const encerrar = useCallback((id, { executarAcao = false } = {}) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }

    const callbacks = callbacksRef.current.get(id);
    callbacksRef.current.delete(id);

    setToasts((atuais) => atuais.filter((t) => t.id !== id));

    if (executarAcao) callbacks?.onAcao?.();
    else callbacks?.onExpirar?.();
  }, []);

  const mostrarToast = useCallback(
    (mensagem, opcoes = {}) => {
      const { tipo = "sucesso", duracao = 3000, acao, onExpirar } = opcoes;
      const id = ++idSeq;

      callbacksRef.current.set(id, { onAcao: acao?.onAcao, onExpirar });
      setToasts((atuais) => [
        ...atuais,
        { id, mensagem, tipo, acao: acao ? { rotulo: acao.rotulo } : null },
      ]);
      timersRef.current.set(
        id,
        setTimeout(() => encerrar(id), duracao)
      );

      return id;
    },
    [encerrar]
  );

  // Ao desmontar, cancela os timers pendentes e executa o efeito adiado de
  // cada um: um toast de "Desfazer" que não foi desfeito representa uma ação
  // confirmada, que não pode se perder porque o usuário mudou de tela.
  useEffect(() => {
    const timers = timersRef.current;
    const callbacks = callbacksRef.current;
    return () => {
      timers.forEach(clearTimeout);
      timers.clear();
      callbacks.forEach(({ onExpirar }) => onExpirar?.());
      callbacks.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ mostrarToast, fecharToast: encerrar }}>
      {children}
      <ToastContainer toasts={toasts} onFechar={encerrar} />
    </ToastContext.Provider>
  );
}
