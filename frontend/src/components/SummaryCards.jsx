import Icone from "@/components/Icone";
import Sparkline from "@/components/Sparkline";
import CampoMoeda from "@/components/CampoMoeda";
import { formatarPercentual } from "@/features/vendas/utils/vendas";

// Selo de tendência de um card: seta ▲/▼ e variação % em relação ao período
// anterior (ano-a-ano), com cor conforme o sinal.
const CardDelta = ({ delta }) => {
  if (!delta || delta.valor == null) return null;
  const { valor, referencia } = delta;
  const classe = valor > 0 ? "texto-alta" : valor < 0 ? "texto-baixa" : "texto-suave";
  const nome = valor > 0 ? "alta" : valor < 0 ? "baixa" : "estavel";
  return (
    <p className={`card__delta ${classe}`}>
      <Icone nome={nome} tamanho={14} />
      {formatarPercentual(Math.abs(valor))}
      {referencia && <span className="card__delta-ref"> {referencia}</span>}
    </p>
  );
};

// Mini barra de progresso exibida em cards de meta (atingido vs. meta).
// A largura satura em 100%; o percentual textual (no valor do card) pode passar.
const CardProgresso = ({ progresso }) => {
  if (!progresso) return null;
  const { percentual, atingida } = progresso;
  const largura = Math.min(100, Math.max(0, percentual));
  return (
    <div
      className="card__barra"
      role="progressbar"
      aria-valuenow={Math.round(percentual)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`card__barra-fill ${atingida ? "card__barra-fill--ok" : ""}`}
        style={{ width: `${largura}%` }}
      />
    </div>
  );
};

/**
 * Valor do card de meta, editável no próprio lugar onde o resultado aparece.
 * Sem meta definida, o card mostra um convite para defini-la — antes o card
 * simplesmente não existia, e o campo ficava escondido em "Mais filtros",
 * justamente longe de quem ainda não tinha meta nenhuma.
 */
const CardMetaEditavel = ({ edicao }) => {
  const { editando, texto, onTextoChange, onAbrir, onConfirmar, onCancelar, salvando } =
    edicao;

  if (!editando) {
    return (
      <button
        type="button"
        className="card__editar"
        onClick={onAbrir}
        title="Definir a meta anual"
      >
        {edicao.valorExibido ?? "Definir meta"}
        <Icone nome="editar" tamanho={13} className="card__editar-icone" />
      </button>
    );
  }

  const aoTeclar = (evento) => {
    if (evento.key === "Enter") {
      evento.preventDefault();
      onConfirmar();
    } else if (evento.key === "Escape") {
      evento.preventDefault();
      onCancelar();
    }
  };

  return (
    <div className="card__edicao">
      <CampoMoeda
        className="card__campo"
        valor={texto}
        onChange={onTextoChange}
        onKeyDown={aoTeclar}
        disabled={salvando}
        placeholder="0,00"
        aria-label="Meta anual (R$)"
        autoFocus
      />
      <button
        type="button"
        className="btn-icone"
        onClick={onConfirmar}
        disabled={salvando}
        title="Salvar meta"
      >
        <Icone nome="confirmar" tamanho={16} rotulo="Salvar meta" />
      </button>
      <button
        type="button"
        className="btn-icone"
        onClick={onCancelar}
        disabled={salvando}
        title="Cancelar"
      >
        <Icone nome="fechar" tamanho={16} rotulo="Cancelar" />
      </button>
    </div>
  );
};

// Várias linhas no lugar do valor único (ex.: melhor e pior mês).
const CardLinhas = ({ linhas }) => (
  <ul className="card__linhas">
    {linhas.map((linha) => (
      <li key={linha.rotulo}>
        <span className={linha.classe}>
          <Icone nome={linha.icone} tamanho={14} rotulo={linha.rotulo} />
        </span>
        {linha.texto}
      </li>
    ))}
  </ul>
);

const Card = ({ card }) => (
  <div className={`card ${card.heroi ? "card--heroi" : ""}`}>
    <span className="card__icone" aria-hidden="true">
      <Icone nome={card.icone} tamanho={card.heroi ? 24 : 20} />
    </span>
    <div className="card__corpo">
      <p className="card__titulo">{card.titulo}</p>

      {card.edicao ? (
        <CardMetaEditavel edicao={card.edicao} />
      ) : card.linhas ? (
        <CardLinhas linhas={card.linhas} />
      ) : (
        <p className={`card__valor ${card.classeValor ?? ""}`}>{card.valor}</p>
      )}

      <CardProgresso progresso={card.progresso} />
      {card.rodape && <p className="card__rodape">{card.rodape}</p>}
      <CardDelta delta={card.delta} />
      {card.serie && <Sparkline valores={card.serie} />}
    </div>
  </div>
);

/**
 * Cards de indicadores exibidos acima do gráfico.
 *
 * O primeiro card da lista é o "herói" e ocupa o dobro do espaço, assim como os
 * marcados com `destaque` (a meta). Sem hierarquia, todos os indicadores teriam
 * o mesmo peso visual.
 *
 * Recebe: { id, titulo, valor, icone, classeValor?, delta?, progresso?,
 * rodape?, serie?, edicao?, destaque?, linhas? }
 */
const SummaryCards = ({ cards }) => (
  <div className="cards">
    {cards.map((card, i) => (
      <Card key={card.id ?? card.titulo} card={{ ...card, heroi: i === 0 || card.destaque }} />
    ))}
  </div>
);

export default SummaryCards;
