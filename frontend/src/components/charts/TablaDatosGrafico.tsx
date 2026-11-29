import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { formatearEntero } from '@/lib/formato';
import type { DatosGrafico, FormatoValor } from './tipos';

interface Props {
  datos: DatosGrafico;
  titulo: string;
  /** Nombre de la columna de categorías (mes, regla, estado…). */
  etiquetaCategoria?: string;
  formatoValor?: FormatoValor;
  /** `sr-only` la deja solo para lectores de pantalla (alternativa accesible). */
  className?: string;
}

/** Los números exactos del gráfico, en una tabla. */
export function TablaDatosGrafico({
  datos,
  titulo,
  etiquetaCategoria = 'Categoría',
  formatoValor = formatearEntero,
  className,
}: Props) {
  return (
    <Table className={cn(className)}>
      <caption className="sr-only">{titulo}</caption>
      <TableHeader>
        <TableRow>
          <TableHead>{etiquetaCategoria}</TableHead>
          {datos.series.map((serie) => (
            <TableHead key={serie.nombre} className="text-right">
              {serie.nombre}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {datos.categorias.map((categoria, i) => (
          <TableRow key={`${categoria}-${i}`}>
            <TableCell>{categoria}</TableCell>
            {datos.series.map((serie) => (
              <TableCell
                key={serie.nombre}
                className="text-right tabular-nums"
              >
                {formatoValor(serie.valores[i] ?? 0)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
