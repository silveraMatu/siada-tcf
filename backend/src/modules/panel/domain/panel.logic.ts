import { EstadoCuentaMensual } from '../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import { etiquetaRubro } from '../../organismos/domain/enums/rubro.enum.js';
import {
  descripcionRegla,
  validationsCode,
} from '../../auditoria/domain/rules/validations.js';
import type {
  AlertaPanel,
  ConteoEstados,
  EstadoRendiciones,
  FilaHallazgosOrganismo,
  FilaHallazgosRegla,
  FilaOrganismoPanel,
  FilaReincidencia,
  HallazgosPorCategoria,
  HallazgosPorRegla,
  OrganismoRanking,
  ReincidenciaPanel,
  RendicionPendiente,
} from './panel.types.js';

//una rendición lista para auditar que lleva más de estos días sin que nadie la audite dispara una alerta. No es un plazo
//legal (no hay fecha límite definida): es un umbral de seguimiento, fácil de cambiar
export const DIAS_ALERTA_SIN_AUDITAR = 7;

const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

export const ESTADOS_CERRADOS: readonly EstadoCuentaMensual[] = [
  EstadoCuentaMensual.AUDITADA,
  EstadoCuentaMensual.CON_OBSERVACIONES,
];

//el orden en que se muestran los estados de una rendición
export const ESTADOS_EN_ORDEN: readonly EstadoCuentaMensual[] = [
  EstadoCuentaMensual.EN_BORRADOR,
  EstadoCuentaMensual.LISTO_PARA_AUDITAR,
  EstadoCuentaMensual.EN_AUDITORIA,
  EstadoCuentaMensual.AUDITADA,
  EstadoCuentaMensual.CON_OBSERVACIONES,
];

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function nombreDelMes(mes: number): string {
  return MESES[mes - 1] ?? `mes ${mes}`;
}

//las mismas categorías que ve el auditor en su pantalla (por lo que controla cada regla)
const CATEGORIAS: { clave: string; titulo: string; codigos: string[] }[] = [
  { clave: 'saldos', titulo: 'Saldos y sumas', codigos: ['V1', 'V2', 'V3', 'V7'] },
  { clave: 'gasto', titulo: 'Ejecución del gasto', codigos: ['V4', 'V5', 'V6'] },
  {
    clave: 'cruces',
    titulo: 'Cruces de importes',
    codigos: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
  },
  { clave: 'cheques', titulo: 'Cheques', codigos: ['P1', 'P2'] },
  { clave: 'rai', titulo: 'Ingresos del RAI', codigos: ['P3'] },
  { clave: 'fechas', titulo: 'Fechas', codigos: ['F1'] },
];

export function conteoVacio(): ConteoEstados {
  return {
    [EstadoCuentaMensual.EN_BORRADOR]: 0,
    [EstadoCuentaMensual.LISTO_PARA_AUDITAR]: 0,
    [EstadoCuentaMensual.EN_AUDITORIA]: 0,
    [EstadoCuentaMensual.AUDITADA]: 0,
    [EstadoCuentaMensual.CON_OBSERVACIONES]: 0,
  };
}

export function sumarEstados(filas: readonly ConteoEstados[]): ConteoEstados {
  const total = conteoVacio();
  for (const fila of filas) {
    for (const estado of ESTADOS_EN_ORDEN) total[estado] += fila[estado];
  }
  return total;
}

export function estadosEnOrden(conteo: ConteoEstados): EstadoRendiciones[] {
  return ESTADOS_EN_ORDEN.map((estado) => ({
    estado,
    cantidad: conteo[estado],
  }));
}

export function totalRendiciones(conteo: ConteoEstados): number {
  return ESTADOS_EN_ORDEN.reduce((suma, estado) => suma + conteo[estado], 0);
}

export function totalCerradas(conteo: ConteoEstados): number {
  return ESTADOS_CERRADOS.reduce((suma, estado) => suma + conteo[estado], 0);
}

//centavos para no arrastrar errores de punto flotante al sumar importes
export function sumarImportes(importes: readonly number[]): number {
  return importes.reduce((suma, i) => suma + Math.round(i * 100), 0) / 100;
}

export function descripcionDeRegla(codigo: string): string {
  return descripcionRegla[codigo as validationsCode] ?? codigo;
}

//por número dentro de su letra: V1…V7, C1…C6, P1…P3, F1
function compararCodigos(a: string, b: string): number {
  const orden = Object.values(validationsCode) as string[];
  const ia = orden.indexOf(a);
  const ib = orden.indexOf(b);
  if (ia !== -1 && ib !== -1) return ia - ib;
  return a.localeCompare(b, 'es');
}

export function hallazgosPorRegla(
  filas: readonly FilaHallazgosRegla[],
): HallazgosPorRegla[] {
  return filas
    .filter((f) => f.confirmados > 0 || f.descartados > 0)
    .map((f) => ({
      codigoRegla: f.codigoRegla,
      descripcion: descripcionDeRegla(f.codigoRegla),
      confirmados: f.confirmados,
      descartados: f.descartados,
    }))
    .sort((a, b) => compararCodigos(a.codigoRegla, b.codigoRegla));
}

