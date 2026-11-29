import { AlertTriangle, ChevronDown, UserX } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import type { AlertaPanel } from '../types';

const ICONOS = { SIN_AUDITOR: UserX, SIN_AUDITAR: AlertTriangle } as const;

/** Las alertas que se ven sin pedirlas: con decenas de organismos la franja sería una pared de texto. */
export const ALERTAS_VISIBLES = 5;

/**
 * Lo que pide atención: organismos sin auditor y rendiciones que esperan hace días. Cada alerta lleva al detalle del
 * organismo. Van las más importantes primero, con ícono y texto (el color solo acompaña), y el resto se despliega.
 */
export function FranjaAlertas({ alertas }: { alertas: readonly AlertaPanel[] }) {
  const [verTodas, setVerTodas] = useState(false);
  if (alertas.length === 0) return null;

  const visibles = verTodas ? alertas : alertas.slice(0, ALERTAS_VISIBLES);
  const ocultas = alertas.length - ALERTAS_VISIBLES;

  return (
    <section
      aria-label="Alertas"
      className="space-y-3 rounded-xl border border-warning-border bg-warning-subtle p-5"
    >
      <h2 className="text-base font-semibold tracking-tight text-warning">
        Requiere atención · {alertas.length}
      </h2>
      <ul className="space-y-2">
        {visibles.map((alerta) => {
          const Icono = ICONOS[alerta.tipo];
          return (
            <li
              key={`${alerta.tipo}-${alerta.organismoId}-${alerta.cuentaMensualId ?? 'x'}`}
              className="flex items-start gap-2 text-sm"
            >
              <Icono className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <Link
                to={`/panel/organismos/${alerta.organismoId}`}
                className="min-w-0 break-words text-foreground underline-offset-2 [overflow-wrap:anywhere] hover:underline"
              >
                {alerta.mensaje}
              </Link>
            </li>
          );
        })}
      </ul>
      {ocultas > 0 && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={verTodas}
          onClick={() => setVerTodas((actual) => !actual)}
          className="bg-background"
        >
          <ChevronDown
            className={`size-4 transition-transform ${verTodas ? 'rotate-180' : ''}`}
            aria-hidden
          />
          {verTodas ? 'Ver menos' : `Ver las ${ocultas} restantes`}
        </Button>
      )}
    </section>
  );
}
