import { describe, expect, it } from 'vitest';
import { soloEnteros } from './tipos';

describe('soloEnteros', () => {
  it('es verdadero cuando todas las series traen enteros', () => {
    expect(
      soloEnteros({
        categorias: ['V1', 'P1'],
        series: [{ nombre: 'Hallazgos', valores: [3, 0] }],
      }),
    ).toBe(true);
  });

  it('es falso si algún valor tiene decimales, aunque sea de otra serie', () => {
    expect(
      soloEnteros({
        categorias: ['Ene', 'Feb'],
        series: [
          { nombre: 'Egresos', valores: [10, 20] },
          { nombre: 'Ingresos', valores: [10.5, 20] },
        ],
      }),
    ).toBe(false);
  });
});
