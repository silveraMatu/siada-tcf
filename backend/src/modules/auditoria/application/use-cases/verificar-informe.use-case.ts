import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { ContextoActividadPort } from '../../../registro-actividad/application/ports/out/contexto-actividad.port.js';
import {
  RegistroInformesPort,
  type EmisionInforme,
} from '../ports/out/registro-informes.port.js';

export type ResultadoVerificacion =
  { original: true; emision: EmisionInforme } | { original: false };

const CABECERA_PDF = '%PDF-';

//comprueba si un PDF es exactamente uno de los que emitió SIADA: calcula la huella del archivo y la busca en el registro.
//No distingue por qué no coincide (otro documento, un monto cambiado, un archivo vuelto a guardar)
@Injectable()
export class VerificarInformeUseCase {
  constructor(
    private readonly registro: RegistroInformesPort,
    private readonly actividad: ContextoActividadPort,
  ) {}

  async execute(archivo: Buffer): Promise<ResultadoVerificacion> {
    if (
      archivo.subarray(0, CABECERA_PDF.length).toString('latin1') !==
      CABECERA_PDF
    ) {
      throw new BadRequestException('El archivo no es un PDF.');
    }

    const hashSha256 = createHash('sha256').update(archivo).digest('hex');
    const emision = await this.registro.buscarPorHash(hashSha256);

    this.actividad.detalle({ original: emision !== null, hashSha256 });
    if (!emision) return { original: false };

    this.actividad.cuentaMensual(emision.cuentaMensualId);
    this.actividad.detalle({ numeroInforme: emision.id });
    return { original: true, emision };
  }
}
