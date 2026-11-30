import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';
import { formatearCompacto, formatearEntero } from '@/lib/formato';
import { LeyendaGrafico } from './LeyendaGrafico';
import { TablaDatosGrafico } from './TablaDatosGrafico';
import { TooltipGrafico } from './TooltipGrafico';
import {
  colorSerie,
  soloEnteros,
  type DatosGrafico,
  type FormatoValor,
} from './tipos';

interface Props {
  datos: DatosGrafico;
  titulo: string;
  formatoValor?: FormatoValor;
  etiquetaCategoria?: string;
  altura?: number;
  /** Con `false` no se agrega la tabla para lectores de pantalla (la tabla visible ya está en pantalla). */
  tablaAccesible?: boolean;
  className?: string;
}

const EJE = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };

export function GraficoLinea({
  datos,
  titulo,
  formatoValor = formatearEntero,
  etiquetaCategoria,
  altura = 260,
  tablaAccesible = true,
  className,
}: Props) {
  const enteros = soloEnteros(datos);
  const filas = datos.categorias.map((categoria, i) => {
    const fila: Record<string, string | number> = { categoria };
    datos.series.forEach((serie, s) => {
      fila[`s${s}`] = serie.valores[i] ?? 0;
    });
    return fila;
  });

  return (
    <figure className={cn('space-y-3', className)}>
      <div role="img" aria-label={titulo} style={{ height: altura }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            data={filas}
            margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
          >
            <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="categoria"
              tick={EJE}
              axisLine={{ stroke: 'hsl(var(--border))' }}
              tickLine={false}
            />
            <YAxis
              tick={EJE}
              tickFormatter={formatearCompacto}
                  allowDecimals={!enteros}
              width={60}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ stroke: 'hsl(var(--border))' }}
              content={<TooltipGrafico formatoValor={formatoValor} />}
            />
            {datos.series.map((serie, s) => (
              <Line
                key={serie.nombre}
                type="monotone"
                dataKey={`s${s}`}
                name={serie.nombre}
                stroke={colorSerie(s)}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={{
                  r: 4,
                  fill: colorSerie(s),
                  stroke: 'hsl(var(--card))',
                  strokeWidth: 2,
                }}
                activeDot={{
                  r: 6,
                  fill: colorSerie(s),
                  stroke: 'hsl(var(--card))',
                  strokeWidth: 2,
                }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      {datos.series.length > 1 && (
        <LeyendaGrafico
          items={datos.series.map((serie, s) => ({
            nombre: serie.nombre,
            color: colorSerie(s),
          }))}
        />
      )}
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
