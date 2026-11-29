import { ArrowLeft, Building2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { GraficoBarras, GraficoDona } from '@/components/charts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorAlert } from '@/components/feedback/ErrorAlert';
import { Skeleton } from '@/components/ui/skeleton';
import { formatearEntero, formatearImporte } from '@/lib/formato';
import { useDetalleOrganismoPanel } from '../hooks/usePanelJuez';
import {
  datosEstados,
  datosEvolucion,
  datosHallazgosPorCategoria,
  datosHallazgosPorRegla,
  nombreCompleto,
} from '../lib/datos-graficos';
import { ListaRendicionesOrganismo } from './ListaRendicionesOrganismo';
import { SeccionPanel, SinDatos } from './SeccionPanel';
import { SelectorEjercicio } from './SelectorEjercicio';
import { TablaHallazgos } from './TablaHallazgos';
import { TarjetaKpi } from './TarjetaKpi';

function Volver() {
  return (
    <Link
      to="/panel"
      className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Volver al panel
    </Link>
  );
}

/**
 * El detalle de un organismo para el juez: sus hallazgos confirmados, cómo evolucionan mes a mes y sus rendiciones, con
 * el informe PDF de las que ya cerraron. Son resultados de la auditoría: los libros no se ven desde acá.
 */
export function DetalleOrganismoPage() {
  const { id } = useParams<{ id: string }>();
  const organismoId = Number(id);
  const [ejercicio, setEjercicio] = useState<number | undefined>();
  const { data, isPending, isError, error, refetch, isFetching } =
    useDetalleOrganismoPanel(organismoId, ejercicio);

  if (!Number.isInteger(organismoId) || organismoId <= 0) {
    return (
      <div className="space-y-6">
        <Volver />
        <EmptyState
          icon={Building2}
          title="No encontramos ese organismo"
          description="El enlace no es válido. Vuelva al panel y elija un organismo del listado."
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <Volver />

      {isPending ? (
        <div className="space-y-6" role="status" aria-label="Cargando el organismo">
          <Skeleton className="h-10 w-1/2" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-xl" />
            ))}
          </div>
        </div>
      ) : isError ? (
        <ErrorAlert error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : (
        <>
          <header className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight">
              {data.organismo.nombre}
            </h1>
            <p className="text-sm text-muted-foreground">
              {data.organismo.rubroEtiqueta} ·{' '}
              {data.organismo.auditor
                ? `Auditor: ${nombreCompleto(data.organismo.auditor)}`
                : 'Sin auditor asignado'}
              {!data.organismo.active && ' · Inactivo'}
            </p>
          </header>

          {data.ejercicioFiscal === null ? (
            <EmptyState
              icon={Building2}
              title="Este organismo todavía no tiene rendiciones"
              description="Cuando su responsable cargue una, el seguimiento aparece acá."
            />
          ) : (
            <>
              <SelectorEjercicio
                ejercicios={data.ejerciciosDisponibles}
                elegido={data.ejercicioFiscal}
                onElegir={setEjercicio}
              />

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <TarjetaKpi
                  etiqueta="Rendiciones del ejercicio"
                  valor={formatearEntero(data.resumen.rendiciones)}
                  detalle={`${data.resumen.rendicionesCerradas} con la auditoría cerrada`}
                />
                <TarjetaKpi
                  etiqueta="Hallazgos confirmados"
                  valor={formatearEntero(data.resumen.hallazgosConfirmados)}
                />
                <TarjetaKpi
                  etiqueta="Hallazgos descartados"
                  valor={formatearEntero(data.resumen.hallazgosDescartados)}
                  detalle="El auditor los revisó y no los confirmó"
                />
                <TarjetaKpi
                  etiqueta="Importe en discrepancia"
                  valor={formatearImporte(data.resumen.importeEnDiscrepancia)}
                  detalle="Puede contar dos veces un mismo error"
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <SeccionPanel
                  titulo="Estado de las rendiciones"
                  descripcion="Dónde está cada rendición del ejercicio."
                >
                  <GraficoDona
                    datos={datosEstados(data.estadosRendiciones)}
                    titulo="Estado de las rendiciones del organismo"
                    etiquetaTotal="rendiciones"
                    etiquetaCategoria="Estado"
                  />
                </SeccionPanel>

                <SeccionPanel
                  titulo="Importe en discrepancia por mes"
                  descripcion="Lo confirmado en la auditoría de cada mes."
                >
                  <GraficoBarras
                    datos={datosEvolucion(data.evolucionMensual)}
                    titulo="Importe en discrepancia por mes"
                    formatoValor={formatearImporte}
                    etiquetaCategoria="Mes"
                  />
                </SeccionPanel>

                <SeccionPanel
                  titulo="Hallazgos por categoría"
                  descripcion="Por lo que controla cada regla."
                >
                  {data.resumen.hallazgosConfirmados + data.resumen.hallazgosDescartados === 0 ? (
                    <SinDatos>Todavía no hay hallazgos en auditorías cerradas.</SinDatos>
                  ) : (
                    <GraficoBarras
                      datos={datosHallazgosPorCategoria(data.hallazgosPorCategoria)}
                      titulo="Hallazgos por categoría"
                      orientacion="horizontal"
                      apilado
                      etiquetaCategoria="Categoría"
                    />
                  )}
                </SeccionPanel>

                <SeccionPanel
                  titulo="Hallazgos por regla"
                  descripcion="Confirmados y descartados."
                >
                  {data.hallazgosPorRegla.length === 0 ? (
                    <SinDatos>Todavía no hay hallazgos en auditorías cerradas.</SinDatos>
                  ) : (
                    <GraficoBarras
                      datos={datosHallazgosPorRegla(data.hallazgosPorRegla)}
                      titulo="Hallazgos por regla del organismo"
                      apilado
                      etiquetaCategoria="Regla"
                    />
                  )}
                </SeccionPanel>
              </div>

              <SeccionPanel
                titulo="Rendiciones"
                descripcion="Las que ya cerraron su auditoría ofrecen el informe PDF."
              >
                <ListaRendicionesOrganismo
                  rendiciones={data.rendiciones}
                  organismoNombre={data.organismo.nombre}
                />
              </SeccionPanel>

              <SeccionPanel
                titulo="Hallazgos confirmados"
                descripcion="Lo que el auditor confirmó, con lo informado, lo esperado y quién lo revisó."
              >
                {data.hallazgos.length === 0 ? (
                  <SinDatos>No hay hallazgos confirmados en este ejercicio.</SinDatos>
                ) : (
                  <TablaHallazgos hallazgos={data.hallazgos} />
                )}
              </SeccionPanel>
            </>
          )}
        </>
      )}
    </div>
  );
}
