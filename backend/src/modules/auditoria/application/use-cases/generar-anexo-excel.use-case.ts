import { Injectable } from '@nestjs/common';
import { ContextoActividadPort } from '../../../registro-actividad/application/ports/out/contexto-actividad.port.js';
import { GeneradorExcelInformePort } from '../ports/out/generador-informe.port.js';
import {
  nombreSeguro,
  type ActorEmisor,
} from './emitir-informe-pdf.use-case.js';
import { ObtenerInformeUseCase } from './obtener-informe.use-case.js';

export interface AnexoExcelGenerado {
  contenido: Buffer;
  nombreArchivo: string;
}

//el anexo de datos del informe: una fila por hallazgo para filtrar y ordenar; no se verifica (un Excel se edita con facilidad)
@Injectable()
export class GenerarAnexoExcelUseCase {
  constructor(
    private readonly obtenerInforme: ObtenerInformeUseCase,
    private readonly generador: GeneradorExcelInformePort,
    private readonly actividad: ContextoActividadPort,
  ) {}

  async execute(
    cuentaMensualId: number,
    actor: ActorEmisor,
  ): Promise<AnexoExcelGenerado> {
    const informe = await this.obtenerInforme.execute(cuentaMensualId, actor);
    const contenido = await this.generador.generar(informe);

    this.actividad.cuentaMensual(cuentaMensualId);
    this.actividad.detalle({ formato: 'XLSX', tamanoBytes: contenido.length });

    const mes = String(informe.mes).padStart(2, '0');
    return {
      contenido,
      nombreArchivo: `anexo-informe-${nombreSeguro(informe.organismo.nombre)}-${informe.ejercicioFiscal}-${mes}.xlsx`,
    };
  }
}
