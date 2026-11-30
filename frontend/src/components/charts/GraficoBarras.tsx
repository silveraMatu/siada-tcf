import {
  Bar,
  BarChart,
  CartesianGrid,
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
  /** Nombre del gráfico: lo leen los lectores de pantalla y titula la tabla. */
  titulo: string;
  /** `horizontal` pone las barras acostadas (rankings con nombres largos). */
  orientacion?: 'vertical' | 'horizontal';
  apilado?: boolean;
  formatoValor?: FormatoValor;
  etiquetaCategoria?: string;
  /** Alto en px; por defecto crece con la cantidad de categorías si es horizontal. */
  altura?: number;
  /** Con `false` no se agrega la tabla para lectores de pantalla (la tabla visible ya está en pantalla). */
  tablaAccesible?: boolean;
  className?: string;
}

const EJE = { fill: 'hsl(var(--muted-foreground))', fontSize: 12 };
const LARGO_ETIQUETA = 24;

function recortar(texto: string): string {
  return texto.length > LARGO_ETIQUETA
    ? `${texto.slice(0, LARGO_ETIQUETA - 1)}…`
    : texto;
}

export function GraficoBarras({
  datos,
  titulo,
  orientacion = 'vertical',
  apilado = false,
  formatoValor = formatearEntero,
  etiquetaCategoria,
  altura,
  tablaAccesible = true,
  className,
}: Props) {
  const horizontal = orientacion === 'horizontal';
  const filas = datos.categorias.map((categoria, i) => {
    const fila: Record<string, string | number> = { categoria };
    datos.series.forEach((serie, s) => {
      fila[`s${s}`] = serie.valores[i] ?? 0;
    });
    return fila;
  });
  const alto = altura ?? (horizontal ? Math.max(200, filas.length * 40 + 40) : 260);
  const ultima = datos.series.length - 1;
  const enteros = soloEnteros(datos);

  return (
    <figure className={cn('space-y-3', className)}>
      <div role="img" aria-label={titulo} style={{ height: alto }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={filas}
            layout={horizontal ? 'vertical' : 'horizontal'}
            margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              stroke="hsl(var(--border))"
              vertical={horizontal}
              horizontal={!horizontal}
            />
            {horizontal ? (
              <>
                <XAxis
                  type="number"
                  tick={EJE}
                  tickFormatter={formatearCompacto}
                  allowDecimals={!enteros}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="categoria"
                  width={150}
                  tick={EJE}
                  tickFormatter={recortar}
                  axisLine={{ stroke: 'hsl(var(--border))' }}
                  tickLine={false}
                />
              </>
            ) : (
              <>
                <XAxis
                  dataKey="categoria"
                  tick={EJE}
                  tickFormatter={recortar}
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
              </>
            )}
            <Tooltip
              cursor={{ fill: 'hsl(var(--muted))', opacity: 0.6 }}
              content={<TooltipGrafico formatoValor={formatoValor} />}
            />
            {datos.series.map((serie, s) => {
              // Solo el extremo de la pila (o la barra suelta) lleva la punta redondeada.
              const redondea = !apilado || s === ultima;
              const radio: [number, number, number, number] = !redondea
                ? [0, 0, 0, 0]
                : horizontal
                  ? [0, 4, 4, 0]
                  : [4, 4, 0, 0];
              return (
                <Bar
                  key={serie.nombre}
                  dataKey={`s${s}`}
                  name={serie.nombre}
                  fill={colorSerie(s)}
                  stackId={apilado ? 'pila' : undefined}
                  radius={radio}
                  maxBarSize={24}
                  stroke={apilado ? 'hsl(var(--card))' : undefined}
                  strokeWidth={apilado ? 2 : 0}
                  isAnimationActive={false}
                />
              );
            })}
          </BarChart>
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
