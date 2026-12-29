import Icone from "@/components/Icone";

// Nome do ícone por tipo de toast (ver components/Icone.jsx)
const ICONES = { sucesso: "sucesso", erro: "erro", info: "info" };

const Toast = ({ toast, onFechar }) => (
  <div className={`toast toast--${toast.tipo}`}>
    <span className="toast__icone">
      <Icone nome={ICONES[toast.tipo] ?? ICONES.info} tamanho={18} />
    </span>
    <span className="toast__msg">{toast.mensagem}</span>
    {toast.acao && (
      <button
        className="toast__acao"
        type="button"
        onClick={() => onFechar(toast.id, { executarAcao: true })}
      >
        {toast.acao.rotulo}
      </button>
    )}
    <button
      className="toast__fechar"
      type="button"
      aria-label="Fechar notificação"
      onClick={() => onFechar(toast.id)}
    >
      <Icone nome="fechar" tamanho={14} />
    </button>
  </div>
);

/**
 * Pilha de toasts, dividida em duas regiões vivas por urgência:
 *
 * - erros em `role="alert"` (assertivo): interrompem o leitor de tela, porque
 *   comunicam que a ação do usuário NÃO aconteceu;
 * - sucesso e informação em `role="status"` (polido): esperam a fala atual
 *   terminar, já que são confirmações do que o usuário acabou de fazer.
 *
 * Antes o container inteiro era `aria-live="polite"` e cada toast trazia
 * `role="alert"` — dois níveis de urgência conflitantes no mesmo conteúdo, com
 * resultado dependente do leitor de tela.
 *
 * As duas regiões ficam sempre montadas, mesmo vazias: leitores de tela só
 * anunciam de forma confiável o conteúdo inserido numa região que já existia
 * no DOM.
 */
const ToastContainer = ({ toasts, onFechar }) => {
  const erros = toasts.filter((t) => t.tipo === "erro");
  const demais = toasts.filter((t) => t.tipo !== "erro");

  return (
    <div className="toasts">
      <div role="alert" aria-live="assertive" className="toasts__grupo">
        {erros.map((t) => (
          <Toast key={t.id} toast={t} onFechar={onFechar} />
        ))}
      </div>
      <div role="status" aria-live="polite" className="toasts__grupo">
        {demais.map((t) => (
          <Toast key={t.id} toast={t} onFechar={onFechar} />
        ))}
      </div>
    </div>
  );
};

export default ToastContainer;
