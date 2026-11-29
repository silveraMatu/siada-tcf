import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { cn } from '@/lib/utils';
import { formatearEntero } from '@/lib/formato';
import { LeyendaGrafico } from './LeyendaGrafico';
import { armarPorciones } from './porciones';
import { TablaDatosGrafico } from './TablaDatosGrafico';
import { TooltipGrafico } from './TooltipGrafico';
import type { DatosGrafico, FormatoValor } from './tipos';

interface Props {
  /** Una dona dibuja una sola serie: si hay más, se usa la primera. */
  datos: DatosGrafico;
  titulo: string;
  formatoValor?: FormatoValor;
  /** Texto bajo el total del centro («rendiciones», «hallazgos»…). */
  etiquetaTotal?: string;
  etiquetaCategoria?: string;
  altura?: number;
  /** Con `false` no se agrega la tabla para lectores de pantalla (la tabla visible ya está en pantalla). */
  tablaAccesible?: boolean;
  className?: string;
}

const porcentaje = new Intl.NumberFormat('es-AR', {
  style: 'percent',
  maximumFractionDigits: 0,
});

export function GraficoDona({
  datos,
  titulo,
  formatoValor = formatearEntero,
  etiquetaTotal,
  etiquetaCategoria,
  altura = 220,
  tablaAccesible = true,
  className,
}: Props) {
  const serie = datos.series[0];
  const porciones = serie ? armarPorciones(datos.categorias, serie.valores) : [];
  const total = porciones.reduce((suma, p) => suma + p.valor, 0);

  return (
    <figure className={cn('space-y-3', className)}>
      <div
        role="img"
        aria-label={titulo}
        className="relative"
        style={{ height: altura }}
      >
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              content={<TooltipGrafico formatoValor={formatoValor} />}
            />
            <Pie
              data={porciones}
              dataKey="valor"
              nameKey="nombre"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={porciones.length > 1 ? 2 : 0}
              stroke="none"
              isAnimationActive={false}
            >
              {porciones.map((p) => (
                <Cell key={p.nombre} fill={p.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
        {porciones.length > 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tabular-nums">
              {formatoValor(total)}
            </span>
            {etiquetaTotal && (
              <span className="text-xs text-muted-foreground">
                {etiquetaTotal}
              </span>
            )}
          </div>
        )}
      </div>
      <LeyendaGrafico
        items={porciones.map((p) => ({
          nombre: p.nombre,
          color: p.color,
          detalle: `${formatoValor(p.valor)} · ${porcentaje.format(p.porcentaje)}`,
        }))}
      />
      {tablaAccesible && (
        <TablaDatosGrafico
          datos={datos}
          titulo={titulo}
          etiquetaCategoria={etiquetaCategoria}
          formatoValor={formatoValor}
          className="sr-only"
        />
      )}
    </figure>
  );
}
