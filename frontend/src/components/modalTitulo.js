import { createContext, useContext } from "react";

/**
 * Id do título do modal. O Modal gera o id, o conteúdo consome e o coloca no
 * seu próprio <h2> — assim `aria-labelledby` aponta para o texto que está na
 * tela, em vez de `aria-label` repetir o título numa segunda string, que pode
 * divergir da visível.
 *
 * Fica em arquivo próprio pela mesma razão de context/theme.js: um módulo que
 * exporta componente e hook juntos quebra o fast refresh do Vite.
 */
export const ModalTituloContext = createContext(null);

/**
 * Id a ser colocado no cabeçalho do conteúdo do modal.
 * Devolve `null` fora de um Modal — aí o `id={null}` simplesmente não
 * renderiza o atributo, e o componente segue utilizável solto (nos testes,
 * por exemplo).
 */
export const useModalTituloId = () => useContext(ModalTituloContext);
