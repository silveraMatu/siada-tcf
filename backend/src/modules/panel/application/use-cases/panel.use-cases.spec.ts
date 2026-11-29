import { NotFoundException } from '@nestjs/common';
import { LibroOrigen } from '../../../auditoria/domain/rules/validations.js';
import { EstadoCuentaMensual } from '../../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import { conteoVacio } from '../../domain/panel.logic.js';
import type {
  FilaHallazgoConfirmado,
  FilaHallazgosOrganismo,
  FilaHallazgosRegla,
  FilaOrganismoPanel,
  FilaProductividad,
  FilaReincidencia,
  FilaRendicionOrganismo,
  RendicionPendiente,
} from '../../domain/panel.types.js';
import { PanelRepositoryPort } from '../ports/out/panel-repository.port.js';
import { ObtenerDetalleOrganismoPanelUseCase } from './obtener-detalle-organismo-panel.use-case.js';
import { ObtenerPanelJuezUseCase } from './obtener-panel-juez.use-case.js';

class PanelFalso extends PanelRepositoryPort {
  ejercicios = [2026, 2025];
  organismos: FilaOrganismoPanel[] = [];
  porOrganismo: FilaHallazgosOrganismo[] = [];
  porRegla: FilaHallazgosRegla[] = [];
  productividad: FilaProductividad[] = [];
  reincidenciasFilas: FilaReincidencia[] = [];
  pendientes: RendicionPendiente[] = [];
  rendiciones: FilaRendicionOrganismo[] = [];
  confirmados: FilaHallazgoConfirmado[] = [];
  consultados: { metodo: string; ejercicio?: number; organismoId?: number }[] = [];

  ejerciciosConRendiciones(organismoId?: number) {
    this.consultados.push({ metodo: 'ejercicios', organismoId });
    return Promise.resolve(this.ejercicios);
  }
  resumenOrganismos(ejercicio: number) {
    this.consultados.push({ metodo: 'resumen', ejercicio });
    return Promise.resolve(this.organismos);
  }
  hallazgosPorOrganismo() {
    return Promise.resolve(this.porOrganismo);
  }
  hallazgosPorRegla(ejercicio: number, organismoId?: number) {
    this.consultados.push({ metodo: 'regla', ejercicio, organismoId });
    return Promise.resolve(this.porRegla);
  }
  productividadAuditores() {
    return Promise.resolve(this.productividad);
  }
  reincidencias() {
    return Promise.resolve(this.reincidenciasFilas);
  }
  rendicionesSinAuditar() {
    return Promise.resolve(this.pendientes);
  }
  buscarOrganismo(organismoId: number) {
    return Promise.resolve(
      this.organismos.find((o) => o.organismoId === organismoId) ?? null,
    );
  }
  rendicionesDelOrganismo(_organismoId: number, ejercicio: number) {
    this.consultados.push({ metodo: 'rendiciones', ejercicio });
    return Promise.resolve(this.rendiciones);
  }
  hallazgosConfirmados() {
    return Promise.resolve(this.confirmados);
  }
}

const auditor = { id: 5, nombre: 'Ana', apellido: 'Gómez' };
const organismo = (
  organismoId: number,
  nombre: string,
  extra: Partial<FilaOrganismoPanel> = {},
): FilaOrganismoPanel => ({
  organismoId,
  nombre,
  rubro: 'TURISMO',
  active: true,
  auditor,
  estados: conteoVacio(),
  ...extra,
});

