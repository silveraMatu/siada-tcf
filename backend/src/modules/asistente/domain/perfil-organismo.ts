import {
  descripcionRegla,
  validationsCode,
} from '../../auditoria/domain/rules/validations.js';

//una regla es reincidente cuando tiene hallazgos confirmados en tantos meses distintos (o más)
export const MESES_REINCIDENCIA = 2;
//una regla «suele descartarse» cuando hay al menos tantos hallazgos revisados y la proporción de descartados llega al umbral
export const MIN_CASOS_DESCARTE = 3;
export const PROPORCION_DESCARTE = 0.5;

//lo que cuenta cada regla en las auditorías cerradas del organismo (solo la última ejecución de cada rendición)
export interface FilaPerfilRegla {
  codigoRegla: string;
  confirmados: number;
  descartados: number;
  //meses distintos (ejercicio y mes) con hallazgos confirmados
  meses: number;
}

//una rendición con la auditoría cerrada y cuántos hallazgos quedaron confirmados
export interface FilaPerfilCierre {
  ejercicioFiscal: number;
  mes: number;
  confirmados: number;
}

export type SenalRegla = 'REINCIDENTE' | 'SUELE_DESCARTARSE';
export type TendenciaPerfil = 'MEJORA' | 'EMPEORA' | 'ESTABLE' | 'SIN_DATOS';

export interface ReglaPerfil {
  codigoRegla: string;
  descripcion: string;
  confirmados: number;
  descartados: number;
  meses: number;
  //vacío si la regla no tiene nada destacable
  senales: SenalRegla[];
}

//Las «marcas» de un organismo: se calculan del historial de auditorías cerradas, nunca las escribe una persona ni el
//modelo, y solo llevan conteos y señales (jamás el texto libre de un motivo de descarte). Orientan la atención del
//asistente; no cambian el resultado de ninguna regla
export interface PerfilOrganismo {
  rendicionesCerradas: number;
  hallazgosConfirmados: number;
  //compara los hallazgos confirmados de las dos últimas rendiciones cerradas
  tendencia: TendenciaPerfil;
  reglas: ReglaPerfil[];
}

function senalesDe(fila: FilaPerfilRegla): SenalRegla[] {
  const senales: SenalRegla[] = [];
  if (fila.meses >= MESES_REINCIDENCIA) senales.push('REINCIDENTE');
  const revisados = fila.confirmados + fila.descartados;
  if (
    revisados >= MIN_CASOS_DESCARTE &&
    fila.descartados / revisados >= PROPORCION_DESCARTE
  ) {
    senales.push('SUELE_DESCARTARSE');
  }
  return senales;
}

function tendenciaDe(cierres: readonly FilaPerfilCierre[]): TendenciaPerfil {
  if (cierres.length < 2) return 'SIN_DATOS';
  const ordenados = [...cierres].sort(
    (a, b) => a.ejercicioFiscal - b.ejercicioFiscal || a.mes - b.mes,
  );
  const anterior = ordenados[ordenados.length - 2].confirmados;
  const ultima = ordenados[ordenados.length - 1].confirmados;
  if (ultima < anterior) return 'MEJORA';
  if (ultima > anterior) return 'EMPEORA';
  return 'ESTABLE';
}

//las reglas sin hallazgos no se listan: con más confirmados primero y, si empatan, las que se repiten en más meses
export function armarPerfil(
  reglas: readonly FilaPerfilRegla[],
  cierres: readonly FilaPerfilCierre[],
): PerfilOrganismo {
  const conHallazgos = reglas
    .filter((r) => r.confirmados + r.descartados > 0)
    .map((r): ReglaPerfil => ({
      codigoRegla: r.codigoRegla,
      descripcion:
        descripcionRegla[r.codigoRegla as validationsCode] ?? r.codigoRegla,
      confirmados: r.confirmados,
      descartados: r.descartados,
      meses: r.meses,
      senales: senalesDe(r),
    }))
    .sort(
      (a, b) =>
        b.confirmados - a.confirmados ||
        b.meses - a.meses ||
        a.codigoRegla.localeCompare(b.codigoRegla, 'es', { numeric: true }),
    );
  return {
    rendicionesCerradas: cierres.length,
    hallazgosConfirmados: cierres.reduce((s, c) => s + c.confirmados, 0),
    tendencia: tendenciaDe(cierres),
    reglas: conHallazgos,
  };
}

//lo que se le manda al modelo: null mientras el organismo no tenga auditorías cerradas (no hay historia que contar)
export function perfilParaModelo(
  perfil: PerfilOrganismo,
): Record<string, unknown> | null {
  if (perfil.rendicionesCerradas === 0) return null;
  return {
    rendicionesCerradas: perfil.rendicionesCerradas,
    hallazgosConfirmados: perfil.hallazgosConfirmados,
    tendencia: perfil.tendencia,
    reglas: perfil.reglas.map((r) => ({
      codigo: r.codigoRegla,
      descripcion: r.descripcion,
      confirmados: r.confirmados,
      descartados: r.descartados,
      mesesConHallazgos: r.meses,
      senales: r.senales,
    })),
  };
}
