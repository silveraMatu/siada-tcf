import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  RegistroInformesPort,
  type EmisionInforme,
} from '../../../../application/ports/out/registro-informes.port.js';
import { InformeEmitidoEntity } from '../../../entities/informe-emitido.entity.js';

@Injectable()
export class TypeOrmRegistroInformesAdapter implements RegistroInformesPort {
  constructor(
    @InjectRepository(InformeEmitidoEntity)
    private readonly repository: Repository<InformeEmitidoEntity>,
  ) {}

  async reservarNumero(): Promise<number> {
    //la secuencia de la clave primaria: el N.º queda reservado aunque la emisión después falle
    const filas: { numero: string }[] = await this.repository.query(
      `SELECT nextval(pg_get_serial_sequence('informes_emitidos', 'id')) AS numero`,
    );
    return Number(filas[0].numero);
  }

  async registrar(emision: EmisionInforme): Promise<void> {
    //INSERT explícito: `repository.insert` descarta el `id` de una columna autoincremental y usaría el siguiente de la
    //secuencia, con lo que el N.º impreso en el PDF no coincidiría con el del registro
    await this.repository.query(
      `INSERT INTO informes_emitidos
         (id, hash_sha256, cuenta_mensual_id, organismo_nombre, ejercicio_fiscal, mes, estado_final,
          emitido_por_id, emitido_por_nombre, emitido_en, version_plantilla, tamano_bytes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        emision.id,
        emision.hashSha256,
        emision.cuentaMensualId,
        emision.organismoNombre,
        emision.ejercicioFiscal,
        emision.mes,
        emision.estadoFinal,
        emision.emitidoPorId,
        emision.emitidoPorNombre,
        emision.emitidoEn,
        emision.versionPlantilla,
        emision.tamanoBytes,
      ],
    );
  }

  async buscarPorHash(hashSha256: string): Promise<EmisionInforme | null> {
    const fila = await this.repository.findOneBy({ hashSha256 });
    if (!fila) return null;
    return {
      id: fila.id,
      hashSha256: fila.hashSha256,
      cuentaMensualId: fila.cuentaMensualId,
      organismoNombre: fila.organismoNombre,
      ejercicioFiscal: fila.ejercicioFiscal,
      mes: fila.mes,
      estadoFinal: fila.estadoFinal,
      emitidoPorId: fila.emitidoPorId,
      emitidoPorNombre: fila.emitidoPorNombre,
      emitidoEn: fila.emitidoEn,
      versionPlantilla: fila.versionPlantilla,
      tamanoBytes: fila.tamanoBytes,
    };
  }
}
