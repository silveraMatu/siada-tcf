import type { PerfilOrganismo } from '../types';

/** Cuántas preguntas se sugieren como máximo. */
export const MAX_SUGERENCIAS = 4;

/**
 * Preguntas sugeridas a partir de lo que el historial del organismo destaca: las reincidencias, lo que suele
 * descartarse y la tendencia. Completa con `generales` hasta llegar al máximo. Los textos de las reglas vienen del
 * servidor y se muestran como texto de React, nunca como HTML.
 */
export function sugerenciasDesdePerfil(
  perfil: PerfilOrganismo | undefined,
  generales: readonly string[],
): string[] {
  const propias: string[] = [];
  if (perfil && perfil.rendicionesCerradas > 0) {
    const reincidentes = perfil.reglas.filter((r) =>
      r.senales.includes('REINCIDENTE'),
    );
    const descartadas = perfil.reglas.filter((r) =>
      r.senales.includes('SUELE_DESCARTARSE'),
    );
    const principal = reincidentes[0];
    if (principal) {
      propias.push(
        `${principal.descripcion} (${principal.codigoRegla}) se repitió en ${principal.meses} meses: ¿qué tienen en común esos hallazgos?`,
      );
      propias.push('Graficame la reincidencia por regla de este organismo.');
    }
    const descartada = descartadas[0];
    if (descartada) {
      propias.push(
        `¿En qué meses se descartaron hallazgos de ${descartada.descripcion} (${descartada.codigoRegla})?`,
      );
    }
    if (perfil.tendencia === 'EMPEORA') {
      propias.push(
        '¿Qué empeoró en la última rendición cerrada frente a la anterior?',
      );
    } else if (perfil.tendencia === 'MEJORA') {
      propias.push(
        '¿Qué mejoró en la última rendición cerrada frente a la anterior?',
      );
    }
  }
  return [...propias, ...generales].slice(0, MAX_SUGERENCIAS);
}
