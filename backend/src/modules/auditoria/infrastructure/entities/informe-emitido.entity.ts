import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

//huella de cada informe PDF emitido (no el archivo). Es de solo inserción, como la bitácora, y no tiene claves foráneas a
//propósito: guarda lo que pasó tal como era, con el nombre del organismo y de quien lo emitió en ese momento
@Entity('informes_emitidos')
export class InformeEmitidoEntity {
  //el N.º que sale impreso en el informe
  @PrimaryGeneratedColumn()
  id: number;

  @Index('IDX_informes_emitidos_hash')
  @Column({ type: 'char', length: 64, name: 'hash_sha256' })
  hashSha256: string;

  @Column({ type: 'int', name: 'cuenta_mensual_id' })
  cuentaMensualId: number;

  @Column({ type: 'varchar', length: 255, name: 'organismo_nombre' })
  organismoNombre: string;

  @Column({ type: 'int', name: 'ejercicio_fiscal' })
  ejercicioFiscal: number;

  @Column({ type: 'int' })
  mes: number;

  @Column({ type: 'varchar', length: 30, name: 'estado_final' })
  estadoFinal: string;

  @Column({ type: 'int', name: 'emitido_por_id' })
  emitidoPorId: number;

  @Column({ type: 'varchar', length: 255, name: 'emitido_por_nombre' })
  emitidoPorNombre: string;

  @Column({ type: 'timestamptz', name: 'emitido_en' })
  emitidoEn: Date;

  @Column({ type: 'varchar', length: 10, name: 'version_plantilla' })
  versionPlantilla: string;

  @Column({ type: 'int', name: 'tamano_bytes' })
  tamanoBytes: number;
}
