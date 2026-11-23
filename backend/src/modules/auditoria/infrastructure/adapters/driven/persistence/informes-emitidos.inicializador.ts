import { Injectable, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

//TypeORM no declara triggers: se crean (idempotentemente) en cada arranque para que nadie pueda modificar ni borrar la
//huella de un informe emitido, ni siquiera desde una consulta directa
@Injectable()
export class InformesEmitidosInicializador implements OnModuleInit {
  constructor(private readonly dataSource: DataSource) {}

  async onModuleInit(): Promise<void> {
    await this.dataSource.query(`
      CREATE OR REPLACE FUNCTION informes_emitidos_solo_insercion() RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'informes_emitidos es de solo inserción: no se puede modificar ni borrar';
      END;
      $$ LANGUAGE plpgsql
    `);
    await this.dataSource.query(
      `DROP TRIGGER IF EXISTS trg_informes_emitidos_filas ON informes_emitidos`,
    );
    await this.dataSource.query(`
      CREATE TRIGGER trg_informes_emitidos_filas
      BEFORE UPDATE OR DELETE ON informes_emitidos
      FOR EACH ROW EXECUTE FUNCTION informes_emitidos_solo_insercion()
    `);
    await this.dataSource.query(
      `DROP TRIGGER IF EXISTS trg_informes_emitidos_vaciado ON informes_emitidos`,
    );
    await this.dataSource.query(`
      CREATE TRIGGER trg_informes_emitidos_vaciado
      BEFORE TRUNCATE ON informes_emitidos
      FOR EACH STATEMENT EXECUTE FUNCTION informes_emitidos_solo_insercion()
    `);
  }
}
