import { describe, expect, it } from 'vitest';

import type { PerfilOrganismo, ReglaPerfil } from '../types';
import { MAX_SUGERENCIAS, sugerenciasDesdePerfil } from './sugerencias-perfil';

const GENERALES = ['General 1', 'General 2', 'General 3', 'General 4'];

const regla = (extra: Partial<ReglaPerfil>): ReglaPerfil => ({
  codigoRegla: 'V3',
  descripcion: 'Saldo de cuenta',
  confirmados: 3,
  descartados: 0,
  meses: 3,
  senales: [],
  ...extra,
});

const perfil = (extra: Partial<PerfilOrganismo>): PerfilOrganismo => ({
  rendicionesCerradas: 3,
  hallazgosConfirmados: 5,
  tendencia: 'ESTABLE',
  reglas: [],
  ...extra,
});

describe('sugerenciasDesdePerfil', () => {
  it('sin perfil o sin auditorías cerradas deja las generales', () => {
    expect(sugerenciasDesdePerfil(undefined, GENERALES)).toEqual(GENERALES);
    expect(
      sugerenciasDesdePerfil(perfil({ rendicionesCerradas: 0 }), GENERALES),
    ).toEqual(GENERALES);
  });

  it('una reincidencia genera una pregunta con su regla y los meses, y otra para graficarla', () => {
    const sugerencias = sugerenciasDesdePerfil(
      perfil({ reglas: [regla({ senales: ['REINCIDENTE'] })] }),
      GENERALES,
    );

    expect(sugerencias[0]).toBe(
      'Saldo de cuenta (V3) se repitió en 3 meses: ¿qué tienen en común esos hallazgos?',
    );
    expect(sugerencias[1]).toBe(
      'Graficame la reincidencia por regla de este organismo.',
    );
  });

  it('lo que suele descartarse y la tendencia también guían las preguntas', () => {
    const sugerencias = sugerenciasDesdePerfil(
      perfil({
        tendencia: 'EMPEORA',
        reglas: [
          regla({
            codigoRegla: 'F1',
            descripcion: 'Fechas',
            senales: ['SUELE_DESCARTARSE'],
          }),
        ],
      }),
      GENERALES,
    );

    expect(sugerencias[0]).toBe(
      '¿En qué meses se descartaron hallazgos de Fechas (F1)?',
    );
    expect(sugerencias[1]).toMatch(/empeoró/);
  });

  it('una tendencia que mejora pregunta qué mejoró; una estable no agrega nada', () => {
    expect(
      sugerenciasDesdePerfil(perfil({ tendencia: 'MEJORA' }), GENERALES)[0],
    ).toMatch(/mejoró/);
    expect(
      sugerenciasDesdePerfil(perfil({ tendencia: 'ESTABLE' }), GENERALES),
    ).toEqual(GENERALES);
  });

  it('nunca supera el máximo y las propias van antes que las generales', () => {
    const sugerencias = sugerenciasDesdePerfil(
      perfil({
        tendencia: 'EMPEORA',
        reglas: [regla({ senales: ['REINCIDENTE', 'SUELE_DESCARTARSE'] })],
      }),
      GENERALES,
    );

    expect(sugerencias).toHaveLength(MAX_SUGERENCIAS);
    expect(sugerencias.some((s) => s.startsWith('General'))).toBe(false);
  });
});
