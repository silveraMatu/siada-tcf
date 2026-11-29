import { Injectable } from '@nestjs/common';
import { InjectEntityManager } from '@nestjs/typeorm';
import type { EntityManager } from 'typeorm';
import { cargarResumenesPersona } from '../../../../../../common/resumen-persona.js';
import { EstadoCuentaMensual } from '../../../../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import type { LibroOrigen } from '../../../../../auditoria/domain/rules/validations.js';
import { PanelRepositoryPort } from '../../../../application/ports/out/panel-repository.port.js';
import { conteoVacio } from '../../../../domain/panel.logic.js';
import type {
  FilaHallazgoConfirmado,
  FilaHallazgosOrganismo,
  FilaHallazgosRegla,
  FilaOrganismoPanel,
  FilaProductividad,
  FilaReincidencia,
  FilaRendicionOrganismo,
  PersonaPanel,
  RendicionPendiente,
} from '../../../../domain/panel.types.js';

//La última ejecución de cada rendición (la de mayor id: una cuenta puede tener una por cada versión de las reglas).
//Es lo único que cuenta el panel: las anteriores son historial
const ULTIMA_EJECUCION = `
  SELECT DISTINCT ON (e.cuenta_mensual_id)
    e.id, e.cuenta_mensual_id, e.cerrada_en, e.cerrada_por_id
  FROM ejecuciones_auditoria e
  ORDER BY e.cuenta_mensual_id, e.id DESC
`;

const aNumero = (valor: unknown): number => Number(valor ?? 0);
const aNumeroONull = (valor: unknown): number | null =>
  valor === null || valor === undefined ? null : Number(valor);

//Solo SQL de lectura con las columnas escritas a mano: lo único que varía son los parámetros ($1…), nunca el texto.
//Las agregaciones llegan de Postgres como texto (COUNT y SUM), de ahí las conversiones
@Injectable()
export class TypeOrmPanelRepositoryAdapter implements PanelRepositoryPort {
  constructor(
    @InjectEntityManager() private readonly manager: EntityManager,
  ) {}

  async ejerciciosConRendiciones(organismoId?: number): Promise<number[]> {
    const filas: { ejercicio: number }[] = await this.manager.query(
      `SELECT DISTINCT ca.ejercicio_fiscal AS ejercicio
       FROM cuentas_anuales ca
       JOIN cuentas_mensuales cm ON cm.cuenta_anual_id = ca.id
       WHERE ($1::int IS NULL OR ca.organismo_id = $1)
       ORDER BY ejercicio DESC`,
      [organismoId ?? null],
    );
    return filas.map((f) => aNumero(f.ejercicio));
  }

