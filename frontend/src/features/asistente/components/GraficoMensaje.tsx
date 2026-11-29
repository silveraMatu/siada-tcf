import { Download, Table2 } from 'lucide-react';
import { toPng } from 'html-to-image';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

import {
  GraficoBarras,
  GraficoDona,
  GraficoLinea,
  TablaDatosGrafico,
} from '@/components/charts';
import { Button } from '@/components/ui/button';
import { formatearNumero } from '@/lib/formato';
import { nombreDeImagen } from '../lib/nombre-imagen';
import type { GraficoAsistente } from '../types';

/** Barras acostadas cuando hay muchas categorías o etiquetas largas: así se pueden leer. */
function esHorizontal(grafico: GraficoAsistente): boolean {
  return (
    grafico.categorias.length > 8 ||
    grafico.categorias.some((categoria) => categoria.length > 14)
  );
}

interface Props {
  grafico: GraficoAsistente;
}

/**
 * Un gráfico dentro del hilo del copiloto. Se puede ver como tabla (los números exactos) y bajar como
 * imagen: la imagen se arma en el navegador con lo que ya está en pantalla, nada se envía al servidor.
 * Los textos que escribió el modelo (título, series) se muestran como texto, nunca como HTML.
 */
export function GraficoMensaje({ grafico }: Props) {
  const [verDatos, setVerDatos] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const area = useRef<HTMLDivElement>(null);

  const datos = { categorias: grafico.categorias, series: grafico.series };

  async function descargarImagen() {
    if (!area.current) return;
    setDescargando(true);
    try {
      const url = await toPng(area.current, {
        pixelRatio: 2,
        // sin fondo el PNG sale transparente y en modo oscuro el texto queda ilegible
        backgroundColor: getComputedStyle(area.current).backgroundColor,
      });
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombreDeImagen(grafico.titulo);
      enlace.click();
    } catch {
      toast.error('No se pudo generar la imagen. Use «Ver datos» para copiar los valores.');
    } finally {
      setDescargando(false);
    }
  }

  return (
    <section
      aria-label={`Gráfico: ${grafico.titulo}`}
      className="max-w-[92%] space-y-3 rounded-lg border bg-card p-3.5 text-card-foreground"
    >
      <div ref={area} className="space-y-3 bg-card">
        <h3 className="text-sm font-semibold">{grafico.titulo}</h3>
        {verDatos ? (
          <div className="overflow-auto rounded-md border">
            <TablaDatosGrafico
              datos={datos}
              titulo={grafico.titulo}
              formatoValor={formatearNumero}
            />
          </div>
        ) : grafico.tipo === 'torta' ? (
          <GraficoDona
            datos={datos}
            titulo={grafico.titulo}
            formatoValor={formatearNumero}
            tablaAccesible={!verDatos}
          />
        ) : grafico.tipo === 'linea' ? (
          <GraficoLinea
            datos={datos}
            titulo={grafico.titulo}
            formatoValor={formatearNumero}
            tablaAccesible={!verDatos}
          />
        ) : (
          <GraficoBarras
            datos={datos}
            titulo={grafico.titulo}
            orientacion={esHorizontal(grafico) ? 'horizontal' : 'vertical'}
            formatoValor={formatearNumero}
            tablaAccesible={!verDatos}
          />
        )}
        {grafico.parcial && (
          <p className="text-xs text-muted-foreground">
            Hay más datos que los mostrados: el gráfico incluye solo los primeros.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={verDatos}
          onClick={() => setVerDatos((actual) => !actual)}
          className="min-h-9"
        >
          <Table2 className="size-3.5" aria-hidden />
          {verDatos ? 'Ver gráfico' : 'Ver datos'}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={verDatos || descargando}
          onClick={() => void descargarImagen()}
          className="min-h-9"
        >
          <Download className="size-3.5" aria-hidden />
          {descargando ? 'Generando…' : 'Descargar imagen'}
        </Button>
      </div>
    </section>
  );
}
