import type { ResumenPersona } from '../../../../common/resumen-persona.js';
import type { Observaciones } from '../entities/observaciones.domain.js';
import { aCentavos } from '../rules/montos.js';
import {
  descripcionRegla,
  EstadoObservacion,
  validationsCode,
} from '../rules/validations.js';
import type {
  EstadoFinalInforme,
  HallazgoInforme,
  InformeAuditoria,
  LibroInforme,
  MovimientoInforme,
  ResumenInforme,
} from './informe-auditoria.domain.js';

export interface EntradaInforme {
  cuentaMensualId: number;
  organismo: { id: number; nombre: string; rubro: string };
  ejercicioFiscal: number;
  mes: number;
  estadoFinal: EstadoFinalInforme;
  presentadaPor: ResumenPersona | null;
  presentadaEn: Date | null;
  ejecutadaPor: ResumenPersona | null;
  ejecutadaEn: Date | null;
  cerradaPor: ResumenPersona | null;
  cerradaEn: Date | null;
  versionReglas: string;
  conclusion: string;
  libros: LibroInforme[];
  //las de la última ejecución, ya revisadas
  observaciones: Observaciones[];
  //el movimiento de cada observación que apunta a una fila, por id de observación
  movimientos: Map<number, MovimientoInforme>;
}

const ORDEN_REGLAS = Object.values(validationsCode);

function aHallazgo(
  observacion: Observaciones,
  decision: 'CONFIRMADA' | 'DESCARTADA',
  movimientos: Map<number, MovimientoInforme>,
): HallazgoInforme {
  return {
    codigoRegla: observacion.codigoRegla,
    descripcionRegla: descripcionRegla[observacion.codigoRegla],
    tipo: observacion.tipo,
    libroOrigen: observacion.libroOrigen,
    descripcion: observacion.descripcion,
    decision,
    valorInformado: observacion.valorInformado ?? null,
    valorCalculado: observacion.valorCalculado ?? null,
    diferencia: observacion.diferencia ?? null,
    motivoDescarte: observacion.motivoDescarte ?? null,
    revisadaPor: observacion.revisadaPor ?? null,
    revisadaEn: observacion.revisadaEn ?? null,
    movimiento:
      observacion.id === undefined
        ? null
        : (movimientos.get(observacion.id) ?? null),
  };
}

//por regla y, dentro de ella, en el orden en que se guardaron
function ordenar(hallazgos: HallazgoInforme[]): HallazgoInforme[] {
  return [...hallazgos].sort(
    (a, b) =>
      ORDEN_REGLAS.indexOf(a.codigoRegla) - ORDEN_REGLAS.indexOf(b.codigoRegla),
  );
}

function resumir(
  confirmadas: HallazgoInforme[],
  descartadas: HallazgoInforme[],
): ResumenInforme {
  const centavos = confirmadas.reduce(
    (suma, h) => suma + aCentavos(h.diferencia ?? 0),
    0,
  );
  const porRegla = ORDEN_REGLAS.map((codigoRegla) => ({
    codigoRegla,
    descripcionRegla: descripcionRegla[codigoRegla],
    confirmadas: confirmadas.filter((h) => h.codigoRegla === codigoRegla)
      .length,
    descartadas: descartadas.filter((h) => h.codigoRegla === codigoRegla)
      .length,
  })).filter((r) => r.confirmadas > 0 || r.descartadas > 0);
  return {
    confirmadas: confirmadas.length,
    descartadas: descartadas.length,
    diferenciaConfirmadas: centavos / 100,
    porRegla,
  };
}

//junta los datos ya leídos en el informe; las observaciones que siguieran abiertas no entran (el cierre exige que no queden)
export function armarInforme(entrada: EntradaInforme): InformeAuditoria {
  const confirmadas = ordenar(
    entrada.observaciones
      .filter((o) => o.estado === EstadoObservacion.CONFIRMADA)
      .map((o) => aHallazgo(o, 'CONFIRMADA', entrada.movimientos)),
  );
  const descartadas = ordenar(
    entrada.observaciones
      .filter((o) => o.estado === EstadoObservacion.DESCARTADA)
      .map((o) => aHallazgo(o, 'DESCARTADA', entrada.movimientos)),
  );
  return {
    cuentaMensualId: entrada.cuentaMensualId,
    organismo: entrada.organismo,
    ejercicioFiscal: entrada.ejercicioFiscal,
    mes: entrada.mes,
    estadoFinal: entrada.estadoFinal,
    presentadaPor: entrada.presentadaPor,
    presentadaEn: entrada.presentadaEn,
    ejecutadaPor: entrada.ejecutadaPor,
    ejecutadaEn: entrada.ejecutadaEn,
    cerradaPor: entrada.cerradaPor,
    cerradaEn: entrada.cerradaEn,
    versionReglas: entrada.versionReglas,
    conclusion: entrada.conclusion,
    libros: entrada.libros,
    resumen: resumir(confirmadas, descartadas),
    confirmadas,
    descartadas,
  };
}
