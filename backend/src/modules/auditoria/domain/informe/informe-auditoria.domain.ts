import type { ResumenPersona } from '../../../../common/resumen-persona.js';
import type {
  LibroOrigen,
  validationsCode,
  validationsType,
} from '../rules/validations.js';

export type EstadoFinalInforme = 'AUDITADA' | 'CON_OBSERVACIONES';

//la fila del libro en la que falló un hallazgo, con lo que hace falta para entenderlo sin abrir el libro
export interface MovimientoInforme {
  libro: LibroOrigen;
  //fila (ingresos y egresos) o asiento (RACI y RAI); null si el libro no lo trae
  numero: number | null;
  fecha: string | null;
  concepto: string | null;
  cheque: string | null;
  //los importes de la fila que no son cero, con su rótulo («Depósitos», «Retiro», …)
  importes: { etiqueta: string; valor: number }[];
}

export interface HallazgoInforme {
  codigoRegla: validationsCode;
  descripcionRegla: string;
  tipo: validationsType;
  libroOrigen: LibroOrigen;
  descripcion: string;
  decision: 'CONFIRMADA' | 'DESCARTADA';
  valorInformado: number | null;
  valorCalculado: number | null;
  diferencia: number | null;
  motivoDescarte: string | null;
  revisadaPor: ResumenPersona | null;
  revisadaEn: Date | null;
  //null en los cruces, que son de toda la rendición y no de una fila
  movimiento: MovimientoInforme | null;
}

export interface LibroInforme {
  libro: LibroOrigen;
  numeroCuentaCte: string | null;
  subidoPor: ResumenPersona | null;
  subidoEn: Date | null;
  hashContenido: string | null;
}

export interface ResumenInforme {
  confirmadas: number;
  descartadas: number;
  //suma de la diferencia de las confirmadas: no descuenta los casos en que varias reglas señalan el mismo error
  diferenciaConfirmadas: number;
  porRegla: {
    codigoRegla: validationsCode;
    descripcionRegla: string;
    confirmadas: number;
    descartadas: number;
  }[];
}

//todo lo que dice el informe de una auditoría cerrada; es dominio puro y no cambia mientras la auditoría esté cerrada
export interface InformeAuditoria {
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
  resumen: ResumenInforme;
  confirmadas: HallazgoInforme[];
  descartadas: HallazgoInforme[];
}
