import type { InformeAuditoria } from '../../../domain/informe/informe-auditoria.domain.js';

export abstract class GeneradorPdfInformePort {
  //el informe oficial; `numero` es el N.º de emisión que queda impreso para poder verificarlo después
  abstract generar(
    informe: InformeAuditoria,
    numero: number,
    emitidoEn: Date,
  ): Promise<Buffer>;
}

export abstract class GeneradorExcelInformePort {
  abstract generar(informe: InformeAuditoria): Promise<Buffer>;
}