  async resumenOrganismos(ejercicioFiscal: number): Promise<FilaOrganismoPanel[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `SELECT o.id AS "organismoId", o.nombre, o.rubro, o.active,
              u.id AS "auditorId", u.nombre AS "auditorNombre", u.apellido AS "auditorApellido",
              COUNT(cm.id) FILTER (WHERE cm.estado = 'EN_BORRADOR') AS "enBorrador",
              COUNT(cm.id) FILTER (WHERE cm.estado = 'LISTO_PARA_AUDITAR') AS "listo",
              COUNT(cm.id) FILTER (WHERE cm.estado = 'EN_AUDITORIA') AS "enAuditoria",
              COUNT(cm.id) FILTER (WHERE cm.estado = 'AUDITADA') AS "auditada",
              COUNT(cm.id) FILTER (WHERE cm.estado = 'CON_OBSERVACIONES') AS "conObservaciones"
       FROM organismos o
       LEFT JOIN usuarios u ON u.id = o.auditor_id
       LEFT JOIN cuentas_anuales ca ON ca.organismo_id = o.id AND ca.ejercicio_fiscal = $1
       LEFT JOIN cuentas_mensuales cm ON cm.cuenta_anual_id = ca.id
       GROUP BY o.id, o.nombre, o.rubro, o.active, u.id, u.nombre, u.apellido
       ORDER BY o.nombre`,
      [ejercicioFiscal],
    );
    return filas.map((f) => ({
      organismoId: aNumero(f.organismoId),
      nombre: String(f.nombre),
      rubro: String(f.rubro),
      active: f.active === true,
      auditor: this.persona(f.auditorId, f.auditorNombre, f.auditorApellido),
      estados: {
        [EstadoCuentaMensual.EN_BORRADOR]: aNumero(f.enBorrador),
        [EstadoCuentaMensual.LISTO_PARA_AUDITAR]: aNumero(f.listo),
        [EstadoCuentaMensual.EN_AUDITORIA]: aNumero(f.enAuditoria),
        [EstadoCuentaMensual.AUDITADA]: aNumero(f.auditada),
        [EstadoCuentaMensual.CON_OBSERVACIONES]: aNumero(f.conObservaciones),
      },
    }));
  }

  async hallazgosPorOrganismo(
    ejercicioFiscal: number,
  ): Promise<FilaHallazgosOrganismo[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT ca.organismo_id AS "organismoId",
              COUNT(*) FILTER (WHERE o.estado = 'CONFIRMADA') AS confirmados,
              COUNT(*) FILTER (WHERE o.estado = 'DESCARTADA') AS descartados,
              COALESCE(SUM(o.diferencia) FILTER (WHERE o.estado = 'CONFIRMADA'), 0) AS importe
       FROM ultima v
       JOIN observaciones o ON o.ejecucion_id = v.id
       JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       WHERE v.cerrada_en IS NOT NULL AND ca.ejercicio_fiscal = $1
       GROUP BY ca.organismo_id`,
      [ejercicioFiscal],
    );
    return filas.map((f) => ({
      organismoId: aNumero(f.organismoId),
      confirmados: aNumero(f.confirmados),
      descartados: aNumero(f.descartados),
      importe: aNumero(f.importe),
    }));
  }

  async hallazgosPorRegla(
    ejercicioFiscal: number,
    organismoId?: number,
  ): Promise<FilaHallazgosRegla[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT o.codigo_regla AS "codigoRegla",
              COUNT(*) FILTER (WHERE o.estado = 'CONFIRMADA') AS confirmados,
              COUNT(*) FILTER (WHERE o.estado = 'DESCARTADA') AS descartados
       FROM ultima v
       JOIN observaciones o ON o.ejecucion_id = v.id
       JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       WHERE v.cerrada_en IS NOT NULL AND ca.ejercicio_fiscal = $1
         AND ($2::int IS NULL OR ca.organismo_id = $2)
       GROUP BY o.codigo_regla`,
      [ejercicioFiscal, organismoId ?? null],
    );
    return filas.map((f) => ({
      codigoRegla: String(f.codigoRegla),
      confirmados: aNumero(f.confirmados),
      descartados: aNumero(f.descartados),
    }));
  }

  async productividadAuditores(
    ejercicioFiscal: number,
  ): Promise<FilaProductividad[]> {
    const [llevan, cerraron]: Record<string, unknown>[][] = await Promise.all([
      this.manager.query(
        `SELECT u.id, u.nombre, u.apellido, COUNT(o.id) AS organismos
         FROM organismos o
         JOIN usuarios u ON u.id = o.auditor_id
         WHERE o.active
         GROUP BY u.id, u.nombre, u.apellido`,
      ),
      this.manager.query(
        `WITH ultima AS (${ULTIMA_EJECUCION})
         SELECT u.id, u.nombre, u.apellido, COUNT(*) AS cerradas,
                AVG(EXTRACT(EPOCH FROM (v.cerrada_en - cm.presentada_en)) / 86400.0) AS dias
         FROM ultima v
         JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
         JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
         JOIN usuarios u ON u.id = v.cerrada_por_id
         WHERE v.cerrada_en IS NOT NULL AND ca.ejercicio_fiscal = $1
         GROUP BY u.id, u.nombre, u.apellido`,
        [ejercicioFiscal],
      ),
    ]);

    const porAuditor = new Map<number, FilaProductividad>();
    for (const f of llevan) {
      const id = aNumero(f.id);
      porAuditor.set(id, {
        auditor: { id, nombre: String(f.nombre), apellido: String(f.apellido) },
        organismos: aNumero(f.organismos),
        auditoriasCerradas: 0,
        diasPromedioCierre: null,
      });
    }
    for (const f of cerraron) {
      const id = aNumero(f.id);
      const dias = aNumeroONull(f.dias);
      const previa = porAuditor.get(id);
      porAuditor.set(id, {
        auditor: previa?.auditor ?? {
          id,
          nombre: String(f.nombre),
          apellido: String(f.apellido),
        },
        organismos: previa?.organismos ?? 0,
        auditoriasCerradas: aNumero(f.cerradas),
        diasPromedioCierre: dias === null ? null : Math.round(dias * 10) / 10,
      });
    }
    return [...porAuditor.values()];
  }

  async reincidencias(ejercicioFiscal: number): Promise<FilaReincidencia[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT ca.organismo_id AS "organismoId", org.nombre AS "organismoNombre",
              o.codigo_regla AS "codigoRegla", COUNT(DISTINCT cm.mes) AS meses
       FROM ultima v
       JOIN observaciones o ON o.ejecucion_id = v.id
       JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       JOIN organismos org ON org.id = ca.organismo_id
       WHERE v.cerrada_en IS NOT NULL AND o.estado = 'CONFIRMADA' AND ca.ejercicio_fiscal = $1
       GROUP BY ca.organismo_id, org.nombre, o.codigo_regla
       HAVING COUNT(DISTINCT cm.mes) >= 2`,
      [ejercicioFiscal],
    );
    return filas.map((f) => ({
      organismoId: aNumero(f.organismoId),
      organismoNombre: String(f.organismoNombre),
      codigoRegla: String(f.codigoRegla),
      meses: aNumero(f.meses),
    }));
  }

  async rendicionesSinAuditar(
    ejercicioFiscal: number,
  ): Promise<RendicionPendiente[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `SELECT cm.id AS "cuentaMensualId", cm.mes, cm.presentada_en AS "presentadaEn",
              org.id AS "organismoId", org.nombre AS "organismoNombre"
       FROM cuentas_mensuales cm
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       JOIN organismos org ON org.id = ca.organismo_id
       WHERE cm.estado = 'LISTO_PARA_AUDITAR' AND cm.presentada_en IS NOT NULL
         AND org.active AND ca.ejercicio_fiscal = $1`,
      [ejercicioFiscal],
    );
    return filas.map((f) => ({
      cuentaMensualId: aNumero(f.cuentaMensualId),
      organismoId: aNumero(f.organismoId),
      organismoNombre: String(f.organismoNombre),
      mes: aNumero(f.mes),
      presentadaEn: new Date(f.presentadaEn as string | Date),
    }));
  }

  async buscarOrganismo(organismoId: number): Promise<FilaOrganismoPanel | null> {
    const [fila]: Record<string, unknown>[] = await this.manager.query(
      `SELECT o.id AS "organismoId", o.nombre, o.rubro, o.active,
              u.id AS "auditorId", u.nombre AS "auditorNombre", u.apellido AS "auditorApellido"
       FROM organismos o
       LEFT JOIN usuarios u ON u.id = o.auditor_id
       WHERE o.id = $1`,
      [organismoId],
    );
    if (!fila) return null;
    return {
      organismoId: aNumero(fila.organismoId),
      nombre: String(fila.nombre),
      rubro: String(fila.rubro),
      active: fila.active === true,
      auditor: this.persona(
        fila.auditorId,
        fila.auditorNombre,
        fila.auditorApellido,
      ),
      estados: conteoVacio(),
    };
  }

  async rendicionesDelOrganismo(
    organismoId: number,
    ejercicioFiscal: number,
  ): Promise<FilaRendicionOrganismo[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT cm.id AS "cuentaMensualId", cm.mes, cm.estado, v.cerrada_en AS "cerradaEn",
              COUNT(o.id) FILTER (WHERE o.estado = 'CONFIRMADA' AND v.cerrada_en IS NOT NULL) AS confirmados,
              COUNT(o.id) FILTER (WHERE o.estado = 'DESCARTADA' AND v.cerrada_en IS NOT NULL) AS descartados,
              COALESCE(SUM(o.diferencia) FILTER (WHERE o.estado = 'CONFIRMADA' AND v.cerrada_en IS NOT NULL), 0) AS importe
       FROM cuentas_anuales ca
       JOIN cuentas_mensuales cm ON cm.cuenta_anual_id = ca.id
       LEFT JOIN ultima v ON v.cuenta_mensual_id = cm.id
       LEFT JOIN observaciones o ON o.ejecucion_id = v.id
       WHERE ca.organismo_id = $1 AND ca.ejercicio_fiscal = $2
       GROUP BY cm.id, cm.mes, cm.estado, v.cerrada_en
       ORDER BY cm.mes`,
      [organismoId, ejercicioFiscal],
    );
    return filas.map((f) => ({
      cuentaMensualId: aNumero(f.cuentaMensualId),
      mes: aNumero(f.mes),
      estado: f.estado as EstadoCuentaMensual,
      cerradaEn: f.cerradaEn ? new Date(f.cerradaEn as string | Date) : null,
      confirmados: aNumero(f.confirmados),
      descartados: aNumero(f.descartados),
      importe: aNumero(f.importe),
    }));
  }

  async hallazgosConfirmados(
    organismoId: number,
    ejercicioFiscal: number,
  ): Promise<FilaHallazgoConfirmado[]> {
    const filas: Record<string, unknown>[] = await this.manager.query(
      `WITH ultima AS (${ULTIMA_EJECUCION})
       SELECT o.id, cm.id AS "cuentaMensualId", cm.mes, o.codigo_regla AS "codigoRegla",
              o.libro_origen AS "libroOrigen", o.descripcion,
              o.valor_informado AS "valorInformado", o.valor_calculado AS "valorCalculado",
              o.diferencia, o.revisada_por_id AS "revisadaPorId", o.revisada_en AS "revisadaEn"
       FROM ultima v
       JOIN observaciones o ON o.ejecucion_id = v.id
       JOIN cuentas_mensuales cm ON cm.id = v.cuenta_mensual_id
       JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
       WHERE v.cerrada_en IS NOT NULL AND o.estado = 'CONFIRMADA'
         AND ca.organismo_id = $1 AND ca.ejercicio_fiscal = $2
       ORDER BY cm.mes, o.id`,
      [organismoId, ejercicioFiscal],
    );
    const personas = await cargarResumenesPersona(
      this.manager,
      filas.map((f) => aNumeroONull(f.revisadaPorId)),
    );
    return filas.map((f) => ({
      id: aNumero(f.id),
      cuentaMensualId: aNumero(f.cuentaMensualId),
      mes: aNumero(f.mes),
      codigoRegla: String(f.codigoRegla),
      libroOrigen: f.libroOrigen as LibroOrigen,
      descripcion: String(f.descripcion),
      valorInformado: aNumeroONull(f.valorInformado),
      valorCalculado: aNumeroONull(f.valorCalculado),
      diferencia: aNumeroONull(f.diferencia),
      revisadaPor: personas.get(aNumero(f.revisadaPorId)) ?? null,
      revisadaEn: f.revisadaEn ? new Date(f.revisadaEn as string | Date) : null,
    }));
  }

  private persona(
    id: unknown,
    nombre: unknown,
    apellido: unknown,
  ): PersonaPanel | null {
    if (id === null || id === undefined) return null;
    return { id: aNumero(id), nombre: String(nombre), apellido: String(apellido) };
  }
}
