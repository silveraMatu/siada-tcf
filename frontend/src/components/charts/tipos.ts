export interface SerieGrafico {
  nombre: string;
  valores: number[];
}

/**
 * Contrato común de los tres gráficos: el panel del juez y el chat del agente
 * los alimentan con la misma forma. Cada serie trae un valor por categoría.
 */
export interface DatosGrafico {
  categorias: string[];
  series: SerieGrafico[];
}

export type FormatoValor = (valor: number) => string;

/** Tope de colores categóricos: más allá, las porciones se juntan en «Otros». */
export const MAX_COLORES = 8;

/** Color de la serie `indice` (orden fijo: el color sigue a la entidad, no al puesto). */
export function colorSerie(indice: number): string {
  return `hsl(var(--chart-${(indice % MAX_COLORES) + 1}))`;
}

export const COLOR_OTROS = 'hsl(var(--chart-otros))';

/** Con cantidades enteras (hallazgos, rendiciones) el eje no debe marcar «0,8» ni «1,5». */
export function soloEnteros(datos: DatosGrafico): boolean {
  return datos.series.every((serie) => serie.valores.every(Number.isInteger));
}