//reparte los hallazgos por lo que controla cada regla; una regla fuera de la tabla va a «Otras reglas». Las categorías
//sin hallazgos se devuelven igual (en cero) para que el gráfico tenga siempre la misma forma
export function hallazgosPorCategoria(
  filas: readonly FilaHallazgosRegla[],
): HallazgosPorCategoria[] {
  const conocidos = new Set(CATEGORIAS.flatMap((c) => c.codigos));
  const definiciones = [
    ...CATEGORIAS,
    { clave: 'otras', titulo: 'Otras reglas', codigos: [] as string[] },
  ];
  return definiciones
    .map(({ clave, titulo, codigos }) => {
      const delGrupo = filas.filter((f) =>
        clave === 'otras' ? !conocidos.has(f.codigoRegla) : codigos.includes(f.codigoRegla),
      );
      return {
        clave,
        titulo,
        confirmados: delGrupo.reduce((s, f) => s + f.confirmados, 0),
        descartados: delGrupo.reduce((s, f) => s + f.descartados, 0),
      };
    })
    .filter((g) => g.clave !== 'otras' || g.confirmados + g.descartados > 0);
}

//ranking de organismos por riesgo: primero el que más importe tiene en discrepancia; si empatan, el que más hallazgos
//confirmados tiene y después el nombre
export function armarRanking(
  organismos: readonly FilaOrganismoPanel[],
  hallazgos: readonly FilaHallazgosOrganismo[],
): OrganismoRanking[] {
  const porOrganismo = new Map(hallazgos.map((h) => [h.organismoId, h]));
  return organismos
    .map((o) => {
      const h = porOrganismo.get(o.organismoId);
      return {
        organismoId: o.organismoId,
        nombre: o.nombre,
        rubro: o.rubro,
        rubroEtiqueta: etiquetaRubro(o.rubro),
        active: o.active,
        auditor: o.auditor,
        rendiciones: totalRendiciones(o.estados),
        rendicionesCerradas: totalCerradas(o.estados),
        hallazgosConfirmados: h?.confirmados ?? 0,
        hallazgosDescartados: h?.descartados ?? 0,
        importeEnDiscrepancia: h?.importe ?? 0,
      };
    })
    .sort(
      (a, b) =>
        b.importeEnDiscrepancia - a.importeEnDiscrepancia ||
        b.hallazgosConfirmados - a.hallazgosConfirmados ||
        a.nombre.localeCompare(b.nombre, 'es'),
    );
}

export function armarReincidencia(
  filas: readonly FilaReincidencia[],
): ReincidenciaPanel[] {
  return filas
    .filter((f) => f.meses >= 2)
    .map((f) => ({
      organismoId: f.organismoId,
      organismoNombre: f.organismoNombre,
      codigoRegla: f.codigoRegla,
      descripcion: descripcionDeRegla(f.codigoRegla),
      meses: f.meses,
    }))
    .sort(
      (a, b) =>
        b.meses - a.meses ||
        a.organismoNombre.localeCompare(b.organismoNombre, 'es') ||
        compararCodigos(a.codigoRegla, b.codigoRegla),
    );
}

export function diasDesde(desde: Date, ahora: Date): number {
  return Math.max(
    0,
    Math.floor((ahora.getTime() - desde.getTime()) / MILISEGUNDOS_POR_DIA),
  );
}

//alertas de seguimiento: los organismos activos sin auditor y las rendiciones listas para auditar que esperan hace
//más de `DIAS_ALERTA_SIN_AUDITAR` días. Primero las más viejas. El texto no habla de plazos: no hay fecha límite
export function armarAlertas(
  organismos: readonly FilaOrganismoPanel[],
  pendientes: readonly RendicionPendiente[],
  ahora: Date,
): AlertaPanel[] {
  const sinAuditor: AlertaPanel[] = organismos
    .filter((o) => o.active && o.auditor === null)
    .map((o) => ({
      tipo: 'SIN_AUDITOR' as const,
      organismoId: o.organismoId,
      organismoNombre: o.nombre,
      cuentaMensualId: null,
      mensaje: `${o.nombre} no tiene auditor asignado.`,
    }))
    .sort((a, b) => a.organismoNombre.localeCompare(b.organismoNombre, 'es'));

  const sinAuditar = pendientes
    .map((p) => ({ pendiente: p, dias: diasDesde(p.presentadaEn, ahora) }))
    .filter(({ dias }) => dias > DIAS_ALERTA_SIN_AUDITAR)
    .sort((a, b) => b.dias - a.dias)
    .map(({ pendiente: p, dias }) => ({
      tipo: 'SIN_AUDITAR' as const,
      organismoId: p.organismoId,
      organismoNombre: p.organismoNombre,
      cuentaMensualId: p.cuentaMensualId,
      mensaje: `La rendición de ${nombreDelMes(p.mes)} de ${p.organismoNombre} lleva ${dias} días sin auditarse.`,
    }));

  return [...sinAuditar, ...sinAuditor];
}
