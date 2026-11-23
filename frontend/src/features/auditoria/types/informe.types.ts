export type FormatoInforme = 'pdf' | 'excel';

/** Respuesta de `POST /auditoria/informes/verificar`: si el PDF es uno de los emitidos y, de serlo, los datos básicos. */
export interface VerificacionInforme {
  original: boolean;
  informe?: {
    numero: number;
    organismo: string;
    ejercicioFiscal: number;
    mes: number;
    estadoFinal: string;
    emitidoPor: string;
    emitidoEn: string;
  };
}
