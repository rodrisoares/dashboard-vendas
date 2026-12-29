import { Suspense, lazy } from "react";
import { NavLink, Route, Routes } from "react-router-dom";
import Icone from "@/components/Icone";
import PaginaNaoEncontrada from "@/components/PaginaNaoEncontrada";
import { useTema } from "@/context/theme";

// Cada rota vira um chunk próprio: abrir o dashboard não baixa o código da
// tela de gerenciamento, e vice-versa.
const Dashboard = lazy(() => import("@/features/vendas/pages/Dashboard"));
const GerenciarVendas = lazy(
  () => import("@/features/vendas/pages/GerenciarVendas")
);

/**
 * Casca da aplicação: cabeçalho com navegação e alternância de tema, e as
 * rotas. Os provedores globais (React Query, tema, toasts) ficam em main.jsx.
 */
function App() {
  const { dark, alternarTema } = useTema();

  return (
    <div className="app">
      <header className="topo">
        <div>
          <h1 className="topo__titulo">Dashboard de Vendas</h1>
          <p className="topo__subtitulo">
            Acompanhamento das vendas mensais em tempo real
          </p>
        </div>
        <div className="topo__acoes">
          <nav className="nav" aria-label="Navegação principal">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `nav__link ${isActive ? "nav__link--ativo" : ""}`
              }
            >
              <Icone nome="dashboard" tamanho={16} /> Dashboard
            </NavLink>
            <NavLink
              to="/gerenciar"
              className={({ isActive }) =>
                `nav__link ${isActive ? "nav__link--ativo" : ""}`
              }
            >
              <Icone nome="gerenciar" tamanho={16} /> Gerenciar vendas
            </NavLink>
          </nav>
          <button
            className="btn btn--tema"
            type="button"
            onClick={alternarTema}
            aria-label={dark ? "Ativar tema claro" : "Ativar tema escuro"}
            title={dark ? "Tema claro" : "Tema escuro"}
          >
            {/* Mostra o ícone do tema que será ativado ao clicar */}
            <Icone nome={dark ? "claro" : "escuro"} tamanho={18} />
          </button>
        </div>
      </header>

      <Suspense
        fallback={
          <p className="estado" role="status">
            Carregando…
          </p>
        }
      >
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/gerenciar" element={<GerenciarVendas />} />
          <Route path="*" element={<PaginaNaoEncontrada />} />
        </Routes>
      </Suspense>

      <footer className="rodape">Fonte: API de Vendas</footer>
    </div>
  );
}

export default App;
