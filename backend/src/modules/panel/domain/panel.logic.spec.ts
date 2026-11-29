import { EstadoCuentaMensual } from '../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import {
  DIAS_ALERTA_SIN_AUDITAR,
  armarAlertas,
  armarRanking,
  armarReincidencia,
  conteoVacio,
  diasDesde,
  hallazgosPorCategoria,
  hallazgosPorRegla,
  sumarEstados,
  sumarImportes,
  totalCerradas,
  totalRendiciones,
} from './panel.logic.js';
import type {
  ConteoEstados,
  FilaOrganismoPanel,
  RendicionPendiente,
} from './panel.types.js';

const estados = (parcial: Partial<ConteoEstados>): ConteoEstados => ({
  ...conteoVacio(),
  ...parcial,
});

const organismo = (
  organismoId: number,
  nombre: string,
  extra: Partial<FilaOrganismoPanel> = {},
): FilaOrganismoPanel => ({
  organismoId,
  nombre,
  rubro: 'OTROS',
  active: true,
  auditor: { id: 5, nombre: 'Ana', apellido: 'Gómez' },
  estados: conteoVacio(),
  ...extra,
});

describe('estados de las rendiciones', () => {
  it('suma los estados de varios organismos y cuenta las cerradas', () => {
    const total = sumarEstados([
      estados({ EN_BORRADOR: 1, AUDITADA: 2 }),
      estados({ AUDITADA: 1, CON_OBSERVACIONES: 3, EN_AUDITORIA: 1 }),
    ]);

    expect(total).toEqual({
      EN_BORRADOR: 1,
      LISTO_PARA_AUDITAR: 0,
      EN_AUDITORIA: 1,
      AUDITADA: 3,
      CON_OBSERVACIONES: 3,
    });
    expect(totalRendiciones(total)).toBe(8);
    expect(totalCerradas(total)).toBe(6);
  });

  it('sin organismos todo es cero', () => {
    expect(totalRendiciones(sumarEstados([]))).toBe(0);
  });
});

describe('sumarImportes', () => {
  it('suma en centavos, sin arrastrar errores de punto flotante', () => {
    expect(sumarImportes([0.1, 0.2])).toBe(0.3);
    expect(sumarImportes([100.5, 250.25, 0.01])).toBe(350.76);
    expect(sumarImportes([])).toBe(0);
  });
});

describe('hallazgosPorRegla', () => {
  it('ordena por código de regla, con su descripción, y omite las reglas sin hallazgos', () => {
    const resultado = hallazgosPorRegla([
      { codigoRegla: 'F1', confirmados: 1, descartados: 0 },
      { codigoRegla: 'C1', confirmados: 0, descartados: 0 },
      { codigoRegla: 'V3', confirmados: 2, descartados: 1 },
      { codigoRegla: 'V1', confirmados: 0, descartados: 4 },
    ]);

    expect(resultado.map((r) => r.codigoRegla)).toEqual(['V1', 'V3', 'F1']);
    expect(resultado[1]).toEqual({
      codigoRegla: 'V3',
      descripcion: 'Saldo de cuenta',
      confirmados: 2,
      descartados: 1,
    });
  });
});

describe('hallazgosPorCategoria', () => {
  it('reparte por lo que controla cada regla y devuelve siempre las seis categorías', () => {
    const resultado = hallazgosPorCategoria([
      { codigoRegla: 'V1', confirmados: 2, descartados: 0 },
      { codigoRegla: 'V7', confirmados: 1, descartados: 1 },
      { codigoRegla: 'C4', confirmados: 3, descartados: 0 },
      { codigoRegla: 'P1', confirmados: 1, descartados: 0 },
    ]);

    expect(resultado.map((c) => [c.clave, c.confirmados, c.descartados])).toEqual(
      [
        ['saldos', 3, 1],
        ['gasto', 0, 0],
        ['cruces', 3, 0],
        ['cheques', 1, 0],
        ['rai', 0, 0],
        ['fechas', 0, 0],
      ],
    );
  });

  it('una regla desconocida va a «Otras reglas» y no se pierde', () => {
    const resultado = hallazgosPorCategoria([
      { codigoRegla: 'Z9', confirmados: 2, descartados: 0 },
    ]);

    expect(resultado.at(-1)).toEqual({
      clave: 'otras',
      titulo: 'Otras reglas',
      confirmados: 2,
      descartados: 0,
    });
  });
});

