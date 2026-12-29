import { Component } from "react";

/**
 * Captura erros de renderização de toda a árvore e mostra uma tela de falha
 * em vez da página em branco que o React entrega quando um componente lança.
 *
 * Fica FORA dos provedores (React Query, tema, toasts) de propósito: se o erro
 * vier de um deles, o fallback ainda precisa conseguir renderizar. Por isso ele
 * não usa nada do app — só HTML, estilo embutido e `window.location`.
 *
 * Precisa ser classe: continua não havendo equivalente em hooks para
 * getDerivedStateFromError/componentDidCatch.
 */
export class ErrorBoundary extends Component {
  state = { erro: null };

  static getDerivedStateFromError(erro) {
    return { erro };
  }

  componentDidCatch(erro, info) {
    // Em produção isto iria para um serviço de monitoramento (Sentry e afins).
    console.error("Erro não tratado na renderização:", erro, info);
  }

  recarregar = () => window.location.reload();

  voltarAoInicio = () => {
    // Um filtro inválido na URL é uma causa provável de quebra na renderização;
    // voltar à raiz limpa a query string junto.
    window.location.href = "/";
  };

  render() {
    const { erro } = this.state;
    if (!erro) return this.props.children;

    return (
      <div className="falha" role="alert">
        <h1 className="falha__titulo">
          Algo deu errado
        </h1>
        <p className="falha__texto">
          A tela não pôde ser exibida. Seus dados não foram afetados — o erro
          aconteceu só na exibição.
        </p>
        <div className="falha__acoes">
          <button className="btn btn--primaria" type="button" onClick={this.recarregar}>
            Recarregar a página
          </button>
          <button className="btn" type="button" onClick={this.voltarAoInicio}>
            Voltar ao início
          </button>
        </div>
        <details className="falha__detalhe">
          <summary>Detalhes técnicos</summary>
          <pre className="falha__pilha">{erro?.stack ?? String(erro)}</pre>
        </details>
      </div>
    );
  }
}

export default ErrorBoundary;
