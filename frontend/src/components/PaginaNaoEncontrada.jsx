import { Link } from "react-router-dom";
import Icone from "@/components/Icone";

/** Conteúdo das rotas que não existem: diz o que houve e oferece uma saída. */
const PaginaNaoEncontrada = () => (
  <section className="falha">
    <h2 className="falha__titulo">Página não encontrada</h2>
    <p className="falha__texto">
      O endereço pode ter mudado ou ter sido digitado errado.
    </p>
    <div className="falha__acoes">
      <Link className="btn btn--primaria" to="/">
        <Icone nome="dashboard" tamanho={16} /> Ir para o dashboard
      </Link>
    </div>
  </section>
);

export default PaginaNaoEncontrada;
