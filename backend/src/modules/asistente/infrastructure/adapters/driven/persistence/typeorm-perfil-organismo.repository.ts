import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { PerfilOrganismoRepositoryPort } from '../../../../application/ports/out/perfil-organismo-repository.port.js';
import type {
  FilaPerfilCierre,
  FilaPerfilRegla,
} from '../../../../domain/perfil-organismo.js';

//La última ejecución de cada rendición (la de mayor id: una cuenta puede tener una por cada versión de las reglas)
const ULTIMA_EJECUCION = `
  SELECT DISTINCT ON (e.cuenta_mensual_id)
    e.id, e.cuenta_mensual_id, e.cerrada_en
  FROM ejecuciones_auditoria e
  ORDER BY e.cuenta_mensual_id, e.id DESC
`;

const aNumero = (valor: unknown): number => Number(valor ?? 0);

//Solo SQL de lectura con las columnas escritas a mano: lo único que varía son los parámetros ($1), nunca el texto.
//Las agregaciones llegan de Postgres como texto (COUNT), de ahí las conversiones
@Injectable()
export class TypeOrmPerfilOrganismoRepositoryAdapter implements PerfilOrganismoRepositoryPort {
  constructor(@InjectEntityManager() private readonly manager: EntityManager) {}

  async reglas(organismoId: number): Promise<FilaPerfilRegla[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT o.codigo_regla AS "codigoRegla",
              COUNT(*) FILTER (WHERE o.estado = 'CONFIRMADA') AS confirmados,
              COUNT(*) FILTER (WHERE o.estado = 'DESCARTADA') AS descartados,
              COUNT(DISTINCT ca.ejercicio_fiscal * 100 + cm.mes)
                FILTER (WHERE o.estado = 'CONFIRMADA') AS meses
       FROM ultima v
       JOIN observaciones o ON o.ejecucion_id = v.id
       JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       WHERE v.cerrada_en IS NOT NULL AND ca.organismo_id = $1
       GROUP BY o.codigo_regla`,
      [organismoId],
    );
    return filas.map((f) => ({
      codigoRegla: String(f.codigoRegla),
      confirmados: aNumero(f.confirmados),
      descartados: aNumero(f.descartados),
      meses: aNumero(f.meses),
    }));
  }

  async cierres(organismoId: number): Promise<FilaPerfilCierre[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT ca.ejercicio_fiscal AS "ejercicioFiscal", cm.mes,
              COUNT(o.id) FILTER (WHERE o.estado = 'CONFIRMADA') AS confirmados
       FROM ultima v
       JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       LEFT JOIN observaciones o ON o.ejecucion_id = v.id
       WHERE v.cerrada_en IS NOT NULL AND ca.organismo_id = $1
       GROUP BY ca.ejercicio_fiscal, cm.mes
       ORDER BY ca.ejercicio_fiscal, cm.mes`,
      [organismoId],
    );
    return filas.map((f) => ({
      ejercicioFiscal: aNumero(f.ejercicioFiscal),
      mes: aNumero(f.mes),
      confirmados: aNumero(f.confirmados),
    }));
  }
}
