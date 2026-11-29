import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { MESES } from '@/features/cuentas/constants';
import { TIPOS_LIBRO } from '@/features/cuentas/constants';
import { formatearImporte } from '@/lib/formato';
import { nombreCompleto } from '../lib/datos-graficos';
import type { HallazgoDelOrganismo } from '../types';

const fecha = new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' });

const importe = (valor: number | null) =>
  valor === null ? '—' : formatearImporte(valor);

/** Los hallazgos confirmados con sus importes y quién los revisó. No trae los movimientos de los libros. */
export function TablaHallazgos({
  hallazgos,
}: {
  hallazgos: readonly HallazgoDelOrganismo[];
}) {
  return (
    <div className="overflow-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Mes</TableHead>
            <TableHead>Regla</TableHead>
            <TableHead>Libro</TableHead>
            <TableHead className="text-right">Informado</TableHead>
            <TableHead className="text-right">Esperado</TableHead>
            <TableHead className="text-right">Diferencia</TableHead>
            <TableHead>Revisó</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {hallazgos.map((h) => (
            <TableRow key={h.id}>
              <TableCell>{MESES[h.mes - 1] ?? `Mes ${h.mes}`}</TableCell>
              <TableCell>
                <span className="font-medium">{h.codigoRegla}</span>{' '}
                <span className="text-muted-foreground">{h.descripcionRegla}</span>
              </TableCell>
              <TableCell>
                {TIPOS_LIBRO[h.libroOrigen as keyof typeof TIPOS_LIBRO] ?? h.libroOrigen}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {importe(h.valorInformado)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {importe(h.valorCalculado)}
              </TableCell>
              <TableCell className="text-right font-medium tabular-nums">
                {importe(h.diferencia)}
              </TableCell>
              <TableCell>
                {h.revisadaPor ? nombreCompleto(h.revisadaPor) : '—'}
                {h.revisadaEn && (
                  <span className="block text-xs text-muted-foreground">
                    {fecha.format(new Date(h.revisadaEn))}
                  </span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
