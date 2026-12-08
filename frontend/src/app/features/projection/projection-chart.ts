import { Month } from '../../core/api/generated/models';

/** Tamanho do desenho (viewBox). O SVG estica na largura da tela; o traço não engrossa. */
const WIDTH = 320;
const HEIGHT = 160;
/** Folga no topo para o ponto mais alto não encostar na borda. */
const TOP = 8;

export interface ProjectionChart {
  width: number;
  height: number;
  /** Linha do total de cada mês (faturas, contas fora do cartão e o que guardar). */
  total: string;
  /** Linha só dos cartões, a que o teto limita. */
  cards: string;
  /** Área sob a linha dos cartões. */
  cardsArea: string;
  /** Meses em que os cartões passam do teto, em % da largura e da altura do gráfico. */
  overBudget: { left: number; top: number }[];
  /** Nome curto de cada mês, em % da largura. */
  ticks: { left: number; label: string }[];
  /** O mês com o maior total; no empate, o primeiro. */
  heaviest: Month;
}

/**
 * O gráfico do topo da projeção (D-210): o total e os cartões de cada mês. O teto não entra como
 * linha: ele limita só os cartões, e perto do total pareceria que o total passou dele. Os meses em
 * que os cartões estouram o teto ganham um ponto vermelho.
 * Escala a partir do zero, para a altura das linhas ser proporcional ao valor.
 * Precisa de pelo menos dois meses para desenhar uma linha; com menos, devolve null.
 */
export function chartOf(
  months: Month[],
  totalOf: (month: Month) => number,
  labelOf: (statementMonth: string) => string,
): ProjectionChart | null {
  if (months.length < 2) {
    return null;
  }
  const totals = months.map(totalOf);
  const max = Math.max(1, ...totals, ...months.map((m) => m.cardsTotal));
  const x = (i: number) => (i / (months.length - 1)) * WIDTH;
  const y = (value: number) => HEIGHT - (value / max) * (HEIGHT - TOP);

  const totalPoints = totals.map((value, i): Point => [x(i), y(value)]);
  const cardPoints = months.map((m, i): Point => [x(i), y(m.cardsTotal)]);
  const cards = smoothPath(cardPoints);

  return {
    width: WIDTH,
    height: HEIGHT,
    total: smoothPath(totalPoints),
    cards,
    cardsArea: `${cards} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z`,
    overBudget: months.flatMap((m, i) =>
      m.budget?.overBudget ? [{ left: (x(i) / WIDTH) * 100, top: (y(m.cardsTotal) / HEIGHT) * 100 }] : [],
    ),
    ticks: months.map((m, i) => ({ left: (x(i) / WIDTH) * 100, label: labelOf(m.statementMonth) })),
    heaviest: months[totals.indexOf(Math.max(...totals))],
  };
}

type Point = [number, number];

/**
 * Curva suave pelos pontos, com a tangente horizontal em cada um: a linha nunca passa acima do
 * maior valor nem abaixo do menor, o que uma curva de Catmull-Rom faria nos trechos retos.
 */
function smoothPath(points: Point[]): string {
  return points
    .map(([px, py], i) => {
      if (i === 0) {
        return `M${round(px)} ${round(py)}`;
      }
      const [x0, y0] = points[i - 1];
      const mid = round((x0 + px) / 2);
      return `C${mid} ${round(y0)} ${mid} ${round(py)} ${round(px)} ${round(py)}`;
    })
    .join(' ');
}

function round(value: number): number {
  return Math.round(value * 10) / 10;
}
