import { AlertTriangle, UserX } from 'lucide-react';
import { Link } from 'react-router-dom';

import type { AlertaPanel } from '../types';

const ICONOS = { SIN_AUDITOR: UserX, SIN_AUDITAR: AlertTriangle } as const;

/**
 * Lo que pide atención: organismos sin auditor y rendiciones que esperan hace días. Cada alerta lleva al detalle del
 * organismo. Va con ícono y texto: el color solo acompaña.
 */
export function FranjaAlertas({ alertas }: { alertas: readonly AlertaPanel[] }) {
  if (alertas.length === 0) return null;
  return (
    <section
      aria-label="Alertas"
      className="space-y-3 rounded-xl border border-warning-border bg-warning-subtle p-5"
    >
      <h2 className="text-base font-semibold tracking-tight text-warning">
        Requiere atención · {alertas.length}
      </h2>
      <ul className="space-y-2">
        {alertas.map((alerta) => {
          const Icono = ICONOS[alerta.tipo];
          return (
            <li
              key={`${alerta.tipo}-${alerta.organismoId}-${alerta.cuentaMensualId ?? 'x'}`}
              className="flex items-start gap-2 text-sm"
            >
              <Icono className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <Link
                to={`/panel/organismos/${alerta.organismoId}`}
                className="text-foreground underline-offset-2 hover:underline"
              >
                {alerta.mensaje}
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
