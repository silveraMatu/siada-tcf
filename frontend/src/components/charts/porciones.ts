import { COLOR_OTROS, MAX_COLORES, colorSerie } from './tipos';

export interface Porcion {
  nombre: string;
  valor: number;
  porcentaje: number;
  color: string;
}

/**
 * Arma las porciones de una dona: descarta valores que no son positivos y, si
 * hay más de `MAX_COLORES`, deja las mayores y junta el resto en «Otros» (una
 * paleta categórica no se estira: un noveno color sería inventado).
 */
export function armarPorciones(
  categorias: string[],
  valores: number[],
): Porcion[] {
  let items = categorias
    .map((nombre, i) => ({ nombre, valor: valores[i] ?? 0 }))
    .filter((item) => Number.isFinite(item.valor) && item.valor > 0);

  let resto = 0;
  if (items.length > MAX_COLORES) {
    const ordenadas = [...items].sort((a, b) => b.valor - a.valor);
    const conservadas = new Set(ordenadas.slice(0, MAX_COLORES - 1));
    resto = ordenadas
      .slice(MAX_COLORES - 1)
      .reduce((suma, item) => suma + item.valor, 0);
    items = items.filter((item) => conservadas.has(item));
  }

  const total = items.reduce((suma, item) => suma + item.valor, 0) + resto;
  if (total <= 0) return [];

  const porciones = items.map((item, i) => ({
    ...item,
    porcentaje: item.valor / total,
    color: colorSerie(i),
  }));
  if (resto > 0) {
    porciones.push({
      nombre: 'Otros',
      valor: resto,
      porcentaje: resto / total,
      color: COLOR_OTROS,
    });
  }
  return porciones;
}
