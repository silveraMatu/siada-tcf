import type { Observaciones } from '../../../domain/entities/observaciones.domain.js';
import type { MovimientoInforme } from '../../../domain/informe/informe-auditoria.domain.js';

export abstract class MovimientosObservadosPort {
  //la fila de cada observación que apunta a una (banco, ingresos y egresos, RACI o RAI), por id de observación; los
  //cruces, que son de toda la rendición, no figuran
  abstract cargar(
    observaciones: readonly Observaciones[],
  ): Promise<Map<number, MovimientoInforme>>;
}
