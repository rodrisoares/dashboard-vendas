import { useEffect, useRef, useState } from "react";
import Icone from "@/components/Icone";

/**
 * Menu de ações secundárias (o "⋯"). Existe para tirar da toolbar o que não
 * é usado a toda hora: com contexto, período (três selects) e três botões na
 * mesma linha, por volta de 900px de largura tudo ficava espremido.
 *
 * Fecha ao clicar fora, ao pressionar Esc e ao escolher uma ação; devolve o
 * foco ao botão para quem navega por teclado não se perder no documento.
 *
 * @param acoes [{ id, rotulo, icone, onSelecionar }]
 */
const MenuAcoes = ({ acoes, rotulo = "Mais ações" }) => {
  const [aberto, setAberto] = useState(false);
  const containerRef = useRef(null);
  const botaoRef = useRef(null);

  useEffect(() => {
    if (!aberto) return;

    const aoClicarFora = (evento) => {
      if (!containerRef.current?.contains(evento.target)) setAberto(false);
    };
    const aoTeclar = (evento) => {
      if (evento.key !== "Escape") return;
      setAberto(false);
      botaoRef.current?.focus();
    };

    document.addEventListener("mousedown", aoClicarFora);
    document.addEventListener("keydown", aoTeclar);
    return () => {
      document.removeEventListener("mousedown", aoClicarFora);
      document.removeEventListener("keydown", aoTeclar);
    };
  }, [aberto]);

  const selecionar = (acao) => {
    setAberto(false);
    acao.onSelecionar();
  };

  return (
    <div className="menu" ref={containerRef}>
      <button
        ref={botaoRef}
        type="button"
        className={`btn btn--icone-so ${aberto ? "btn--ativo" : ""}`}
        onClick={() => setAberto((a) => !a)}
        aria-haspopup="menu"
        aria-expanded={aberto}
        title={rotulo}
      >
        <Icone nome="mais" tamanho={18} rotulo={rotulo} />
      </button>

      {aberto && (
        <div className="menu__lista" role="menu">
          {acoes.map((acao) => (
            <button
              key={acao.id}
              type="button"
              role="menuitem"
              className="menu__item"
              onClick={() => selecionar(acao)}
            >
              <Icone nome={acao.icone} tamanho={16} />
              {acao.rotulo}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default MenuAcoes;
