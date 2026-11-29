import { describe, expect, it } from 'vitest';

import {
  formatearCompacto,
  formatearEntero,
  formatearImporte,
  formatearNumero,
} from './formato';

describe('formatearCompacto', () => {
  it.each([
    [0, '0'],
    [950, '950'],
    [8_500, '8,5 mil'],
    [17_000, '17 mil'],
    [34_000, '34 mil'],
    [1_250_000, '1,3 M'],
    [-8_500, '-8,5 mil'],
  ])('%d → %s', (valor, texto) => {
    expect(formatearCompacto(valor)).toBe(texto);
  });
});

describe('otros formatos', () => {
  it('importe en pesos con coma decimal y punto de miles', () => {
    expect(formatearImporte(1234567.89)).toMatch(/1\.234\.567,89/);
  });
  it('entero y número libre', () => {
    expect(formatearEntero(1234)).toBe('1.234');
    expect(formatearNumero(1234.5)).toBe('1.234,5');
    expect(formatearNumero(10)).toBe('10');
  });
});
