import { Injectable } from '@nestjs/common';
import {
  armarAlertas,
  armarRanking,
  armarReincidencia,
  estadosEnOrden,
  hallazgosPorRegla,
  sumarEstados,
  sumarImportes,
  totalCerradas,
  totalRendiciones,
} from '../../domain/panel.logic.js';
import type { PanelJuez } from '../../domain/panel.types.js';
import { PanelRepositoryPort } from '../ports/out/panel-repository.port.js';

//el tablero del juez de trámite: el estado de todos los organismos en un ejercicio. Solo agregados y resultados de
//auditorías cerradas; nunca los libros
@Injectable()
export class ObtenerPanelJuezUseCase {
  constructor(private readonly panel: PanelRepositoryPort) {}

  //`ahora` se inyecta para poder probar las alertas por antigüedad
  async execute(
    ejercicioPedido?: number,
    ahora: Date = new Date(),
  ): Promise<PanelJuez> {
    const ejerciciosDisponibles = await this.panel.ejerciciosConRendiciones();
    //sin ejercicio se usa el más reciente que tenga datos
    const ejercicioFiscal = ejercicioPedido ?? ejerciciosDisponibles[0] ?? null;

    if (ejercicioFiscal === null) {
      return {
        ejercicioFiscal: null,
        ejerciciosDisponibles,
        tarjetas: {
          organismosActivos: 0,
          organismosSinAuditor: 0,
          rendiciones: 0,
          rendicionesCerradas: 0,
          hallazgosConfirmados: 0,
          importeEnDiscrepancia: 0,
        },
        estadosRendiciones: estadosEnOrden(sumarEstados([])),
        organismos: [],
        hallazgosPorRegla: [],
        productividad: [],
        reincidencia: [],
        alertas: [],
      };
    }

    const [
      organismos,
      hallazgosOrganismo,
      porRegla,
      productividad,
      reincidencias,
      pendientes,
    ] = await Promise.all([
      this.panel.resumenOrganismos(ejercicioFiscal),
      this.panel.hallazgosPorOrganismo(ejercicioFiscal),
      this.panel.hallazgosPorRegla(ejercicioFiscal),
      this.panel.productividadAuditores(ejercicioFiscal),
      this.panel.reincidencias(ejercicioFiscal),
      this.panel.rendicionesSinAuditar(ejercicioFiscal),
    ]);

    const estados = sumarEstados(organismos.map((o) => o.estados));
    const activos = organismos.filter((o) => o.active);

    return {
      ejercicioFiscal,
      ejerciciosDisponibles,
      tarjetas: {
        organismosActivos: activos.length,
        organismosSinAuditor: activos.filter((o) => o.auditor === null).length,
        rendiciones: totalRendiciones(estados),
        rendicionesCerradas: totalCerradas(estados),
        hallazgosConfirmados: hallazgosOrganismo.reduce(
          (suma, h) => suma + h.confirmados,
          0,
        ),
        importeEnDiscrepancia: sumarImportes(
          hallazgosOrganismo.map((h) => h.importe),
        ),
      },
      estadosRendiciones: estadosEnOrden(estados),
      organismos: armarRanking(organismos, hallazgosOrganismo),
      hallazgosPorRegla: hallazgosPorRegla(porRegla),
      productividad: [...productividad].sort(
        (a, b) =>
          b.auditoriasCerradas - a.auditoriasCerradas ||
          a.auditor.apellido.localeCompare(b.auditor.apellido, 'es'),
      ),
      reincidencia: armarReincidencia(reincidencias),
      alertas: armarAlertas(organismos, pendientes, ahora),
    };
  }
}