describe('ObtenerPanelJuezUseCase', () => {
  it('sin rendiciones devuelve un panel vacío con la misma forma, sin consultar el resto', async () => {
    const panel = new PanelFalso();
    panel.ejercicios = [];

    const resultado = await new ObtenerPanelJuezUseCase(panel).execute();

    expect(resultado.ejercicioFiscal).toBeNull();
    expect(resultado.ejerciciosDisponibles).toEqual([]);
    expect(resultado.tarjetas.rendiciones).toBe(0);
    expect(resultado.estadosRendiciones).toHaveLength(5);
    expect(resultado.organismos).toEqual([]);
    expect(panel.consultados.map((c) => c.metodo)).toEqual(['ejercicios']);
  });

  it('sin ejercicio pedido usa el más reciente y con uno pedido, ese', async () => {
    const panel = new PanelFalso();
    const caso = new ObtenerPanelJuezUseCase(panel);

    expect((await caso.execute()).ejercicioFiscal).toBe(2026);
    expect((await caso.execute(2025)).ejercicioFiscal).toBe(2025);
    expect(
      panel.consultados.filter((c) => c.metodo === 'resumen').map((c) => c.ejercicio),
    ).toEqual([2026, 2025]);
  });

  it('arma tarjetas, ranking, hallazgos, productividad, reincidencia y alertas', async () => {
    const panel = new PanelFalso();
    panel.organismos = [
      organismo(1, 'Turismo Norte', {
        estados: { ...conteoVacio(), AUDITADA: 2, EN_BORRADOR: 1 },
      }),
      organismo(2, 'Turismo Sur', {
        auditor: null,
        estados: { ...conteoVacio(), CON_OBSERVACIONES: 1, LISTO_PARA_AUDITAR: 1 },
      }),
      organismo(3, 'Inactivo', { active: false, auditor: null }),
    ];
    panel.porOrganismo = [
      { organismoId: 1, confirmados: 1, descartados: 1, importe: 100.1 },
      { organismoId: 2, confirmados: 2, descartados: 0, importe: 250.2 },
    ];
    panel.porRegla = [
      { codigoRegla: 'V3', confirmados: 3, descartados: 1 },
    ];
    panel.productividad = [
      {
        auditor,
        organismos: 1,
        auditoriasCerradas: 2,
        diasPromedioCierre: 4.5,
      },
      {
        auditor: { id: 6, nombre: 'Luis', apellido: 'Paz' },
        organismos: 0,
        auditoriasCerradas: 5,
        diasPromedioCierre: 2,
      },
    ];
    panel.reincidenciasFilas = [
      { organismoId: 2, organismoNombre: 'Turismo Sur', codigoRegla: 'V3', meses: 2 },
    ];
    panel.pendientes = [
      {
        cuentaMensualId: 9,
        organismoId: 2,
        organismoNombre: 'Turismo Sur',
        mes: 2,
        presentadaEn: new Date('2026-11-01T00:00:00Z'),
      },
    ];

    const resultado = await new ObtenerPanelJuezUseCase(panel).execute(
      undefined,
      new Date('2026-11-29T00:00:00Z'),
    );

    expect(resultado.tarjetas).toEqual({
      organismosActivos: 2,
      organismosSinAuditor: 1,
      rendiciones: 5,
      rendicionesCerradas: 3,
      hallazgosConfirmados: 3,
      importeEnDiscrepancia: 350.3,
    });
    expect(resultado.estadosRendiciones.map((e) => e.cantidad)).toEqual([
      1, 1, 0, 2, 1,
    ]);
    expect(resultado.organismos.map((o) => o.nombre)).toEqual([
      'Turismo Sur',
      'Turismo Norte',
      'Inactivo',
    ]);
    expect(resultado.hallazgosPorRegla).toHaveLength(1);
    //primero el que más cerró
    expect(resultado.productividad.map((p) => p.auditor.apellido)).toEqual([
      'Paz',
      'Gómez',
    ]);
    expect(resultado.reincidencia).toHaveLength(1);
    expect(resultado.alertas.map((a) => a.tipo)).toEqual([
      'SIN_AUDITAR',
      'SIN_AUDITOR',
    ]);
  });

  it('no devuelve DNI, email ni nada de las personas salvo id, nombre y apellido', async () => {
    const panel = new PanelFalso();
    panel.organismos = [organismo(1, 'A')];

    const texto = JSON.stringify(
      await new ObtenerPanelJuezUseCase(panel).execute(),
    );

    expect(texto).not.toMatch(/dni|email|password/i);
  });
});

