import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import type { GrupoOrganismo } from '../lib/agrupar-por-organismo';
import { RendicionPendiente } from './RendicionPendiente';

interface GrupoOrganismoPendienteProps {
  grupo: GrupoOrganismo;
  /** Cerrado por defecto: el encabezado ya dice cuántas rendiciones y libros esconde. */
  abiertoInicialmente?: boolean;
  /** «2 rendiciones pendientes»: cómo se nombra la cantidad de rendiciones de la pestaña. */
  describirRendiciones?: (cantidad: number) => string;
}

const describirPendientes = (cantidad: number) =>
  cantidad === 1
    ? '1 rendición pendiente'
    : `${cantidad} rendiciones pendientes`;

const plural = (n: number, uno: string, varios: string) =>
  `${n} ${n === 1 ? uno : varios}`;

/**
 * Un organismo con sus rendiciones, desplegable para no repetir ni amontonar el contenido. Adentro se
 * elige primero el ejercicio fiscal y recién debajo aparecen los meses de ese ejercicio; con un solo
 * ejercicio no hay nada que elegir y se muestran sus meses directamente.
 */
export function GrupoOrganismoPendiente({
  grupo,
  abiertoInicialmente = false,
  describirRendiciones = describirPendientes,
}: GrupoOrganismoPendienteProps) {
  const [abierto, setAbierto] = useState(abiertoInicialmente);
  const [elegido, setElegido] = useState<number | null>(null);
  const idTitulo = `organismo-${grupo.organismoId}`;
  const rendiciones = grupo.rendiciones.length;
  const libros = grupo.rendiciones.reduce(
    (total, cuenta) => total + cuenta.libros.length,
    0,
  );
  // arranca en el ejercicio más reciente; si la lista cambia y el elegido ya no está, vuelve a ese
  const ejercicio =
    grupo.ejercicios.find((e) => e.ejercicioFiscal === elegido) ??
    grupo.ejercicios[0];

  return (
    <li>
      <Card className="overflow-hidden shadow-sm">
        <section aria-labelledby={idTitulo}>
          <Collapsible open={abierto} onOpenChange={setAbierto}>
            <header className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-muted/30 px-6 py-4 transition-colors hover:bg-muted/50">
              <h2
                id={idTitulo}
                className="text-lg font-semibold leading-snug tracking-tight"
              >
                <CollapsibleTrigger cubreEncabezado>
                  {grupo.organismoNombre}
                </CollapsibleTrigger>
              </h2>
              <p className="text-sm text-muted-foreground">
                {describirRendiciones(rendiciones)} ·{' '}
                {libros === 1 ? '1 libro' : `${libros} libros`}
              </p>
            </header>
            <CollapsibleContent>
              {grupo.ejercicios.length > 1 && (
                <div
                  role="group"
                  aria-label={`Ejercicio fiscal de ${grupo.organismoNombre}`}
                  className="flex flex-wrap items-center gap-2 border-t px-6 py-3"
                >
                  <span className="text-sm text-muted-foreground">
                    Ejercicio fiscal
                  </span>
                  {grupo.ejercicios.map((e) => {
                    const activo =
                      e.ejercicioFiscal === ejercicio.ejercicioFiscal;
                    return (
                      <Button
                        key={e.ejercicioFiscal}
                        type="button"
                        size="sm"
                        variant={activo ? 'default' : 'outline'}
                        aria-pressed={activo}
                        onClick={() => setElegido(e.ejercicioFiscal)}
                      >
                        {e.ejercicioFiscal}
                        <span className="ml-2 text-xs font-normal opacity-80">
                          {plural(
                            e.rendiciones.length,
                            'rendición',
                            'rendiciones',
                          )}
                        </span>
                      </Button>
                    );
                  })}
                </div>
              )}
              <ul className="divide-y border-t">
                {ejercicio.rendiciones.map((cuenta) => (
                  <RendicionPendiente key={cuenta.id} cuenta={cuenta} />
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </section>
      </Card>
    </li>
  );
}
