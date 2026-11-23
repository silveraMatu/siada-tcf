import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { MovimientosObservadosPort } from '../../../../application/ports/out/movimientos-observados.port.js';
import type { Observaciones } from '../../../../domain/entities/observaciones.domain.js';
import type { MovimientoInforme } from '../../../../domain/informe/informe-auditoria.domain.js';
import { LibroOrigen } from '../../../../domain/rules/validations.js';

type Fila = Record<string, string | number | null>;

const numero = (valor: string | number | null): number | null =>
  valor === null || valor === undefined ? null : Number(valor);
const texto = (valor: string | number | null): string | null =>
  valor === null || valor === undefined || valor === '' ? null : String(valor);

//los importes que no son cero, con su rótulo
function importes(
  fila: Fila,
  rotulos: [columna: string, etiqueta: string][],
): MovimientoInforme['importes'] {
  return rotulos
    .map(([columna, etiqueta]) => ({
      etiqueta,
      valor: numero(fila[columna]) ?? 0,
    }))
    .filter((i) => i.valor !== 0);
}

//Lee, con una consulta por tipo de libro, las filas a las que apuntan las observaciones. Las tablas y columnas son
//constantes de este archivo: el único valor variable son los ids, que van como parámetro
@Injectable()
export class TypeOrmMovimientosObservadosAdapter implements MovimientosObservadosPort {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async cargar(
    observaciones: readonly Observaciones[],
  ): Promise<Map<number, MovimientoInforme>> {
    const resultado = new Map<number, MovimientoInforme>();
    const consultas: Promise<void>[] = [];

    const cargarTipo = (
      idDe: (o: Observaciones) => number | undefined,
      tabla: string,
      columnas: string,
      aMovimiento: (fila: Fila) => MovimientoInforme,
    ) => {
      const porFila = new Map<number, number[]>();
      for (const o of observaciones) {
        const filaId = idDe(o);
        if (filaId === undefined || o.id === undefined) continue;
        porFila.set(filaId, [...(porFila.get(filaId) ?? []), o.id]);
      }
      if (porFila.size === 0) return;
      consultas.push(
        (async () => {
          const filas: Fila[] = await this.dataSource.query(
            `SELECT id, ${columnas} FROM ${tabla} WHERE id = ANY($1::int[])`,
            [[...porFila.keys()]],
          );
          for (const fila of filas) {
            for (const observacionId of porFila.get(Number(fila.id)) ?? []) {
              resultado.set(observacionId, aMovimiento(fila));
            }
          }
        })(),
      );
    };

    cargarTipo(
      (o) => o.transaccionId,
      'transacciones_libro_banco',
      'fecha, cheque, a_la_orden_de, depositos, retiro, saldo',
      (f) => ({
        libro: LibroOrigen.LIBRO_BANCO,
        numero: null,
        fecha: texto(f.fecha),
        concepto: texto(f.a_la_orden_de),
        cheque: texto(f.cheque),
        importes: importes(f, [
          ['depositos', 'Depósitos'],
          ['retiro', 'Retiro'],
          ['saldo', 'Saldo'],
        ]),
      }),
    );
    cargarTipo(
      (o) => o.transaccionIngresoEgresoId,
      'transacciones_ingresos_egresos',
      `fila, fecha, concepto, cheque, caja_debe, caja_haber, caja_saldo, banco_debe, banco_haber, banco_saldo,
       egreso_inc_1, egreso_inc_2, egreso_inc_3, egreso_inc_4, egreso_inc_5, ingreso_municipal, ingreso_otras`,
      (f) => ({
        libro: LibroOrigen.INGRESOS_EGRESOS,
        numero: numero(f.fila),
        fecha: texto(f.fecha),
        concepto: texto(f.concepto),
        cheque: texto(f.cheque),
        importes: importes(f, [
          ['caja_debe', 'Caja debe'],
          ['caja_haber', 'Caja haber'],
          ['caja_saldo', 'Caja saldo'],
          ['banco_debe', 'Banco debe'],
          ['banco_haber', 'Banco haber'],
          ['banco_saldo', 'Banco saldo'],
          ['egreso_inc_1', 'Egreso inc. 1'],
          ['egreso_inc_2', 'Egreso inc. 2'],
          ['egreso_inc_3', 'Egreso inc. 3'],
          ['egreso_inc_4', 'Egreso inc. 4'],
          ['egreso_inc_5', 'Egreso inc. 5'],
          ['ingreso_municipal', 'Ingreso municipal'],
          ['ingreso_otras', 'Otros ingresos'],
        ]),
      }),
    );
    cargarTipo(
      (o) => o.transaccionRaciId,
      'transacciones_raci',
      'asiento, fecha, expediente, concepto, pago_numero_cheque, compromiso_del_mes, devengado_del_mes, pago_del_mes',
      (f) => ({
        libro: LibroOrigen.RACI,
        numero: numero(f.asiento),
        fecha: texto(f.fecha),
        concepto: texto(f.concepto),
        cheque: texto(f.pago_numero_cheque),
        importes: importes(f, [
          ['compromiso_del_mes', 'Compromiso'],
          ['devengado_del_mes', 'Devengado'],
          ['pago_del_mes', 'Pago'],
        ]),
      }),
    );
    cargarTipo(
      (o) => o.transaccionRaiId,
      'transacciones_rai',
      'asiento, fecha, concepto, ingresos_diarios, ingresos_mensuales',
      (f) => ({
        libro: LibroOrigen.RAI,
        numero: numero(f.asiento),
        fecha: texto(f.fecha),
        concepto: texto(f.concepto),
        cheque: null,
        importes: importes(f, [
          ['ingresos_diarios', 'Ingreso del día'],
          ['ingresos_mensuales', 'Acumulado del mes'],
        ]),
      }),
    );

    await Promise.all(consultas);
    return resultado;
  }
}
