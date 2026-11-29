import { EstadoBadge } from '@/features/cuentas/components/EstadoBadge';
import { MESES } from '@/features/cuentas/constants';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { BotonesInforme } from '@/features/auditoria/components/BotonesInforme';
import { formatearImporte } from '@/lib/formato';
import type { RendicionDelOrganismo } from '../types';

/**
 * Las rendiciones del ejercicio con lo que dejó su auditoría. Las que ya cerraron ofrecen el informe PDF; el anexo en
 * Excel es del auditor, no del juez.
 */
export function ListaRendicionesOrganismo({
  rendiciones,
  organismoNombre,
}: {
  rendiciones: readonly RendicionDelOrganismo[];
  organismoNombre: string;
}) {
  return (
    <div className="overflow-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mes</TableHead>
            <TableHead>Estado</TableHead>
            <TableHead className="text-right">Confirmados</TableHead>
            <TableHead className="text-right">Descartados</TableHead>
            <TableHead className="text-right">Importe en discrepancia</TableHead>
            <TableHead className="text-right">Informe</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rendiciones.map((r) => {
            const mes = MESES[r.mes - 1] ?? `Mes ${r.mes}`;
            return (
              <TableRow key={r.cuentaMensualId}>
                <TableCell className="font-medium">{mes}</TableCell>
                <TableCell>
                  <EstadoBadge estado={r.estado} />
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.cerrada ? r.hallazgosConfirmados : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.cerrada ? r.hallazgosDescartados : '—'}
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {r.cerrada ? formatearImporte(r.importeEnDiscrepancia) : '—'}
                </TableCell>
                <TableCell className="text-right">
                  {r.cerrada ? (
                    <div className="flex justify-end">
                      <BotonesInforme
                        cuentaMensualId={r.cuentaMensualId}
                        descripcion={`${organismoNombre}, ${mes}`}
                        formatos={['pdf']}
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-muted-foreground">
                      Cuando cierre la auditoría
                    </span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
