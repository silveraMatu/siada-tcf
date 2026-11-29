import { LayoutDashboard } from 'lucide-react';
import { useState } from 'react';

import {
  GraficoBarras,
  GraficoDona,
} from '@/components/charts';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorAlert } from '@/components/feedback/ErrorAlert';
import { PageHeader } from '@/components/layout/PageHeader';
import { Skeleton } from '@/components/ui/skeleton';
import {
  formatearEntero,
  formatearImporte,
} from '@/lib/formato';
import { usePanelJuez } from '../hooks/usePanelJuez';
import {
  datosEstados,
  datosHallazgosPorRegla,
  datosProductividad,
} from '../lib/datos-graficos';
import { plural } from '../lib/texto';
import { FranjaAlertas } from './FranjaAlertas';
import { MatrizReincidencia } from './MatrizReincidencia';
import { RankingOrganismos } from './RankingOrganismos';
import { SeccionPanel, SinDatos } from './SeccionPanel';
import { SelectorEjercicio } from './SelectorEjercicio';
import { TablaProductividad } from './TablaProductividad';
import { TarjetaKpi } from './TarjetaKpi';

function CargandoPanel() {
  return (
    <div className="space-y-6" role="status" aria-label="Cargando el panel">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 rounded-xl" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

/**
 * El tablero del juez de trámite: cómo viene cada organismo en un ejercicio. Todo sale de las auditorías ya cerradas
 * (más los estados de las rendiciones); no muestra los libros. Cada organismo del ranking lleva a su detalle.
 */
export function PanelJuezPage() {
  const [ejercicio, setEjercicio] = useState<number | undefined>();
  const { data, isPending, isError, error, refetch, isFetching } =
    usePanelJuez(ejercicio);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Panel de seguimiento"
        description="Cómo viene cada organismo: rendiciones, hallazgos confirmados de las auditorías cerradas, reincidencia y trabajo de los auditores."
      />

      {isPending ? (
        <CargandoPanel />
      ) : isError ? (
        <ErrorAlert error={error} onRetry={() => void refetch()} retrying={isFetching} />
      ) : data.ejercicioFiscal === null ? (
        <EmptyState
          icon={LayoutDashboard}
          title="Todavía no hay rendiciones"
          description="Cuando los responsables carguen sus rendiciones, el seguimiento aparece acá."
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
              etiqueta="Organismos activos"
              valor={formatearEntero(data.tarjetas.organismosActivos)}
              detalle={
                data.tarjetas.organismosSinAuditor > 0
                  ? `${plural(data.tarjetas.organismosSinAuditor, 'sin auditor', 'sin auditor')}`
                  : 'Todos con auditor'
              }
              tono={data.tarjetas.organismosSinAuditor > 0 ? 'alerta' : 'normal'}
            />
            <TarjetaKpi
              etiqueta="Rendiciones del ejercicio"
              valor={formatearEntero(data.tarjetas.rendiciones)}
              detalle={`${data.tarjetas.rendicionesCerradas} con la auditoría cerrada`}
            />
            <TarjetaKpi
              etiqueta="Hallazgos confirmados"
              valor={formatearEntero(data.tarjetas.hallazgosConfirmados)}
              detalle="En auditorías cerradas"
            />
            <TarjetaKpi
              etiqueta="Importe en discrepancia"
              valor={formatearImporte(data.tarjetas.importeEnDiscrepancia)}
              detalle="Suma de lo confirmado; puede contar dos veces un mismo error"
            />
          </div>

          <FranjaAlertas alertas={data.alertas} />

          <div className="grid gap-6 lg:grid-cols-2">
            <SeccionPanel
              titulo="Estado de las rendiciones"
              descripcion="Dónde está cada rendición del ejercicio."
            >
              <GraficoDona
                datos={datosEstados(data.estadosRendiciones)}
                titulo="Estado de las rendiciones del ejercicio"
                etiquetaTotal="rendiciones"
                etiquetaCategoria="Estado"
              />
            </SeccionPanel>

            <SeccionPanel
              titulo="Hallazgos por regla"
              descripcion="Confirmados y descartados por el auditor, en auditorías cerradas."
            >
              {data.hallazgosPorRegla.length === 0 ? (
                <SinDatos>Todavía no hay hallazgos en auditorías cerradas.</SinDatos>
              ) : (
                <GraficoBarras
                  datos={datosHallazgosPorRegla(data.hallazgosPorRegla)}
                  titulo="Hallazgos por regla"
                  apilado
                  etiquetaCategoria="Regla"
                />
              )}
            </SeccionPanel>
          </div>

          <SeccionPanel
            titulo="Organismos por riesgo"
            descripcion="De mayor a menor importe en discrepancia. Toque un organismo para ver sus hallazgos e informes."
          >
            {data.organismos.length === 0 ? (
              <SinDatos>No hay organismos cargados.</SinDatos>
            ) : (
              <RankingOrganismos organismos={data.organismos} />
            )}
          </SeccionPanel>

          <div className="grid gap-6 lg:grid-cols-2">
            <SeccionPanel
              titulo="Trabajo de los auditores"
              descripcion="Auditorías que cerró cada uno y cuántos días pasan entre que se presenta una rendición y se cierra."
            >
              {data.productividad.length === 0 ? (
                <SinDatos>Todavía no hay auditores con organismos asignados.</SinDatos>
              ) : (
                <div className="space-y-4">
                  <GraficoBarras
                    datos={datosProductividad(data.productividad)}
                    titulo="Auditorías cerradas por auditor"
                    orientacion="horizontal"
                    altura={Math.max(120, data.productividad.length * 44 + 30)}
                    tablaAccesible={false}
                  />
                  <TablaProductividad productividad={data.productividad} />
                </div>
              )}
            </SeccionPanel>

            <SeccionPanel
              titulo="Reincidencia"
              descripcion="Reglas que se confirmaron en 2 o más meses distintos del ejercicio para un mismo organismo."
            >
              {data.reincidencia.length === 0 ? (
                <SinDatos>
                  Ninguna regla se repitió en dos meses o más: no hay reincidencia
                  en este ejercicio.
                </SinDatos>
              ) : (
                <MatrizReincidencia reincidencias={data.reincidencia} />
              )}
            </SeccionPanel>
          </div>
        </>
      )}
    </div>
  );
}
