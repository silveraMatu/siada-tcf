import { describe, expect, it } from 'vitest';
import { armarPorciones } from './porciones';
import { COLOR_OTROS, colorSerie } from './tipos';

describe('armarPorciones', () => {
  it('calcula el porcentaje y asigna los colores en orden fijo', () => {
    const porciones = armarPorciones(['A', 'B'], [30, 10]);
    expect(porciones.map((p) => p.nombre)).toEqual(['A', 'B']);
    expect(porciones[0].porcentaje).toBeCloseTo(0.75);
    expect(porciones[0].color).toBe(colorSerie(0));
    expect(porciones[1].color).toBe(colorSerie(1));
  });

  it('descarta los valores en cero, negativos o no finitos', () => {
    const porciones = armarPorciones(
      ['A', 'B', 'C', 'D'],
      [5, 0, -3, Number.NaN],
    );
    expect(porciones.map((p) => p.nombre)).toEqual(['A']);
    expect(porciones[0].porcentaje).toBe(1);
  });

  it('devuelve vacío si no hay nada positivo', () => {
    expect(armarPorciones(['A'], [0])).toEqual([]);
    expect(armarPorciones([], [])).toEqual([]);
  });

  it('junta en «Otros» lo que excede la paleta, conservando las mayores', () => {
    const categorias = Array.from({ length: 11 }, (_, i) => `C${i + 1}`);
    const valores = categorias.map((_, i) => i + 1); // C11 es la mayor
    const porciones = armarPorciones(categorias, valores);

    expect(porciones).toHaveLength(8);
    const otros = porciones[porciones.length - 1];
    expect(otros.nombre).toBe('Otros');
    expect(otros.color).toBe(COLOR_OTROS);
    // C1..C4 (1+2+3+4) son las que no entran entre las 7 mayores
    expect(otros.valor).toBe(10);
    expect(porciones.map((p) => p.nombre)).not.toContain('C1');
    expect(porciones.reduce((s, p) => s + p.porcentaje, 0)).toBeCloseTo(1);
  });
});
