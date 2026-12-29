import { useEffect, useId, useRef } from "react";
import { ModalTituloContext } from "@/components/modalTitulo";
import Icone from "@/components/Icone";

const SELETOR_FOCAVEIS =
  'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])';

/**
 * Modal acessível: overlay escurecido + card central. Fecha ao clicar fora,
 * pressionar Esc ou no botão ×. Trava a rolagem do fundo, prende o foco
 * dentro do modal (focus trap) enquanto aberto e devolve o foco ao elemento
 * anterior ao fechar.
 *
 * Não recebe título: quem nomeia o diálogo é o próprio conteúdo, pelo <h2>
 * que ele já renderiza (ver components/modalTitulo.js). Assim o nome anunciado
 * pelo leitor de tela é exatamente o texto que está na tela.
 */
const Modal = ({ aberto, onFechar, children }) => {
  const modalRef = useRef(null);
  const focoAnteriorRef = useRef(null);
  const pressionouForaRef = useRef(false);
  const tituloId = useId();

  // O efeito abaixo move o foco, então só pode rodar ao abrir e ao fechar.
  // `onFechar` costuma ser uma função nova a cada render do pai; lida por ref,
  // ela não reinicia o efeito nem tira o foco do campo em edição.
  const onFecharRef = useRef(onFechar);
  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    if (!aberto) return;

    // Guarda quem tinha o foco para devolver ao fechar
    focoAnteriorRef.current = document.activeElement;

    const el = modalRef.current;
    const focaveis = () =>
      el ? Array.from(el.querySelectorAll(SELETOR_FOCAVEIS)) : [];

    // Move o foco para dentro do modal
    (focaveis()[0] ?? el)?.focus();

    const aoTeclar = (e) => {
      if (e.key === "Escape") {
        onFecharRef.current();
        return;
      }
      if (e.key !== "Tab") return;

      const itens = focaveis();
      if (itens.length === 0) {
        e.preventDefault();
        return;
      }
      const primeiro = itens[0];
      const ultimo = itens[itens.length - 1];

      // Circula o Tab dentro do modal
      if (e.shiftKey && document.activeElement === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    };

    document.addEventListener("keydown", aoTeclar);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", aoTeclar);
      document.body.style.overflow = "";
      focoAnteriorRef.current?.focus?.();
    };
  }, [aberto]);

  if (!aberto) return null;

  return (
    <div
      className="modal__overlay"
      onMouseDown={(e) => {
        pressionouForaRef.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        // Selecionar um texto arrastando até fora do modal também gera um clique
        // aqui; só fecha quando o botão foi pressionado do lado de fora.
        if (e.target === e.currentTarget && pressionouForaRef.current) onFechar();
      }}
    >
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        ref={modalRef}
        tabIndex={-1}
      >
        <button
          className="modal__fechar"
          type="button"
          onClick={onFechar}
          aria-label="Fechar"
        >
          <Icone nome="fechar" tamanho={16} />
        </button>
        <ModalTituloContext.Provider value={tituloId}>
          {children}
        </ModalTituloContext.Provider>
      </div>
    </div>
  );
};

export default Modal;
