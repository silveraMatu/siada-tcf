import { Observaciones } from '../entities/observaciones.domain.js';
import {
  EstadoObservacion,
  LibroOrigen,
  validationsCode,
  validationsType,
} from '../rules/validations.js';
import { armarInforme } from './armar-informe.js';
import type {
  InformeAuditoria,
  MovimientoInforme,
} from './informe-auditoria.domain.js';

const persona = (id: number, nombre: string, apellido: string) => ({
  id,
  nombre,
  apellido,
});

const revisada = {
  revisadaPor: persona(3, 'Ana', 'Auditora'),
  revisadaEn: new Date('2026-11-20T15:30:00Z'),
};

//un informe de ejemplo con hallazgos de varios libros, confirmados y descartados; lo usan las pruebas y sirve para ver
//cómo sale el PDF
export function informeEjemplo(
  parcial: Partial<{ confirmar: boolean }> = {},
): InformeAuditoria {
  const confirmar = parcial.confirmar ?? true;
  const observaciones = [
    new Observaciones({
      id: 1,
      cuentaMensualId: 7,
      codigoRegla: validationsCode.V3,
      tipo: validationsType.INTERNA,
      descripcion:
        'El saldo de la fila 4 del libro banco (cuenta 100234/1) es $ 95.000,00 pero debería ser $ 94.500,00.',
      libroOrigen: LibroOrigen.LIBRO_BANCO,
      estado: confirmar
        ? EstadoObservacion.CONFIRMADA
        : EstadoObservacion.DESCARTADA,
      transaccionId: 40,
      valorInformado: 95000,
      valorCalculado: 94500,
      diferencia: 500,
      motivoDescarte: confirmar ? undefined : 'Error de tipeo ya corregido.',
      ...revisada,
    }),
    new Observaciones({
      id: 2,
      cuentaMensualId: 7,
      codigoRegla: validationsCode.C5,
      tipo: validationsType.CRUZAMIENTO,
      descripcion:
        'Los retiros del libro de ingresos y egresos ($ 310.000,25) no coinciden con los del libro banco ($ 309.500,25).',
      libroOrigen: LibroOrigen.INGRESOS_EGRESOS,
      estado: EstadoObservacion.CONFIRMADA,
      valorInformado: 310000.25,
      valorCalculado: 309500.25,
      diferencia: 500,
      ...revisada,
    }),
    new Observaciones({
      id: 3,
      cuentaMensualId: 7,
      codigoRegla: validationsCode.P1,
      tipo: validationsType.INTEGRIDAD,
      descripcion:
        'El cheque 0045 del asiento 12 del RACI no figura en el libro banco.',
      libroOrigen: LibroOrigen.RACI,
      estado: EstadoObservacion.DESCARTADA,
      transaccionRaciId: 120,
      motivoDescarte:
        'El cheque se cobró en el mes siguiente; el responsable lo aclaró con el comprobante. Ñandú, ¿cómo?',
      ...revisada,
    }),
  ];
  const movimientos = new Map<number, MovimientoInforme>([
    [
      1,
      {
        libro: LibroOrigen.LIBRO_BANCO,
        numero: null,
        fecha: '2026-03-12',
        concepto: 'Proveedor de combustible',
        cheque: '0045',
        importes: [
          { etiqueta: 'Retiro', valor: 15000 },
          { etiqueta: 'Saldo', valor: 95000 },
        ],
      },
    ],
    [
      3,
      {
        libro: LibroOrigen.RACI,
        numero: 12,
        fecha: '2026-03-15',
        concepto: 'Pago de servicios de alumbrado',
        cheque: '0045',
        importes: [{ etiqueta: 'Pago', valor: 88000 }],
      },
    ],
  ]);

  return armarInforme({
    cuentaMensualId: 7,
    organismo: {
      id: 1,
      nombre: 'Municipalidad Demo (seed)',
      rubro: 'DESARROLLO_HUMANO',
    },
    ejercicioFiscal: 2026,
    mes: 3,
    estadoFinal: 'CON_OBSERVACIONES',
    presentadaPor: persona(2, 'Rosa', 'Responsable'),
    presentadaEn: new Date('2026-11-10T12:00:00Z'),
    ejecutadaPor: persona(3, 'Ana', 'Auditora'),
    ejecutadaEn: new Date('2026-11-18T13:00:00Z'),
    cerradaPor: persona(3, 'Ana', 'Auditora'),
    cerradaEn: new Date('2026-11-20T16:00:00Z'),
    versionReglas: '17',
    conclusion:
      'Se confirmaron diferencias en el libro banco y en los retiros. Se solicita al responsable la corrección de los saldos.',
    libros: [
      {
        libro: LibroOrigen.LIBRO_BANCO,
        numeroCuentaCte: '100234/1',
        subidoPor: persona(2, 'Rosa', 'Responsable'),
        subidoEn: new Date('2026-11-09T12:00:00Z'),
        hashContenido: 'a'.repeat(64),
      },
      {
        libro: LibroOrigen.INGRESOS_EGRESOS,
        numeroCuentaCte: null,
        subidoPor: persona(2, 'Rosa', 'Responsable'),
        subidoEn: new Date('2026-11-09T12:05:00Z'),
        hashContenido: 'b'.repeat(64),
      },
    ],
    observaciones,
    movimientos,
  });
}
