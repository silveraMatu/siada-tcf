import { Injectable, NotFoundException } from '@nestjs/common';
import { etiquetaRubro } from '../../../organismos/domain/enums/rubro.enum.js';
import {
  conteoVacio,
  descripcionDeRegla,
  estadosEnOrden,
  ESTADOS_CERRADOS,
  hallazgosPorCategoria,
  hallazgosPorRegla,
  sumarImportes,
} from '../../domain/panel.logic.js';
import type {
  DetalleOrganismoPanel,
  EvolucionMensual,
  RendicionDelOrganismo,
} from '../../domain/panel.types.js';
import { PanelRepositoryPort } from '../ports/out/panel-repository.port.js';

//el detalle de un organismo para el juez: sus hallazgos confirmados, cómo evolucionan por mes y sus rendiciones, con
//el acceso al informe de las que ya se cerraron. Resultados de la auditoría, nunca los libros
@Injectable()
export class ObtenerDetalleOrganismoPanelUseCase {
  constructor(private readonly panel: PanelRepositoryPort) {}

  async execute(
    organismoId: number,
    ejercicioPedido?: number,
  ): Promise<DetalleOrganismoPanel> {
    const organismo = await this.panel.buscarOrganismo(organismoId);
    if (!organismo) {
      throw new NotFoundException(`El Organismo con ID ${organismoId} no existe.`);
    }

    const ejerciciosDisponibles =
      await this.panel.ejerciciosConRendiciones(organismoId);
    const ejercicioFiscal = ejercicioPedido ?? ejerciciosDisponibles[0] ?? null;

    const datosOrganismo = {
      id: organismo.organismoId,
      nombre: organismo.nombre,
      rubro: organismo.rubro,
      rubroEtiqueta: etiquetaRubro(organismo.rubro),
      active: organismo.active,
      auditor: organismo.auditor,
    };

    if (ejercicioFiscal === null) {
      return {
        organismo: datosOrganismo,
        ejercicioFiscal: null,
        ejerciciosDisponibles,
        resumen: {
          rendiciones: 0,
          rendicionesCerradas: 0,
          hallazgosConfirmados: 0,
          hallazgosDescartados: 0,
          importeEnDiscrepancia: 0,
        },
        estadosRendiciones: estadosEnOrden(conteoVacio()),
        hallazgosPorRegla: [],
        hallazgosPorCategoria: hallazgosPorCategoria([]),
        evolucionMensual: [],
        hallazgos: [],
        rendiciones: [],
      };
    }

    const [filasRendiciones, porRegla, confirmados] = await Promise.all([
      this.panel.rendicionesDelOrganismo(organismoId, ejercicioFiscal),
      this.panel.hallazgosPorRegla(ejercicioFiscal, organismoId),
      this.panel.hallazgosConfirmados(organismoId, ejercicioFiscal),
    ]);

    const estados = conteoVacio();
    for (const r of filasRendiciones) estados[r.estado] += 1;

    const rendiciones: RendicionDelOrganismo[] = filasRendiciones.map((r) => ({
      cuentaMensualId: r.cuentaMensualId,
      mes: r.mes,
      estado: r.estado,
      //el informe solo existe con la auditoría cerrada
      cerrada: ESTADOS_CERRADOS.includes(r.estado) && r.cerradaEn !== null,
      cerradaEn: r.cerradaEn,
      hallazgosConfirmados: r.confirmados,
      hallazgosDescartados: r.descartados,
      importeEnDiscrepancia: r.importe,
    }));

    const evolucionMensual: EvolucionMensual[] = rendiciones.map((r) => ({
      mes: r.mes,
      confirmados: r.hallazgosConfirmados,
      importeEnDiscrepancia: r.importeEnDiscrepancia,
    }));

    return {
      organismo: datosOrganismo,
      ejercicioFiscal,
      ejerciciosDisponibles,
      resumen: {
        rendiciones: rendiciones.length,
        rendicionesCerradas: rendiciones.filter((r) => r.cerrada).length,
        hallazgosConfirmados: rendiciones.reduce(
          (s, r) => s + r.hallazgosConfirmados,
          0,
        ),
        hallazgosDescartados: rendiciones.reduce(
          (s, r) => s + r.hallazgosDescartados,
          0,
        ),
        importeEnDiscrepancia: sumarImportes(
          rendiciones.map((r) => r.importeEnDiscrepancia),
        ),
      },
      estadosRendiciones: estadosEnOrden(estados),
      hallazgosPorRegla: hallazgosPorRegla(porRegla),
      hallazgosPorCategoria: hallazgosPorCategoria(porRegla),
      evolucionMensual,
      hallazgos: confirmados.map((h) => ({
        id: h.id,
        cuentaMensualId: h.cuentaMensualId,
        mes: h.mes,
        codigoRegla: h.codigoRegla,
        descripcionRegla: descripcionDeRegla(h.codigoRegla),
        libroOrigen: h.libroOrigen,
        descripcion: h.descripcion,
        valorInformado: h.valorInformado,
        valorCalculado: h.valorCalculado,
        diferencia: h.diferencia,
        revisadaPor: h.revisadaPor,
        revisadaEn: h.revisadaEn,
      })),
      rendiciones,
    };
  }
}
