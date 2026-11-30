import { describe, expect, it } from 'vitest';
import { armarPerfil } from './perfil-organismo.js';

const regla = (
  codigoRegla: string,
  confirmados: number,
  descartados: number,
  meses: number,
) => ({ codigoRegla, confirmados, descartados, meses });

describe('armarPerfil', () => {
  it('un organismo sin auditorías cerradas queda vacío y sin tendencia', () => {
    expect(armarPerfil([], [])).toEqual({
      rendicionesCerradas: 0,
      hallazgosConfirmados: 0,
      tendencia: 'SIN_DATOS',
      reglas: [],
    });
  });

  it('marca como reincidente la regla confirmada en dos meses distintos o más', () => {
    const perfil = armarPerfil(
      [regla('V3', 3, 0, 3), regla('V1', 1, 0, 1)],
      [],
    );
    expect(perfil.reglas.map((r) => [r.codigoRegla, r.senales])).toEqual([
      ['V3', ['REINCIDENTE']],
      ['V1', []],
    ]);
  });

  it('marca como «suele descartarse» solo con al menos 3 casos y la mitad descartados', () => {
    const perfil = armarPerfil(
      [regla('F1', 1, 3, 1), regla('P1', 0, 2, 0), regla('V7', 3, 1, 1)],
      [],
    );
    const senales = Object.fromEntries(
      perfil.reglas.map((r) => [r.codigoRegla, r.senales]),
    );
    expect(senales.F1).toEqual(['SUELE_DESCARTARSE']);
    //solo 2 casos: todavía no hay historia suficiente
    expect(senales.P1).toEqual([]);
    //3 de 4 confirmados: no se descarta seguido
    expect(senales.V7).toEqual([]);
  });

  it('una regla puede ser reincidente y a la vez descartarse seguido', () => {
    const [v3] = armarPerfil([regla('V3', 3, 3, 3)], []).reglas;
    expect(v3.senales).toEqual(['REINCIDENTE', 'SUELE_DESCARTARSE']);
  });

  it('no lista las reglas sin hallazgos y ordena por confirmados, meses y código', () => {
    const perfil = armarPerfil(
      [
        regla('V1', 0, 0, 0),
        regla('C4', 2, 0, 2),
        regla('V3', 2, 0, 1),
        regla('P1', 5, 0, 1),
        regla('V10', 2, 0, 1),
      ],
      [],
    );
    expect(perfil.reglas.map((r) => r.codigoRegla)).toEqual([
      'P1',
      'C4',
      'V3',
      'V10',
    ]);
  });

  it('describe cada regla con su texto legible y, si no la conoce, con el código', () => {
    const perfil = armarPerfil(
      [regla('V3', 1, 0, 1), regla('ZZ', 1, 0, 1)],
      [],
    );
    expect(perfil.reglas.find((r) => r.codigoRegla === 'V3')?.descripcion).toBe(
      'Saldo de cuenta',
    );
    expect(perfil.reglas.find((r) => r.codigoRegla === 'ZZ')?.descripcion).toBe(
      'ZZ',
    );
  });

  it('suma las rendiciones cerradas y los hallazgos confirmados', () => {
    const perfil = armarPerfil(
      [],
      [
        { ejercicioFiscal: 2026, mes: 1, confirmados: 2 },
        { ejercicioFiscal: 2026, mes: 2, confirmados: 3 },
      ],
    );
    expect(perfil.rendicionesCerradas).toBe(2);
    expect(perfil.hallazgosConfirmados).toBe(5);
  });

  describe('tendencia', () => {
    const cierre = (
      ejercicioFiscal: number,
      mes: number,
      confirmados: number,
    ) => ({
      ejercicioFiscal,
      mes,
      confirmados,
    });

    it('sin dos cierres no hay con qué comparar', () => {
      expect(armarPerfil([], [cierre(2026, 1, 4)]).tendencia).toBe('SIN_DATOS');
    });

    it('compara las dos últimas rendiciones aunque lleguen desordenadas', () => {
      const cierres = [
        cierre(2026, 3, 1),
        cierre(2026, 1, 5),
        cierre(2026, 2, 3),
      ];
      expect(armarPerfil([], cierres).tendencia).toBe('MEJORA');
      expect(
        armarPerfil([], [cierre(2026, 2, 1), cierre(2026, 1, 1)]).tendencia,
      ).toBe('ESTABLE');
      expect(
        armarPerfil([], [cierre(2025, 12, 1), cierre(2026, 1, 4)]).tendencia,
      ).toBe('EMPEORA');
    });
  });
});