describe('armarRanking', () => {
  it('ordena por importe en discrepancia, después por hallazgos confirmados y por nombre', () => {
    const ranking = armarRanking(
      [
        organismo(1, 'Zeta'),
        organismo(2, 'Alfa'),
        organismo(3, 'Beta', { estados: estados({ AUDITADA: 2, EN_BORRADOR: 1 }) }),
        organismo(4, 'Omega'),
      ],
      [
        { organismoId: 1, confirmados: 1, descartados: 0, importe: 100 },
        { organismoId: 2, confirmados: 1, descartados: 0, importe: 100 },
        { organismoId: 3, confirmados: 4, descartados: 2, importe: 900.5 },
      ],
    );

    expect(ranking.map((o) => o.nombre)).toEqual([
      'Beta',
      'Alfa',
      'Zeta',
      'Omega',
    ]);
    expect(ranking[0]).toMatchObject({
      rendiciones: 3,
      rendicionesCerradas: 2,
      hallazgosConfirmados: 4,
      hallazgosDescartados: 2,
      importeEnDiscrepancia: 900.5,
    });
  });

  it('un organismo sin auditorías cerradas queda en cero', () => {
    const [fila] = armarRanking([organismo(1, 'Solo')], []);
    expect(fila).toMatchObject({
      hallazgosConfirmados: 0,
      importeEnDiscrepancia: 0,
      rubroEtiqueta: 'Otros (secretarías especializadas y demás organismos)',
    });
  });
});

describe('armarReincidencia', () => {
  it('solo deja las reglas repetidas en 2 o más meses, de más a menos', () => {
    const resultado = armarReincidencia([
      { organismoId: 1, organismoNombre: 'Beta', codigoRegla: 'V3', meses: 2 },
      { organismoId: 1, organismoNombre: 'Beta', codigoRegla: 'F1', meses: 1 },
      { organismoId: 2, organismoNombre: 'Alfa', codigoRegla: 'C4', meses: 3 },
    ]);

    expect(resultado.map((r) => [r.organismoNombre, r.codigoRegla, r.meses])).toEqual(
      [
        ['Alfa', 'C4', 3],
        ['Beta', 'V3', 2],
      ],
    );
    expect(resultado[0]?.descripcion).toBe('Depósitos bancarios');
  });
});

describe('armarAlertas', () => {
  const ahora = new Date('2026-11-29T12:00:00Z');
  const hace = (dias: number) =>
    new Date(ahora.getTime() - dias * 24 * 60 * 60 * 1000);
  const pendiente = (
    cuentaMensualId: number,
    dias: number,
    nombre = 'Alfa',
  ): RendicionPendiente => ({
    cuentaMensualId,
    organismoId: 1,
    organismoNombre: nombre,
    mes: 3,
    presentadaEn: hace(dias),
  });

  it('el umbral es de 7 días y no cuenta los que esperan menos', () => {
    expect(DIAS_ALERTA_SIN_AUDITAR).toBe(7);

    const alertas = armarAlertas(
      [],
      [pendiente(1, 7), pendiente(2, 8), pendiente(3, 2)],
      ahora,
    );

    expect(alertas.map((a) => a.cuentaMensualId)).toEqual([2]);
    expect(alertas[0]).toMatchObject({
      tipo: 'SIN_AUDITAR',
      mensaje: 'La rendición de marzo de Alfa lleva 8 días sin auditarse.',
    });
  });

  it('primero las que esperan hace más', () => {
    const alertas = armarAlertas(
      [],
      [pendiente(1, 10), pendiente(2, 30), pendiente(3, 15)],
      ahora,
    );
    expect(alertas.map((a) => a.cuentaMensualId)).toEqual([2, 3, 1]);
  });

  it('avisa de los organismos activos sin auditor y no de los inactivos ni de los que sí tienen', () => {
    const alertas = armarAlertas(
      [
        organismo(1, 'Con auditor'),
        organismo(2, 'Sin auditor', { auditor: null }),
        organismo(3, 'Inactivo', { auditor: null, active: false }),
      ],
      [],
      ahora,
    );

    expect(alertas).toEqual([
      {
        tipo: 'SIN_AUDITOR',
        organismoId: 2,
        organismoNombre: 'Sin auditor',
        cuentaMensualId: null,
        mensaje: 'Sin auditor no tiene auditor asignado.',
      },
    ]);
  });

  it('no habla de plazos ni de vencimientos', () => {
    const texto = JSON.stringify(
      armarAlertas([organismo(1, 'X', { auditor: null })], [pendiente(1, 20)], ahora),
    );
    expect(texto).not.toMatch(/venc|plazo/i);
  });
});

describe('diasDesde', () => {
  it('cuenta días completos y nunca da negativo', () => {
    const ahora = new Date('2026-11-29T12:00:00Z');
    expect(diasDesde(new Date('2026-11-27T13:00:00Z'), ahora)).toBe(1);
    expect(diasDesde(new Date('2026-12-05T00:00:00Z'), ahora)).toBe(0);
  });
});

describe('conteoVacio', () => {
  it('trae los cinco estados', () => {
    expect(Object.keys(conteoVacio())).toEqual(
      Object.values(EstadoCuentaMensual),
    );
  });
});
