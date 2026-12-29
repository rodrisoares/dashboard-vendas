/**
 * Mini gráfico de tendência para dentro de um card.
 *
 * É SVG desenhado à mão, de propósito: o Chart.js só é carregado quando um
 * gráfico de verdade entra em tela (import dinâmico), e usá-lo aqui traria a
 * biblioteca inteira de volta para o carregamento inicial — os cards aparecem
 * antes do gráfico. Uma polilinha não justifica 180 kB.
 *
 * Puramente decorativo: os mesmos números já estão no valor do card, no
 * gráfico principal e na tabela acessível, então fica escondido do leitor de
 * tela em vez de virar mais uma leitura redundante.
 */
const Sparkline = ({ valores = [], largura = 120, altura = 34 }) => {
  // Com menos de dois pontos não há tendência a mostrar.
  if (valores.length < 2) return null;

  const maior = Math.max(...valores);
  const menor = Math.min(...valores);
  const amplitude = maior - menor;

  // Margem vertical para a linha não encostar nas bordas do viewBox.
  const margem = 3;
  const util = altura - margem * 2;

  const pontos = valores.map((valor, i) => {
    const x = (i / (valores.length - 1)) * largura;
    // Série constante (amplitude 0) vira uma linha no meio, em vez de uma
    // divisão por zero.
    const proporcao = amplitude === 0 ? 0.5 : (valor - menor) / amplitude;
    const y = margem + (1 - proporcao) * util;
    return [x, y];
  });

  const linha = pontos.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  // Fecha o caminho no rodapé para preencher a área sob a linha.
  const area = `${linha} ${largura},${altura} 0,${altura}`;
  const [ultimoX, ultimoY] = pontos[pontos.length - 1];

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${largura} ${altura}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <polygon className="sparkline__area" points={area} />
      <polyline className="sparkline__linha" points={linha} />
      {/* Ponto no último valor: dá o "você está aqui" da série. É um traço de
          comprimento zero com ponta redonda porque um círculo achataria junto com
          o SVG, que estica para a largura do card. */}
      <path
        className="sparkline__ponta"
        d={`M${ultimoX.toFixed(1)} ${ultimoY.toFixed(1)}h0`}
      />
    </svg>
  );
};

export default Sparkline;
