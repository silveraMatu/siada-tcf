import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatearImporte } from '@/lib/formato';
import { nombreCompleto } from '../lib/datos-graficos';
import { plural, rubroCorto } from '../lib/texto';
import type { OrganismoRanking } from '../types';

/** Con decenas de organismos el ranking taparía el resto del tablero: se ven los de más riesgo y el resto se despliega. */
export const ORGANISMOS_VISIBLES = 10;

/**
 * Organismos de mayor a menor importe en discrepancia. Cada fila lleva al detalle. La barra es proporcional al mayor
 * y el valor va escrito: la barra no es la única forma de leerlo.
 */
export function RankingOrganismos({
  organismos,
}: {
  organismos: readonly OrganismoRanking[];
}) {
  const [verTodos, setVerTodos] = useState(false);
  const maximo = Math.max(0, ...organismos.map((o) => o.importeEnDiscrepancia));
  const visibles = verTodos ? organismos : organismos.slice(0, ORGANISMOS_VISIBLES);
  const ocultos = organismos.length - ORGANISMOS_VISIBLES;

  return (
    <div className="space-y-3">
    <ol className="divide-y">
      {visibles.map((o, i) => (
        <li key={o.organismoId}>
          <Link
            to={`/panel/organismos/${o.organismoId}`}
            className="group block space-y-2 px-1 py-3 transition-colors hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="min-w-0 break-words font-medium [overflow-wrap:anywhere]">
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
              Auditorías cerradas: {o.rendicionesCerradas} de {o.rendiciones}
            </p>
          </Link>
        </li>
      ))}
    </ol>
    {ocultos > 0 && (
      <Button
        type="button"
        size="sm"
        variant="outline"
        aria-expanded={verTodos}
        onClick={() => setVerTodos((actual) => !actual)}
      >
        <ChevronDown
          className={`size-4 transition-transform ${verTodos ? 'rotate-180' : ''}`}
          aria-hidden
        />
        {verTodos ? 'Ver menos' : `Ver los ${ocultos} restantes`}
      </Button>
    )}
    </div>
  );
}
