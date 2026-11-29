import { cn } from '@/lib/utils';

export interface ItemLeyenda {
  nombre: string;
  color: string;
  /** Valor ya formateado (la dona lo muestra junto al nombre). */
  detalle?: string;
}

interface Props {
  items: ItemLeyenda[];
  className?: string;
}

/**
 * La leyenda va siempre en tinta de texto: el color solo lo lleva la muestra
 * al lado, nunca el texto (un amarillo sobre blanco no se lee).
 */
export function LeyendaGrafico({ items, className }: Props) {
  return (
    <ul
      className={cn(
        'flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground',
        className,
      )}
    >
      {items.map((item) => (
        <li key={item.nombre} className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-sm"
            style={{ backgroundColor: item.color }}
          />
          <span className="text-foreground">{item.nombre}</span>
          {item.detalle && (
            <span className="tabular-nums">{item.detalle}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
