import { Link } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { formatearImporte } from '@/lib/formato';
import { nombreCompleto } from '../lib/datos-graficos';
import { plural, rubroCorto } from '../lib/texto';
import type { OrganismoRanking } from '../types';

/**
 * Organismos de mayor a menor importe en discrepancia. Cada fila lleva al detalle. La barra es proporcional al mayor
 * y el valor va escrito: la barra no es la única forma de leerlo.
 */
export function RankingOrganismos({
  organismos,
}: {
  organismos: readonly OrganismoRanking[];
}) {
  const maximo = Math.max(0, ...organismos.map((o) => o.importeEnDiscrepancia));

  return (
    <ol className="divide-y">
      {organismos.map((o, i) => (
        <li key={o.organismoId}>
          <Link
            to={`/panel/organismos/${o.organismoId}`}
            className="group block space-y-2 px-1 py-3 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="min-w-0 font-medium">
                <span className="mr-2 text-sm tabular-nums text-muted-foreground">
                  {i + 1}.
                </span>
                {o.nombre}
                {!o.active && (
                  <Badge variant="outline" className="ml-2 align-middle">
                    Inactivo
                  </Badge>
                )}
              </p>
              <p className="text-sm font-semibold tabular-nums">
                {formatearImporte(o.importeEnDiscrepancia)}
              </p>
            </div>
            <div
              aria-hidden
              className="h-2 overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full"
                style={{
                  width: `${maximo > 0 ? (o.importeEnDiscrepancia / maximo) * 100 : 0}%`,
                  backgroundColor: 'hsl(var(--chart-1))',
                }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {rubroCorto(o.rubroEtiqueta)} ·{' '}
              {o.auditor ? nombreCompleto(o.auditor) : 'Sin auditor'} ·{' '}
              {plural(o.hallazgosConfirmados, 'hallazgo confirmado', 'hallazgos confirmados')}
              {' · '}
              {o.rendicionesCerradas} de {plural(o.rendiciones, 'rendición', 'rendiciones')} cerradas
            </p>
          </Link>
        </li>
      ))}
    </ol>
  );
}
