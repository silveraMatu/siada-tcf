import type { FormatoValor } from './tipos';

interface EntradaTooltip {
  name?: string | number;
  value?: string | number | ReadonlyArray<string | number>;
  color?: string;
  payload?: { fill?: string; nombre?: string };
}

interface Props {
  active?: boolean;
  label?: string | number;
  payload?: ReadonlyArray<EntradaTooltip>;
  formatoValor: FormatoValor;
}

/** Tooltip de los tres gráficos: nombre, muestra de color y valor exacto. */
export function TooltipGrafico({ active, label, payload, formatoValor }: Props) {
  if (!active || !payload?.length) return null;

  return (
    <div className="max-w-64 rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      {label !== undefined && label !== '' && (
        <p className="mb-1 font-medium text-popover-foreground">{label}</p>
      )}
      <ul className="space-y-1">
        {payload.map((entrada, i) => {
          const valor = Array.isArray(entrada.value)
            ? Number(entrada.value[0])
            : Number(entrada.value);
          const color = entrada.color ?? entrada.payload?.fill;
          return (
            <li key={`${entrada.name}-${i}`} className="flex items-center gap-2">
              <span
                aria-hidden
                className="size-2.5 shrink-0 rounded-sm"
                style={{ backgroundColor: color }}
              />
              <span className="text-muted-foreground">{entrada.name}</span>
              <span className="ml-auto pl-3 font-medium tabular-nums text-popover-foreground">
                {Number.isFinite(valor) ? formatoValor(valor) : '—'}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