describe('ObtenerDetalleOrganismoPanelUseCase', () => {
  const rendicion = (
    mes: number,
    estado: EstadoCuentaMensual,
    extra: Partial<FilaRendicionOrganismo> = {},
  ): FilaRendicionOrganismo => ({
    cuentaMensualId: 100 + mes,
    mes,
    estado,
    cerradaEn: null,
    confirmados: 0,
    descartados: 0,
    importe: 0,
    ...extra,
  });

  it('un organismo que no existe es 404', async () => {
    const caso = new ObtenerDetalleOrganismoPanelUseCase(new PanelFalso());
    await expect(caso.execute(99)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('sin rendiciones devuelve el detalle vacío con el organismo', async () => {
    const panel = new PanelFalso();
    panel.organismos = [organismo(1, 'Turismo Norte')];
    panel.ejercicios = [];

    const detalle = await new ObtenerDetalleOrganismoPanelUseCase(panel).execute(1);

    expect(detalle.organismo).toMatchObject({
      id: 1,
      nombre: 'Turismo Norte',
      rubroEtiqueta: 'Turismo (Ministerio de Turismo)',
      auditor,
    });
    expect(detalle.ejercicioFiscal).toBeNull();
    expect(detalle.rendiciones).toEqual([]);
    expect(detalle.hallazgosPorCategoria).toHaveLength(6);
  });

  it('arma resumen, evolución por mes y marca como cerradas solo las que tienen su auditoría cerrada', async () => {
    const panel = new PanelFalso();
    panel.organismos = [organismo(1, 'Turismo Norte')];
    panel.rendiciones = [
      rendicion(1, EstadoCuentaMensual.AUDITADA, {
        cerradaEn: new Date('2026-03-10T00:00:00Z'),
        confirmados: 2,
        descartados: 1,
        importe: 150.25,
      }),
      rendicion(2, EstadoCuentaMensual.CON_OBSERVACIONES, {
        cerradaEn: new Date('2026-04-10T00:00:00Z'),
        confirmados: 1,
        importe: 49.75,
      }),
      rendicion(3, EstadoCuentaMensual.EN_AUDITORIA),
      rendicion(4, EstadoCuentaMensual.EN_BORRADOR),
    ];
    panel.porRegla = [
      { codigoRegla: 'V1', confirmados: 2, descartados: 1 },
      { codigoRegla: 'F1', confirmados: 1, descartados: 0 },
    ];
    panel.confirmados = [
      {
        id: 7,
        cuentaMensualId: 101,
        mes: 1,
        codigoRegla: 'V1',
        libroOrigen: LibroOrigen.INGRESOS_EGRESOS,
        descripcion: 'Saldo de caja que no cuadra',
        valorInformado: 100,
        valorCalculado: 150,
        diferencia: 50,
        revisadaPor: auditor,
        revisadaEn: new Date('2026-03-09T00:00:00Z'),
      },
    ];

    const detalle = await new ObtenerDetalleOrganismoPanelUseCase(panel).execute(1);

    expect(detalle.ejercicioFiscal).toBe(2026);
    expect(detalle.resumen).toEqual({
      rendiciones: 4,
      rendicionesCerradas: 2,
      hallazgosConfirmados: 3,
      hallazgosDescartados: 1,
      importeEnDiscrepancia: 200,
    });
    expect(detalle.estadosRendiciones.map((e) => e.cantidad)).toEqual([
      1, 0, 1, 1, 1,
    ]);
    expect(detalle.rendiciones.map((r) => r.cerrada)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(detalle.evolucionMensual).toEqual([
      { mes: 1, confirmados: 2, importeEnDiscrepancia: 150.25 },
      { mes: 2, confirmados: 1, importeEnDiscrepancia: 49.75 },
      { mes: 3, confirmados: 0, importeEnDiscrepancia: 0 },
      { mes: 4, confirmados: 0, importeEnDiscrepancia: 0 },
    ]);
    expect(detalle.hallazgosPorRegla.map((r) => r.codigoRegla)).toEqual([
      'V1',
      'F1',
    ]);
    expect(detalle.hallazgos[0]).toMatchObject({
      codigoRegla: 'V1',
      descripcionRegla: 'Saldo de caja',
      diferencia: 50,
      revisadaPor: auditor,
    });
  });

  it('un estado cerrado sin ejecución cerrada no cuenta como cerrada (no hay informe que bajar)', async () => {
    const panel = new PanelFalso();
    panel.organismos = [organismo(1, 'A')];
    panel.rendiciones = [rendicion(1, EstadoCuentaMensual.AUDITADA)];

    const detalle = await new ObtenerDetalleOrganismoPanelUseCase(panel).execute(1);

    expect(detalle.rendiciones[0]?.cerrada).toBe(false);
  });

  it('pasa el ejercicio pedido y el organismo a las consultas', async () => {
    const panel = new PanelFalso();
    panel.organismos = [organismo(1, 'A')];

    await new ObtenerDetalleOrganismoPanelUseCase(panel).execute(1, 2025);

    expect(panel.consultados).toContainEqual({
      metodo: 'regla',
      ejercicio: 2025,
      organismoId: 1,
    });
  });
});
