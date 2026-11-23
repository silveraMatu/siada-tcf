import { describe, expect, it } from 'vitest';
import { informeEjemplo } from './informe-ejemplo.js';
import {
  desdeHoraDeBase,
  formatearFechaLibro,
  formatearMomento,
  formatearMonto,
  periodo,
} from './formato-informe.js';
import { resumenEjecutivo, tituloResultado } from './textos-informe.js';

describe('armarInforme', () => {
  it('reparte las observaciones en confirmadas y descartadas, por orden de regla', () => {
    const informe = informeEjemplo();

    expect(informe.confirmadas.map((h) => h.codigoRegla)).toEqual(['V3', 'C5']);
    expect(informe.descartadas.map((h) => h.codigoRegla)).toEqual(['P1']);
    expect(informe.resumen.confirmadas).toBe(2);
    expect(informe.resumen.descartadas).toBe(1);
  });

  it('suma las diferencias de las confirmadas en centavos, sin errores de punto flotante', () => {
    const informe = informeEjemplo();

    expect(informe.resumen.diferenciaConfirmadas).toBe(1000);
  });

  it('una observación descartada no suma al importe', () => {
    const informe = informeEjemplo({ confirmar: false });

    expect(informe.resumen.confirmadas).toBe(1);
    expect(informe.resumen.diferenciaConfirmadas).toBe(500);
  });

  it('une cada hallazgo con su movimiento y deja sin él a los cruces', () => {
    const informe = informeEjemplo();

    expect(informe.confirmadas[0].movimiento?.cheque).toBe('0045');
    expect(informe.confirmadas[1].movimiento).toBeNull();
    expect(informe.descartadas[0].movimiento?.numero).toBe(12);
  });

  it('cuenta los hallazgos por regla, solo las que tienen alguno', () => {
    expect(
      informeEjemplo().resumen.porRegla.map((r) => [
        r.codigoRegla,
        r.confirmadas,
        r.descartadas,
      ]),
    ).toEqual([
      ['V3', 1, 0],
      ['C5', 1, 0],
      ['P1', 0, 1],
    ]);
  });
});

describe('textos del informe', () => {
  it('el resumen solo cambia en las cantidades y los importes', () => {
    const [alcance, resultado, aclaracion] = resumenEjecutivo(informeEjemplo());

    expect(alcance).toContain('Municipalidad Demo (seed)');
    expect(alcance).toContain('Marzo 2026');
    expect(resultado).toBe(
      'El auditor confirmó 2 observaciones, que suman $ 1.000,00 en diferencias, y descartó 1.',
    );
    expect(aclaracion).toContain('no descuenta');
  });

  it('con una sola observación usa el singular', () => {
    const [, resultado] = resumenEjecutivo(
      informeEjemplo({ confirmar: false }),
    );

    expect(resultado).toContain('confirmó 1 observación,');
  });

  it('si no se confirmó ninguna, el texto es otro y no menciona importes', () => {
    const informe = informeEjemplo();
    const sinConfirmadas = {
      ...informe,
      resumen: { ...informe.resumen, confirmadas: 0, diferenciaConfirmadas: 0 },
    };
    const parrafos = resumenEjecutivo(sinConfirmadas);

    expect(parrafos).toHaveLength(2);
    expect(parrafos[1]).toContain('no confirmó ninguna observación');
    expect(parrafos[1]).not.toContain('$');
  });

  it('el título depende del estado final', () => {
    const informe = informeEjemplo();

    expect(tituloResultado(informe)).toContain('con observaciones');
    expect(tituloResultado({ ...informe, estadoFinal: 'AUDITADA' })).toContain(
      'sin observaciones',
    );
  });
});

describe('formato', () => {
  it('la hora de una columna sin zona se toma como UTC, sea cual sea la zona del servidor', () => {
    // el driver leyó «20:41» como hora local: los componentes locales son los que guardó la base
    const leida = new Date(2026, 10, 23, 20, 41, 0);

    expect(desdeHoraDeBase(leida)?.toISOString()).toBe(
      '2026-11-23T20:41:00.000Z',
    );
    expect(desdeHoraDeBase(null)).toBeNull();
  });

  it('un instante se muestra en la hora de Argentina, con el año completo', () => {
    expect(formatearMomento(new Date('2026-11-23T20:00:00Z'))).toBe(
      '23/11/2026 17:00',
    );
    expect(formatearMomento(null)).toBe('—');
  });

  it('importes en pesos con separadores argentinos', () => {
    expect(formatearMonto(1234567.5)).toBe('$ 1.234.567,50');
    expect(formatearMonto(0)).toBe('$ 0,00');
  });

  it('la fecha de un libro no se corre por la zona horaria', () => {
    expect(formatearFechaLibro('2026-03-01')).toBe('01/03/2026');
    expect(formatearFechaLibro(null)).toBe('—');
  });

  it('el período lleva el mes con su nombre', () => {
    expect(periodo(12, 2025)).toBe('Diciembre 2025');
  });
});
