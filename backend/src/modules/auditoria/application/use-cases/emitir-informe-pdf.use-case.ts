import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { ActorAcceso } from '../../../cuentas/application/services/acceso-cuenta.service.js';
import { ContextoActividadPort } from '../../../registro-actividad/application/ports/out/contexto-actividad.port.js';
import { VERSION_PLANTILLA } from '../../domain/informe/textos-informe.js';
import { GeneradorPdfInformePort } from '../ports/out/generador-informe.port.js';
import { RegistroInformesPort } from '../ports/out/registro-informes.port.js';
import { ObtenerInformeUseCase } from './obtener-informe.use-case.js';

export interface ActorEmisor extends ActorAcceso {
  nombre: string;
  apellido: string;
}

export interface InformePdfEmitido {
  contenido: Buffer;
  numero: number;
  nombreArchivo: string;
}

//«Municipalidad Demo (seed)» → «municipalidad-demo-seed», para un nombre de archivo sin caracteres raros
export function nombreSeguro(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'organismo'
  );
}

//emite el informe en PDF y deja registrada su huella: el archivo no se guarda, pero así se puede comprobar después que
//un PDF es uno de los emitidos y que nadie le cambió un monto
@Injectable()
export class EmitirInformePdfUseCase {
  constructor(
    private readonly obtenerInforme: ObtenerInformeUseCase,
    private readonly generador: GeneradorPdfInformePort,
    private readonly registro: RegistroInformesPort,
    private readonly actividad: ContextoActividadPort,
  ) {}

  async execute(
    cuentaMensualId: number,
    actor: ActorEmisor,
  ): Promise<InformePdfEmitido> {
    const informe = await this.obtenerInforme.execute(cuentaMensualId, actor);

    const numero = await this.registro.reservarNumero();
    const emitidoEn = new Date();
    const contenido = await this.generador.generar(informe, numero, emitidoEn);
    const hashSha256 = createHash('sha256').update(contenido).digest('hex');

    await this.registro.registrar({
      id: numero,
      hashSha256,
      cuentaMensualId,
      organismoNombre: informe.organismo.nombre,
      ejercicioFiscal: informe.ejercicioFiscal,
      mes: informe.mes,
      estadoFinal: informe.estadoFinal,
      emitidoPorId: actor.usuarioId,
      emitidoPorNombre: `${actor.nombre} ${actor.apellido}`,
      emitidoEn,
      versionPlantilla: VERSION_PLANTILLA,
      tamanoBytes: contenido.length,
    });

    this.actividad.cuentaMensual(cuentaMensualId);
    this.actividad.detalle({
      formato: 'PDF',
      numeroInforme: numero,
      hashSha256,
      tamanoBytes: contenido.length,
    });

    const mes = String(informe.mes).padStart(2, '0');
    return {
      contenido,
      numero,
      nombreArchivo: `informe-auditoria-${nombreSeguro(informe.organismo.nombre)}-${informe.ejercicioFiscal}-${mes}.pdf`,
    };
  }
}
