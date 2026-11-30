import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';

import type { PerfilOrganismo, TendenciaPerfil } from '../types';

const TENDENCIAS: Record<
  string,
  { texto: string; Icono: LucideIcon; clases: string }
> = {
  MEJORA: {
    texto: 'Mejora frente a la rendición anterior',
    Icono: TrendingDown,
    clases: 'border-success-border bg-success-subtle text-success',
  },
  EMPEORA: {
    texto: 'Empeora frente a la rendición anterior',
    Icono: TrendingUp,
    clases: 'border-danger-border bg-danger-subtle text-danger',
  },
  ESTABLE: {
    texto: 'Estable frente a la rendición anterior',
    Icono: Minus,
    clases: 'border-info-border bg-info-subtle text-info',
  },
};

function plural(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

interface Props {
  perfil: PerfilOrganismo;
}

/**
 * «Lo que SIADA sabe de este organismo»: las marcas que el copiloto usa para priorizar, calculadas del historial de
 * auditorías cerradas. Todo es texto: la señal nunca depende solo del color.
 */
export function PerfilOrganismoCard({ perfil }: Props) {
  const reincidentes = perfil.reglas.filter((r) =>
    r.senales.includes('REINCIDENTE'),
  );
  const descartadas = perfil.reglas.filter((r) =>
    r.senales.includes('SUELE_DESCARTARSE'),
  );
  const tendencia = TENDENCIAS[perfil.tendencia as TendenciaPerfil];
  const sinNada =
    reincidentes.length === 0 && descartadas.length === 0 && !tendencia;

  return (
    <section
      aria-label="Lo que SIADA sabe de este organismo"
      className="space-y-3 rounded-lg border bg-card p-4 text-left"
    >
      <div className="space-y-0.5">
        <h3 className="text-sm font-semibold">
          Lo que SIADA sabe de este organismo
        </h3>
        <p className="text-xs text-muted-foreground">
          Calculado de{' '}
          {plural(
            perfil.rendicionesCerradas,
            'auditoría cerrada',
            'auditorías cerradas',
          )}{' '}
          ·{' '}
          {plural(
            perfil.hallazgosConfirmados,
            'hallazgo confirmado',
            'hallazgos confirmados',
          )}
          . Orienta al copiloto; no cambia el resultado de ninguna regla.
        </p>
      </div>

      <ul className="flex flex-wrap gap-2">
        {tendencia && (
          <li
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${tendencia.clases}`}
          >
            <tendencia.Icono className="size-3.5" aria-hidden />
            {tendencia.texto}
          </li>
        )}
        {reincidentes.map((regla) => (
          <li
            key={`r-${regla.codigoRegla}`}
            className="rounded-md border border-warning-border bg-warning-subtle px-2.5 py-1 text-xs font-medium text-warning"
          >
            Reincidente · {regla.codigoRegla} {regla.descripcion} (
            {plural(regla.meses, 'mes', 'meses')})
          </li>
        ))}
        {descartadas.map((regla) => (
          <li
            key={`d-${regla.codigoRegla}`}
            className="rounded-md border border-info-border bg-info-subtle px-2.5 py-1 text-xs font-medium text-info"
          >
            Se descarta seguido · {regla.codigoRegla} {regla.descripcion} (
            {regla.descartados} de {regla.confirmados + regla.descartados})
          </li>
        ))}
        {sinNada && (
          <li className="text-xs text-muted-foreground">
            Todavía no hay patrones destacados en su historial.
          </li>
        )}
      </ul>
    </section>
  );
}
