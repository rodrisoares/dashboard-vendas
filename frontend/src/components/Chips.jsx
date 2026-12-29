import Icone from "@/components/Icone";

/**
 * Linha de chips com os filtros em vigor. O ✕ só aparece nos que têm
 * `onRemover`.
 *
 * @param chips [{ id, texto, onRemover?, rotuloRemover? }]
 */
const Chips = ({ chips }) => (
  <div className="chips-filtro" role="group" aria-label="Filtros aplicados">
    {chips.map((chip) => (
      <span className="chip-filtro" key={chip.id}>
        {chip.texto}
        {chip.onRemover && (
          <button
            type="button"
            className="chip-filtro__remover"
            onClick={chip.onRemover}
            title={chip.rotuloRemover}
          >
            <Icone nome="fechar" tamanho={13} rotulo={chip.rotuloRemover} />
          </button>
        )}
      </span>
    ))}
  </div>
);

export default Chips;
