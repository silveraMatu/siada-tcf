import type {
  ResultadoValidacion,
  ResumenResultados,
} from '../types/auditoria.types';
import { ordenarPorCodigo, resumirResultados } from './resumir-resultados';

export interface GrupoReglas {
  /** Identificador de la categoría, o `otras` para un código que no conocemos. */
  clave: string;
  titulo: string;
  resultados: ResultadoValidacion[];
  resumen: ResumenResultados;
}

/**
 * Categorías de validación por lo que controlan, en el orden en que se muestran.
 *
 * El criterio es de producto y vive acá, no en el motor: al sumar una regla en el backend hay que
 * ubicarla en esta tabla; si falta, se muestra en «Otras reglas» y no se pierde.
 */
const CATEGORIAS: { clave: string; titulo: string; codigos: string[] }[] = [
  {
    clave: 'saldos',
    titulo: 'Saldos y sumas',
    codigos: ['V1', 'V2', 'V3', 'V7'],
  },
  {
    clave: 'gasto',
    titulo: 'Ejecución del gasto',
    codigos: ['V4', 'V5', 'V6'],
  },
  {
    clave: 'cruces',
    titulo: 'Cruces de importes',
    codigos: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
  },
  { clave: 'cheques', titulo: 'Cheques', codigos: ['P1', 'P2'] },
  { clave: 'rai', titulo: 'Ingresos del RAI', codigos: ['P3'] },
  { clave: 'fechas', titulo: 'Fechas', codigos: ['F1'] },
];

/**
 * Reparte las reglas por lo que validan (saldos, gasto, cruces, cheques, ingresos y fechas) y las ordena
 * dentro de cada grupo por número. Un código fuera de la tabla va a «Otras reglas»; un grupo sin reglas
 * no se devuelve.
 */
export function agruparPorCategoria(
  resultados: readonly ResultadoValidacion[],
): GrupoReglas[] {
  const conocidos = new Set(CATEGORIAS.flatMap((c) => c.codigos));
  const definiciones = [
    ...CATEGORIAS,
    { clave: 'otras', titulo: 'Otras reglas', codigos: [] as string[] },
  ];

  return definiciones
    .map(({ clave, titulo, codigos }) => {
      const delGrupo = resultados.filter((r) => {
        const codigo = r.codigoRegla.toUpperCase();
        return clave === 'otras'
          ? !conocidos.has(codigo)
          : codigos.includes(codigo);
      });
      return {
        clave,
        titulo,
        resultados: ordenarPorCodigo(delGrupo),
        resumen: resumirResultados(delGrupo),
      };
    })
    .filter((grupo) => grupo.resultados.length > 0);
}
