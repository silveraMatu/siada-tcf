import { Injectable } from '@nestjs/common';
import ExcelJS from 'exceljs';
import { GeneradorExcelInformePort } from '../../../../application/ports/out/generador-informe.port.js';
import {
  formatearFechaLibro,
  formatearMomento,
  formatearMonto,
  nombreCompleto,
  periodo,
} from '../../../../domain/informe/formato-informe.js';
import type { InformeAuditoria } from '../../../../domain/informe/informe-auditoria.domain.js';
import { AVISO_ANEXO } from '../../../../domain/informe/textos-informe.js';
import { etiquetaRubro } from '../../../../../organismos/domain/enums/rubro.enum.js';

const FORMATO_IMPORTE = '#,##0.00';

//el anexo de datos: una hoja con el resumen y otra con un hallazgo por fila, para filtrar y ordenar
@Injectable()
export class ExcelJsInformeAdapter implements GeneradorExcelInformePort {
  async generar(informe: InformeAuditoria): Promise<Buffer> {
    const libro = new ExcelJS.Workbook();
    libro.creator = 'SIADA';
    libro.title = `Anexo del informe de auditoría de ${informe.organismo.nombre}`;

    this.hojaResumen(libro, informe);
    this.hojaHallazgos(libro, informe);

    return Buffer.from(await libro.xlsx.writeBuffer());
  }

  private hojaResumen(
    libro: ExcelJS.Workbook,
    informe: InformeAuditoria,
  ): void {
    const hoja = libro.addWorksheet('Resumen');
    hoja.columns = [{ width: 32 }, { width: 70 }, { width: 14 }, { width: 14 }];

    hoja.addRow([AVISO_ANEXO]).font = { italic: true };
    hoja.addRow([]);
    const datos: [string, string][] = [
      ['Organismo', informe.organismo.nombre],
      ['Rubro', etiquetaRubro(informe.organismo.rubro)],
      ['Período', periodo(informe.mes, informe.ejercicioFiscal)],
      [
        'Resultado',
        informe.estadoFinal === 'AUDITADA' ? 'Auditada' : 'Con observaciones',
      ],
      [
        'Presentada por',
        `${nombreCompleto(informe.presentadaPor)} · ${formatearMomento(informe.presentadaEn)}`,
      ],
      [
        'Auditoría ejecutada por',
        `${nombreCompleto(informe.ejecutadaPor)} · ${formatearMomento(informe.ejecutadaEn)}`,
      ],
      [
        'Auditoría cerrada por',
        `${nombreCompleto(informe.cerradaPor)} · ${formatearMomento(informe.cerradaEn)}`,
      ],
      ['Versión de las reglas', informe.versionReglas],
      ['Observaciones confirmadas', String(informe.resumen.confirmadas)],
      ['Observaciones descartadas', String(informe.resumen.descartadas)],
      [
        'Diferencias confirmadas',
        formatearMonto(informe.resumen.diferenciaConfirmadas),
      ],
    ];
    for (const [etiqueta, valor] of datos) {
      const fila = hoja.addRow([etiqueta, valor]);
      fila.getCell(1).font = { bold: true };
    }

    hoja.addRow([]);
    const cabecera = hoja.addRow([
      'Regla',
      'Descripción',
      'Confirmadas',
      'Descartadas',
    ]);
    cabecera.font = { bold: true };
    for (const r of informe.resumen.porRegla) {
      hoja.addRow([
        r.codigoRegla,
        r.descripcionRegla,
        r.confirmadas,
        r.descartadas,
      ]);
    }
  }

  private hojaHallazgos(
    libro: ExcelJS.Workbook,
    informe: InformeAuditoria,
  ): void {
    const hoja = libro.addWorksheet('Hallazgos');
    hoja.columns = [
      { header: 'Decisión', key: 'decision', width: 13 },
      { header: 'Regla', key: 'regla', width: 8 },
      { header: 'Descripción de la regla', key: 'descripcionRegla', width: 30 },
      { header: 'Libro', key: 'libro', width: 18 },
      { header: 'Hallazgo', key: 'descripcion', width: 70 },
      { header: 'Fila o asiento', key: 'numero', width: 14 },
      { header: 'Fecha del movimiento', key: 'fecha', width: 18 },
      { header: 'Concepto', key: 'concepto', width: 36 },
      { header: 'Cheque', key: 'cheque', width: 12 },
      { header: 'Importes de la fila', key: 'importes', width: 44 },
      { header: 'Informado', key: 'informado', width: 16 },
      { header: 'Calculado', key: 'calculado', width: 16 },
      { header: 'Diferencia', key: 'diferencia', width: 16 },
      { header: 'Motivo del descarte', key: 'motivo', width: 44 },
      { header: 'Revisó', key: 'reviso', width: 26 },
      { header: 'Revisada el', key: 'revisadaEn', width: 18 },
    ];
    hoja.getRow(1).font = { bold: true };
    hoja.views = [{ state: 'frozen', ySplit: 1 }];

    for (const h of [...informe.confirmadas, ...informe.descartadas]) {
      const m = h.movimiento;
      hoja.addRow({
        decision: h.decision === 'CONFIRMADA' ? 'Confirmada' : 'Descartada',
        regla: h.codigoRegla,
        descripcionRegla: h.descripcionRegla,
        libro: h.libroOrigen,
        descripcion: h.descripcion,
        numero: m?.numero ?? null,
        fecha: m?.fecha ? formatearFechaLibro(m.fecha) : null,
        concepto: m?.concepto ?? null,
        cheque: m?.cheque ?? null,
        importes: m
          ? m.importes
              .map((i) => `${i.etiqueta}: ${formatearMonto(i.valor)}`)
              .join(' · ')
          : null,
        informado: h.valorInformado,
        calculado: h.valorCalculado,
        diferencia: h.diferencia,
        motivo: h.motivoDescarte,
        reviso: nombreCompleto(h.revisadaPor),
        revisadaEn: formatearMomento(h.revisadaEn),
      });
    }
    for (const columna of ['informado', 'calculado', 'diferencia']) {
      hoja.getColumn(columna).numFmt = FORMATO_IMPORTE;
    }
    hoja.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: 1, column: hoja.columns.length },
    };
  }
}
