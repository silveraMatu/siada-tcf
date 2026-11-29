import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { nombreCompleto } from '../lib/datos-graficos';
import type { ProductividadAuditor } from '../types';

const dias = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

/** Qué lleva y qué cerró cada auditor, con el tiempo promedio entre la presentación y el cierre. */
export function TablaProductividad({
  productividad,
}: {
  productividad: readonly ProductividadAuditor[];
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Auditor</TableHead>
          <TableHead className="text-right">Organismos</TableHead>
          <TableHead className="text-right">Auditorías cerradas</TableHead>
          <TableHead className="text-right">Días promedio de cierre</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {productividad.map((p) => (
          <TableRow key={p.auditor.id}>
            <TableCell className="font-medium">{nombreCompleto(p.auditor)}</TableCell>
            <TableCell className="text-right tabular-nums">{p.organismos}</TableCell>
            <TableCell className="text-right tabular-nums">
              {p.auditoriasCerradas}
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {p.diasPromedioCierre === null ? '—' : dias.format(p.diasPromedioCierre)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
