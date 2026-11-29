import { ESTADOS, MESES } from '@/features/cuentas/constants';
import type { DatosGrafico } from '@/components/charts';
import type {
  EstadoRendiciones,
  EvolucionMensual,
  HallazgosPorCategoria,
  HallazgosPorRegla,
  ProductividadAuditor,
  Reincidencia,
} from '../types';

/** Cuántas rendiciones hay en cada estado, con el nombre que ve la persona. */
export function datosEstados(estados: readonly EstadoRendiciones[]): DatosGrafico {
  return {
    categorias: estados.map((e) => ESTADOS[e.estado]?.label ?? e.estado),
    series: [{ nombre: 'Rendiciones', valores: estados.map((e) => e.cantidad) }],
  };
}

/** Confirmados y descartados por regla: dos series apiladas, una barra por regla. */
export function datosHallazgosPorRegla(
  reglas: readonly HallazgosPorRegla[],
): DatosGrafico {
  return {
    categorias: reglas.map((r) => r.codigoRegla),
    series: [
      { nombre: 'Confirmados', valores: reglas.map((r) => r.confirmados) },
      { nombre: 'Descartados', valores: reglas.map((r) => r.descartados) },
    ],
  };
}

export function datosHallazgosPorCategoria(
  categorias: readonly HallazgosPorCategoria[],
): DatosGrafico {
  return {
    categorias: categorias.map((c) => c.titulo),
    series: [
      { nombre: 'Confirmados', valores: categorias.map((c) => c.confirmados) },
      { nombre: 'Descartados', valores: categorias.map((c) => c.descartados) },
    ],
  };
}

/** El importe en discrepancia de cada mes del ejercicio. */
export function datosEvolucion(
  evolucion: readonly EvolucionMensual[],
): DatosGrafico {
  return {
    categorias: evolucion.map((e) => MESES[e.mes - 1] ?? `Mes ${e.mes}`),
    series: [
      {
        nombre: 'Importe en discrepancia',
        valores: evolucion.map((e) => e.importeEnDiscrepancia),
      },
    ],
  };
}

export function nombreCompleto(p: { nombre: string; apellido: string }): string {
  return `${p.nombre} ${p.apellido}`;
}

/** Auditorías cerradas por auditor. */
export function datosProductividad(
  productividad: readonly ProductividadAuditor[],
): DatosGrafico {
  return {
    categorias: productividad.map((p) => nombreCompleto(p.auditor)),
    series: [
      {
        nombre: 'Auditorías cerradas',
        valores: productividad.map((p) => p.auditoriasCerradas),
      },
    ],
  };
}

export interface MatrizDeReincidencia {
  /** Las reglas que se repitieron, en orden. */
  reglas: { codigo: string; descripcion: string }[];
  filas: {
    organismoId: number;
    organismoNombre: string;
    /** Por código de regla: en cuántos meses se repitió (ausente = no se repitió). */
    meses: Record<string, number>;
  }[];
  /** El mayor valor, para graduar el color de las celdas. */
  maximo: number;
}

/** El orden del motor: V1…V7, C1…C6, P1…P3 y F1. Un código que no conocemos va al final. */
const ORDEN_REGLAS = [
  'V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7',
  'C1', 'C2', 'C3', 'C4', 'C5', 'C6',
  'P1', 'P2', 'P3',
  'F1',
];
const ordenRegla = (codigo: string) => {
  const i = ORDEN_REGLAS.indexOf(codigo);
  return i === -1 ? ORDEN_REGLAS.length : i;
};

/** La reincidencia como grilla organismo × regla. */
export function armarMatriz(
  reincidencias: readonly Reincidencia[],
): MatrizDeReincidencia {
  const reglas = new Map<string, string>();
  const filas = new Map<number, MatrizDeReincidencia['filas'][number]>();

  for (const r of reincidencias) {
    reglas.set(r.codigoRegla, r.descripcion);
    const fila = filas.get(r.organismoId) ?? {
      organismoId: r.organismoId,
      organismoNombre: r.organismoNombre,
      meses: {},
    };
    fila.meses[r.codigoRegla] = r.meses;
    filas.set(r.organismoId, fila);
  }

  return {
    reglas: [...reglas.entries()]
      .map(([codigo, descripcion]) => ({ codigo, descripcion }))
      .sort((a, b) => ordenRegla(a.codigo) - ordenRegla(b.codigo)),
    filas: [...filas.values()].sort((a, b) =>
      a.organismoNombre.localeCompare(b.organismoNombre, 'es'),
    ),
    maximo: Math.max(0, ...reincidencias.map((r) => r.meses)),
  };
}
