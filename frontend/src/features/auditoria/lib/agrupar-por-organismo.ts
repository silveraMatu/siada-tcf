import type { CuentaMensualListada } from '@/features/cuentas/types';

export interface GrupoEjercicio {
  ejercicioFiscal: number;
  /** Los meses de ese ejercicio, el más reciente primero. */
  rendiciones: CuentaMensualListada[];
}

export interface GrupoOrganismo {
  organismoId: number;
  organismoNombre: string;
  /** Todas sus rendiciones pendientes, la más reciente primero. */
  rendiciones: CuentaMensualListada[];
  /** Las mismas rendiciones repartidas por ejercicio fiscal, el más reciente primero. */
  ejercicios: GrupoEjercicio[];
}

function repartirPorEjercicio(
  rendiciones: readonly CuentaMensualListada[],
): GrupoEjercicio[] {
  const porEjercicio = new Map<number, CuentaMensualListada[]>();
  for (const cuenta of rendiciones) {
    const delEjercicio = porEjercicio.get(cuenta.ejercicioFiscal) ?? [];
    delEjercicio.push(cuenta);
    porEjercicio.set(cuenta.ejercicioFiscal, delEjercicio);
  }
  // las rendiciones llegan ya ordenadas, así que cada ejercicio conserva el orden de sus meses
  return [...porEjercicio.entries()]
    .map(([ejercicioFiscal, delEjercicio]) => ({
      ejercicioFiscal,
      rendiciones: delEjercicio,
    }))
    .sort((a, b) => b.ejercicioFiscal - a.ejercicioFiscal);
}

/**
 * Agrupa las rendiciones por organismo (orden alfabético) y, dentro de cada uno, por ejercicio fiscal; en
 * ambos casos de más nuevo a más viejo.
 */
export function agruparPorOrganismo(
  cuentas: readonly CuentaMensualListada[],
): GrupoOrganismo[] {
  const grupos = new Map<number, Omit<GrupoOrganismo, 'ejercicios'>>();

  for (const cuenta of cuentas) {
    const grupo = grupos.get(cuenta.organismoId) ?? {
      organismoId: cuenta.organismoId,
      organismoNombre: cuenta.organismoNombre,
      rendiciones: [],
    };
    grupo.rendiciones.push(cuenta);
    grupos.set(cuenta.organismoId, grupo);
  }

  return [...grupos.values()]
    .map((grupo) => {
      const rendiciones = [...grupo.rendiciones].sort(
        (a, b) => b.ejercicioFiscal - a.ejercicioFiscal || b.mes - a.mes,
      );
      return {
        ...grupo,
        rendiciones,
        ejercicios: repartirPorEjercicio(rendiciones),
      };
    })
    .sort((a, b) => a.organismoNombre.localeCompare(b.organismoNombre, 'es'));
}
