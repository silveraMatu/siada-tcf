import { describe, expect, it } from 'vitest';

import {
  armarMatriz,
  datosEstados,
  datosEvolucion,
  datosHallazgosPorCategoria,
  datosHallazgosPorRegla,
  datosProductividad,
} from './datos-graficos';
import { plural, rubroCorto } from './texto';

describe('datosEstados', () => {
  it('nombra cada estado como lo ve la persona, en el mismo orden', () => {
    const datos = datosEstados([
      { estado: 'EN_BORRADOR', cantidad: 1 },
      { estado: 'LISTO_PARA_AUDITAR', cantidad: 2 },
      { estado: 'CON_OBSERVACIONES', cantidad: 3 },
    ]);

    expect(datos.categorias).toEqual([
      'En Borrador',
      'Listo para Auditar',
      'Con Observaciones',
    ]);
    expect(datos.series).toEqual([{ nombre: 'Rendiciones', valores: [1, 2, 3] }]);
  });
});

describe('datos de hallazgos', () => {
  it('por regla: dos series, confirmados y descartados', () => {
    expect(
      datosHallazgosPorRegla([
        { codigoRegla: 'V1', descripcion: 'Saldo de caja', confirmados: 2, descartados: 1 },
        { codigoRegla: 'F1', descripcion: 'Fechas', confirmados: 0, descartados: 3 },
      ]),
    ).toEqual({
      categorias: ['V1', 'F1'],
      series: [
        { nombre: 'Confirmados', valores: [2, 0] },
        { nombre: 'Descartados', valores: [1, 3] },
      ],
    });
  });

  it('por categoría: usa el título de la categoría', () => {
    const datos = datosHallazgosPorCategoria([
      { clave: 'saldos', titulo: 'Saldos y sumas', confirmados: 1, descartados: 0 },
    ]);
    expect(datos.categorias).toEqual(['Saldos y sumas']);
    expect(datos.series[0]?.valores).toEqual([1]);
  });
});

describe('datosEvolucion', () => {
  it('un punto por mes, con el nombre del mes', () => {
    const datos = datosEvolucion([
      { mes: 1, confirmados: 2, importeEnDiscrepancia: 150.5 },
      { mes: 12, confirmados: 0, importeEnDiscrepancia: 0 },
    ]);
    expect(datos.categorias).toEqual(['Enero', 'Diciembre']);
    expect(datos.series[0]?.valores).toEqual([150.5, 0]);
  });
});

describe('datosProductividad', () => {
  it('nombra a cada auditor y cuenta lo que cerró', () => {
    const datos = datosProductividad([
      {
        auditor: { id: 1, nombre: 'Marta', apellido: 'Ledesma' },
        organismos: 2,
        auditoriasCerradas: 5,
        diasPromedioCierre: 4.5,
      },
    ]);
    expect(datos.categorias).toEqual(['Marta Ledesma']);
    expect(datos.series[0]?.valores).toEqual([5]);
  });
});

describe('armarMatriz', () => {
  const r = (organismoId: number, nombre: string, regla: string, meses: number) => ({
    organismoId,
    organismoNombre: nombre,
    codigoRegla: regla,
    descripcion: `Regla ${regla}`,
    meses,
  });

  it('arma una fila por organismo y una columna por regla, en el orden del motor', () => {
    const matriz = armarMatriz([
      r(2, 'Beta', 'F1', 2),
      r(1, 'Alfa', 'V3', 3),
      r(2, 'Beta', 'C4', 2),
      r(1, 'Alfa', 'F1', 2),
    ]);

    expect(matriz.reglas.map((x) => x.codigo)).toEqual(['V3', 'C4', 'F1']);
    expect(matriz.filas.map((f) => f.organismoNombre)).toEqual(['Alfa', 'Beta']);
    expect(matriz.filas[0]?.meses).toEqual({ V3: 3, F1: 2 });
    expect(matriz.filas[1]?.meses).toEqual({ F1: 2, C4: 2 });
    expect(matriz.maximo).toBe(3);
  });

  it('sin reincidencias queda vacía', () => {
    expect(armarMatriz([])).toEqual({ reglas: [], filas: [], maximo: 0 });
  });
});

describe('texto', () => {
  it('rubroCorto quita el ministerio', () => {
    expect(rubroCorto('Turismo (Ministerio de Turismo)')).toBe('Turismo');
    expect(rubroCorto('Sin paréntesis')).toBe('Sin paréntesis');
  });

  it('plural', () => {
    expect(plural(1, 'hallazgo', 'hallazgos')).toBe('1 hallazgo');
    expect(plural(0, 'hallazgo', 'hallazgos')).toBe('0 hallazgos');
  });
});
