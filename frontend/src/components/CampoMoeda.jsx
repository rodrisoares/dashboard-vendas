import {
  formatarEntradaMoeda,
  parseMoeda,
} from "@/features/vendas/utils/vendas";

/**
 * Campo de valor em reais. Aceita digitação livre — "45000", "45000,50",
 * "45000.50", "45.000,50" — e formata para o padrão pt-BR ("45.000,00") ao
 * sair do campo. Digitar um total redondo continua sendo teclar "45000", que
 * é o caminho mais comum nestas telas.
 *
 * É `type="text"` e não `type="number"` porque um input numérico rejeita
 * vírgula e separador de milhar, forçando o usuário a digitar no formato
 * en-US ("1500.5") dentro de uma interface inteiramente em português.
 * `inputMode="decimal"` recupera o teclado numérico no celular.
 *
 * O valor trafega como string (o que está escrito no campo); quem consome
 * converte com `parseMoeda`.
 */
const CampoMoeda = ({ valor, onChange, onBlur, ...resto }) => {
  const aoSair = (evento) => {
    const numero = parseMoeda(valor);
    // Texto não interpretável fica como está, para a validação do formulário
    // poder apontar o erro em vez de o campo apagar o que a pessoa escreveu.
    if (numero != null) onChange(formatarEntradaMoeda(numero));
    onBlur?.(evento);
  };

  return (
    <input
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={valor}
      onChange={(evento) => onChange(evento.target.value)}
      onBlur={aoSair}
      {...resto}
    />
  );
};

export default CampoMoeda;
