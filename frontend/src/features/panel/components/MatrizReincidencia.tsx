import { Link } from 'react-router-dom';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { armarMatriz } from '../lib/datos-graficos';
import type { Reincidencia } from '../types';

/**
 * Reincidencia como grilla organismo × regla: en cuántos meses del ejercicio se confirmó la misma regla. Cuanto más
 * se repite, más intenso el color; el número va siempre escrito en la celda.
 */
export function MatrizReincidencia({
  reincidencias,
}: {
  reincidencias: readonly Reincidencia[];
}) {
  const { reglas, filas, maximo } = armarMatriz(reincidencias);

  return (
    <div className="overflow-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Organismo</TableHead>
            {reglas.map((r) => (
              <TableHead key={r.codigo} className="text-center" title={r.descripcion}>
                {r.codigo}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {filas.map((fila) => (
            <TableRow key={fila.organismoId}>
              <TableCell className="font-medium">
                <Link
                  to={`/panel/organismos/${fila.organismoId}`}
                  className="underline-offset-2 hover:underline"
                >
                  {fila.organismoNombre}
                </Link>
              </TableCell>
              {reglas.map((r) => {
                const meses = fila.meses[r.codigo];
                return (
                  <TableCell key={r.codigo} className="p-1 text-center">
                    {meses === undefined ? (
                      <span className="text-muted-foreground" aria-label="No se repitió">
                        ·
                      </span>
                    ) : (
                      <span
                        title={`${r.descripcion}: ${meses} meses`}
                        aria-label={`${r.codigo}: ${meses} meses`}
                        className="inline-flex min-w-9 items-center justify-center rounded-md px-2 py-1 text-sm font-semibold tabular-nums"
                        style={{
                          // de un tinte suave (2 meses) al color pleno (el máximo)
                          backgroundColor: `hsl(var(--chart-1) / ${0.2 + 0.6 * (maximo > 2 ? (meses - 2) / (maximo - 2) : 0)})`,
                        }}
                      >
                        {meses}
                      </span>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
