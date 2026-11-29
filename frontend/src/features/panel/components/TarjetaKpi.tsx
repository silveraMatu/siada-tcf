import { cn } from '@/lib/utils';

interface TarjetaKpiProps {
  etiqueta: string;
  valor: string;
  /** Una línea de contexto bajo el valor. */
  detalle?: string;
  /** `alerta` marca el detalle como algo a mirar; el texto siempre lo dice, el color solo acompaña. */
  tono?: 'normal' | 'alerta';
}

/** Un número que importa del panel: etiqueta arriba, valor grande y una línea de contexto. */
export function TarjetaKpi({
  etiqueta,
  valor,
  detalle,
  tono = 'normal',
}: TarjetaKpiProps) {
  return (
    <div className="rounded-xl border bg-card p-5 shadow-sm">
      <p className="text-sm text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums">
        {valor}
      </p>
      {detalle && (
        <p
          className={cn(
            'mt-1 text-xs',
            tono === 'alerta' ? 'font-medium text-warning' : 'text-muted-foreground',
          )}
        >
          {detalle}
        </p>
      )}
    </div>
  );
}
