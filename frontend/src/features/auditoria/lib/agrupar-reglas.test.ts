import { describe, expect, it } from 'vitest';

import type { ResultadoValidacion } from '../types/auditoria.types';
import { agruparPorCategoria } from './agrupar-reglas';

const regla = (
  codigoRegla: string,
  estado: ResultadoValidacion['estado'] = 'VERIFICADO',
  librosFaltantes: string[] = [],
): ResultadoValidacion => ({
  codigoRegla,
  descripcion: codigoRegla,
  estado,
  observaciones: [],
  filasEvaluadas: estado === 'VERIFICADO' ? 1 : null,
  librosFaltantes,
});

// el orden en que responde el backend
const CATORCE = [
  'V1',
  'V2',
  'V3',
  'V4',
  'V5',
  'V6',
  'C1',
  'C2',
  'C3',
  'C4',
  'C5',
  'C6',
  'P1',
  'P2',
  'P3',
  'V7',
  'F1',
].map((c) => regla(c));

describe('agruparPorCategoria', () => {
  it('reparte las 17 reglas por lo que validan, en ese orden', () => {
    const grupos = agruparPorCategoria([...CATORCE].reverse());

    expect(
      grupos.map((g) => [g.titulo, g.resultados.map((r) => r.codigoRegla)]),
    ).toEqual([
      ['Saldos y sumas', ['V1', 'V2', 'V3', 'V7']],
      ['Ejecución del gasto', ['V4', 'V5', 'V6']],
      ['Cruces de importes', ['C1', 'C2', 'C3', 'C4', 'C5', 'C6']],
      ['Cheques', ['P1', 'P2']],
      ['Ingresos del RAI', ['P3']],
      ['Fechas', ['F1']],
    ]);
  });

  it('ordena por número dentro del grupo', () => {
    const [grupo] = agruparPorCategoria([
      regla('C6'),
      regla('C1'),
      regla('C3'),
    ]);
    expect(grupo.resultados.map((r) => r.codigoRegla)).toEqual([
      'C1',
      'C3',
      'C6',
    ]);
  });

  it('no devuelve grupos vacíos', () => {
    expect(agruparPorCategoria([regla('F1')]).map((g) => g.clave)).toEqual([
      'fechas',
    ]);
    expect(agruparPorCategoria([])).toEqual([]);
  });

  it('un código con otra letra va a «Otras reglas» sin perderse', () => {
    const grupos = agruparPorCategoria([regla('V1'), regla('S1'), regla('V9')]);
    expect(grupos.map((g) => [g.titulo, g.resultados.length])).toEqual([
      ['Saldos y sumas', 1],
      ['Otras reglas', 2],
    ]);
  });

  it('cada grupo trae su propio resumen, con las reglas que no aplican por falta del RACI', () => {
    const grupos = agruparPorCategoria([
      regla('P1', 'FALTAN_LIBROS', ['RACI']),
      regla('P2', 'FALTAN_LIBROS', ['RACI']),
      regla('C1', 'FALTAN_LIBROS', ['RACI', 'INGRESOS_EGRESOS']),
      regla('C4'),
    ]);
    const porClave = Object.fromEntries(
      grupos.map((g) => [g.clave, g.resumen]),
    );

    expect(porClave.cheques).toMatchObject({
      noAplican: 2,
      omitidas: 0,
      verificadas: 0,
    });
    expect(porClave.cruces).toMatchObject({
      noAplican: 0,
      omitidas: 1,
      verificadas: 1,
    });
  });
});
