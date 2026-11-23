import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import { GeneradorPdfInformePort } from '../../../../application/ports/out/generador-informe.port.js';
import {
  formatearFechaLibro,
  formatearMomento,
  formatearMonto,
  nombreCompleto,
  periodo,
} from '../../../../domain/informe/formato-informe.js';
import type {
  HallazgoInforme,
  InformeAuditoria,
  LibroInforme,
  MovimientoInforme,
} from '../../../../domain/informe/informe-auditoria.domain.js';
import {
  leyendaVerificacion,
  resumenEjecutivo,
  TEXTO_SIN_CONFIRMADAS,
  TEXTO_SIN_DESCARTADAS,
  tituloResultado,
} from '../../../../domain/informe/textos-informe.js';
import { etiquetaRubro } from '../../../../../organismos/domain/enums/rubro.enum.js';

type Doc = InstanceType<typeof PDFDocument>;

const MARGEN = 50;
const ANCHO_PAGINA = 595.28; //A4
const ANCHO = ANCHO_PAGINA - 2 * MARGEN;
const BASE = 'Helvetica';
const NEGRITA = 'Helvetica-Bold';
const COLOR = {
  texto: '#1f2937',
  suave: '#6b7280',
  linea: '#d1d5db',
  acento: '#1e3a8a',
  ok: '#166534',
  alerta: '#991b1b',
};

const NOMBRE_LIBRO: Record<string, string> = {
  LIBRO_BANCO: 'Libro banco',
  INGRESOS_EGRESOS: 'Ingresos y egresos',
  RACI: 'RACI',
  RAI: 'RAI',
};

//lo que no está en la tipografía del PDF (emojis, símbolos raros) se cambia por «?» en vez de salir como basura;
//los textos de los libros los escribe el responsable
const imprimible = (texto: string): string =>
  texto.replace(/[^ -~ -ÿ–—‘’“”•…\n]/g, '?');

function describirMovimiento(m: MovimientoInforme): string {
  const partes = [
    m.numero !== null
      ? `${m.libro === 'INGRESOS_EGRESOS' ? 'Fila' : 'Asiento'} ${m.numero}`
      : null,
    m.fecha ? formatearFechaLibro(m.fecha) : null,
    m.concepto,
    m.cheque ? `Cheque ${m.cheque}` : null,
    ...m.importes.map((i) => `${i.etiqueta}: ${formatearMonto(i.valor)}`),
  ].filter((p): p is string => !!p);
  return partes.join(' · ');
}

@Injectable()
export class PdfKitInformeAdapter implements GeneradorPdfInformePort {
  async generar(
    informe: InformeAuditoria,
    numero: number,
    emitidoEn: Date,
  ): Promise<Buffer> {
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGEN,
      bufferPages: true,
      info: {
        Title: `Informe de auditoría N.º ${numero}`,
        Author: 'SIADA',
        Subject: `${informe.organismo.nombre} · ${periodo(informe.mes, informe.ejercicioFiscal)}`,
      },
    });
    const partes: Buffer[] = [];
    doc.on('data', (parte: Buffer) => partes.push(parte));
    const terminado = new Promise<Buffer>((resolver, rechazar) => {
      doc.on('end', () => resolver(Buffer.concat(partes)));
      doc.on('error', rechazar);
    });

    this.portada(doc, informe, numero, emitidoEn);
    this.identificacion(doc, informe);
    this.resumen(doc, informe);
    this.hallazgos(
      doc,
      'Observaciones confirmadas',
      informe.confirmadas,
      TEXTO_SIN_CONFIRMADAS,
    );
    this.hallazgos(
      doc,
      'Observaciones descartadas',
      informe.descartadas,
      TEXTO_SIN_DESCARTADAS,
    );
    this.conclusion(doc, informe);
    this.firma(doc, informe, numero, emitidoEn);
    this.pie(doc, numero);

    doc.end();
    return terminado;
  }

  //----- bloques

  private portada(
    doc: Doc,
    informe: InformeAuditoria,
    numero: number,
    emitidoEn: Date,
  ): void {
    doc
      .font(BASE)
      .fontSize(9)
      .fillColor(COLOR.suave)
      .text('SIADA · Sistema Inteligente de Analítica de Datos para Auditoría');
    doc.moveDown(0.8);
    doc
      .font(NEGRITA)
      .fontSize(22)
      .fillColor(COLOR.acento)
      .text('Informe de auditoría');
    doc.moveDown(0.3);
    doc
      .font(NEGRITA)
      .fontSize(14)
      .fillColor(COLOR.texto)
      .text(imprimible(informe.organismo.nombre));
    doc
      .font(BASE)
      .fontSize(11)
      .fillColor(COLOR.suave)
      .text(periodo(informe.mes, informe.ejercicioFiscal));
    doc.moveDown(0.8);
    doc
      .font(NEGRITA)
      .fontSize(11)
      .fillColor(informe.estadoFinal === 'AUDITADA' ? COLOR.ok : COLOR.alerta)
      .text(tituloResultado(informe));
    doc.moveDown(0.3);
    doc
      .font(BASE)
      .fontSize(9)
      .fillColor(COLOR.suave)
      .text(
        `Informe N.º ${numero} · emitido el ${formatearMomento(emitidoEn)}`,
      );
    doc.moveDown(1);
  }

  //`espacio` es lo que debe quedar libre en la página para que el título no se quede solo al pie
  private titulo(doc: Doc, texto: string, espacio = 60): void {
    this.asegurar(doc, espacio);
    doc.moveDown(0.6);
    doc.font(NEGRITA).fontSize(12).fillColor(COLOR.acento).text(texto);
    const y = doc.y + 2;
    doc
      .moveTo(MARGEN, y)
      .lineTo(MARGEN + ANCHO, y)
      .strokeColor(COLOR.linea)
      .lineWidth(0.7)
      .stroke();
    doc.moveDown(0.5);
    doc.fillColor(COLOR.texto);
  }

  private asegurar(doc: Doc, alto: number): void {
    if (doc.y + alto > doc.page.height - doc.page.margins.bottom - 20) {
      doc.addPage();
    }
  }

  private dato(doc: Doc, etiqueta: string, valor: string): void {
    this.asegurar(doc, 16);
    const y = doc.y;
    doc
      .font(NEGRITA)
      .fontSize(9)
      .fillColor(COLOR.suave)
      .text(etiqueta, MARGEN, y, { width: 130 });
    doc
      .font(BASE)
      .fontSize(9.5)
      .fillColor(COLOR.texto)
      .text(imprimible(valor), MARGEN + 135, y, { width: ANCHO - 135 });
    doc.x = MARGEN;
  }

  private identificacion(doc: Doc, informe: InformeAuditoria): void {
    this.titulo(doc, '1. Identificación y trazabilidad');
    this.dato(doc, 'Organismo', informe.organismo.nombre);
    this.dato(doc, 'Rubro', etiquetaRubro(informe.organismo.rubro));
    this.dato(doc, 'Período', periodo(informe.mes, informe.ejercicioFiscal));
    this.dato(
      doc,
      'Presentada por',
      `${nombreCompleto(informe.presentadaPor)} · ${formatearMomento(informe.presentadaEn)}`,
    );
    this.dato(
      doc,
      'Auditoría ejecutada por',
      `${nombreCompleto(informe.ejecutadaPor)} · ${formatearMomento(informe.ejecutadaEn)}`,
    );
    this.dato(
      doc,
      'Auditoría cerrada por',
      `${nombreCompleto(informe.cerradaPor)} · ${formatearMomento(informe.cerradaEn)}`,
    );
    this.dato(doc, 'Versión de las reglas', informe.versionReglas);

    doc.moveDown(0.6);
    this.asegurar(doc, 60);
    doc
      .font(NEGRITA)
      .fontSize(10)
      .fillColor(COLOR.texto)
      .text('Libros auditados', MARGEN);
    doc.moveDown(0.3);
    if (informe.libros.length === 0) {
      doc
        .font(BASE)
        .fontSize(9)
        .fillColor(COLOR.suave)
        .text('La rendición no tenía libros cargados.');
      return;
    }
    for (const libro of informe.libros) this.libro(doc, libro);
  }

  private libro(doc: Doc, libro: LibroInforme): void {
    this.asegurar(doc, 46);
    const cuenta = libro.numeroCuentaCte
      ? ` · cuenta ${libro.numeroCuentaCte}`
      : '';
    doc
      .font(NEGRITA)
      .fontSize(9)
      .fillColor(COLOR.texto)
      .text(`${NOMBRE_LIBRO[libro.libro] ?? libro.libro}${cuenta}`, MARGEN);
    doc
      .font(BASE)
      .fontSize(8.5)
      .fillColor(COLOR.suave)
      .text(
        `Subido por ${nombreCompleto(libro.subidoPor)} · ${formatearMomento(libro.subidoEn)}`,
      );
    doc
      .font('Courier')
      .fontSize(7)
      .fillColor(COLOR.suave)
      .text(`sha256 ${libro.hashContenido ?? '—'}`);
    doc.moveDown(0.4);
  }

  private resumen(doc: Doc, informe: InformeAuditoria): void {
    this.titulo(doc, '2. Resumen ejecutivo');
    const { confirmadas, descartadas, diferenciaConfirmadas, porRegla } =
      informe.resumen;

    this.dato(doc, 'Confirmadas', String(confirmadas));
    this.dato(doc, 'Descartadas', String(descartadas));
    this.dato(
      doc,
      'Diferencias confirmadas',
      formatearMonto(diferenciaConfirmadas),
    );
    doc.moveDown(0.5);

    for (const parrafo of resumenEjecutivo(informe)) {
      this.asegurar(doc, 40);
      doc
        .font(BASE)
        .fontSize(10)
        .fillColor(COLOR.texto)
        .text(imprimible(parrafo), MARGEN, doc.y, {
          width: ANCHO,
          align: 'justify',
        });
      doc.moveDown(0.5);
    }

    if (porRegla.length > 0) {
      this.asegurar(doc, 40);
      doc
        .font(NEGRITA)
        .fontSize(10)
        .fillColor(COLOR.texto)
        .text('Por regla', MARGEN);
      doc.moveDown(0.3);
      for (const r of porRegla) {
        this.asegurar(doc, 14);
        doc
          .font(BASE)
          .fontSize(9)
          .fillColor(COLOR.texto)
          .text(
            `${r.codigoRegla} · ${r.descripcionRegla}: ${r.confirmadas} confirmada${r.confirmadas === 1 ? '' : 's'}, ${r.descartadas} descartada${r.descartadas === 1 ? '' : 's'}`,
            MARGEN,
          );
      }
    }
  }

  private hallazgos(
    doc: Doc,
    titulo: string,
    hallazgos: HallazgoInforme[],
    vacio: string,
  ): void {
    const numeroSeccion = titulo.includes('confirmadas') ? 3 : 4;
    this.titulo(doc, `${numeroSeccion}. ${titulo}`, 150);
    if (hallazgos.length === 0) {
      doc.font(BASE).fontSize(9.5).fillColor(COLOR.suave).text(vacio, MARGEN);
      return;
    }
    hallazgos.forEach((h, i) => this.hallazgo(doc, h, i + 1));
  }

  private hallazgo(doc: Doc, h: HallazgoInforme, orden: number): void {
    const lineas: {
      texto: string;
      fuente: string;
      tamano: number;
      color: string;
    }[] = [
      {
        texto: `${orden}. ${h.codigoRegla} · ${h.descripcionRegla}`,
        fuente: NEGRITA,
        tamano: 10,
        color: COLOR.texto,
      },
      {
        texto: `Libro de origen: ${NOMBRE_LIBRO[h.libroOrigen] ?? h.libroOrigen}`,
        fuente: BASE,
        tamano: 8.5,
        color: COLOR.suave,
      },
      { texto: h.descripcion, fuente: BASE, tamano: 9.5, color: COLOR.texto },
    ];
    if (h.movimiento) {
      lineas.push({
        texto: `Movimiento: ${describirMovimiento(h.movimiento)}`,
        fuente: BASE,
        tamano: 9,
        color: COLOR.texto,
      });
    }
    if (
      h.valorInformado !== null ||
      h.valorCalculado !== null ||
      h.diferencia !== null
    ) {
      lineas.push({
        texto: [
          h.valorInformado !== null
            ? `Informado: ${formatearMonto(h.valorInformado)}`
            : null,
          h.valorCalculado !== null
            ? `Calculado: ${formatearMonto(h.valorCalculado)}`
            : null,
          h.diferencia !== null
            ? `Diferencia: ${formatearMonto(h.diferencia)}`
            : null,
        ]
          .filter(Boolean)
          .join('   '),
        fuente: NEGRITA,
        tamano: 9,
        color: COLOR.texto,
      });
    }
    if (h.decision === 'DESCARTADA') {
      lineas.push({
        texto: `Motivo del descarte: ${h.motivoDescarte ?? '—'}`,
        fuente: BASE,
        tamano: 9,
        color: COLOR.texto,
      });
    }
    lineas.push({
      texto: `Revisó ${nombreCompleto(h.revisadaPor)} · ${formatearMomento(h.revisadaEn)}`,
      fuente: BASE,
      tamano: 8,
      color: COLOR.suave,
    });

    //un hallazgo no se parte entre dos páginas
    const alto = lineas.reduce((suma, l) => {
      doc.font(l.fuente).fontSize(l.tamano);
      return (
        suma + doc.heightOfString(imprimible(l.texto), { width: ANCHO }) + 2
      );
    }, 14);
    this.asegurar(doc, alto);

    for (const l of lineas) {
      doc
        .font(l.fuente)
        .fontSize(l.tamano)
        .fillColor(l.color)
        .text(imprimible(l.texto), MARGEN, doc.y, { width: ANCHO });
      doc.moveDown(0.15);
    }
    const y = doc.y + 4;
    doc
      .moveTo(MARGEN, y)
      .lineTo(MARGEN + ANCHO, y)
      .strokeColor(COLOR.linea)
      .lineWidth(0.4)
      .stroke();
    doc.y = y + 6;
  }

  private conclusion(doc: Doc, informe: InformeAuditoria): void {
    this.titulo(doc, '5. Conclusión del auditor');
    doc
      .font(BASE)
      .fontSize(10)
      .fillColor(COLOR.texto)
      .text(imprimible(informe.conclusion) || '—', MARGEN, doc.y, {
        width: ANCHO,
        align: 'justify',
      });
  }

  private firma(
    doc: Doc,
    informe: InformeAuditoria,
    numero: number,
    emitidoEn: Date,
  ): void {
    this.asegurar(doc, 190);
    doc.moveDown(2.5);
    const y = doc.y + 30;
    doc
      .moveTo(MARGEN, y)
      .lineTo(MARGEN + 220, y)
      .strokeColor(COLOR.texto)
      .lineWidth(0.7)
      .stroke();
    doc.y = y + 4;
    doc
      .font(NEGRITA)
      .fontSize(9.5)
      .fillColor(COLOR.texto)
      .text('Firma del auditor', MARGEN, doc.y);
    doc
      .font(BASE)
      .fontSize(9.5)
      .text(`Aclaración: ${nombreCompleto(informe.cerradaPor)}`, MARGEN);
    doc.text(`Fecha de emisión: ${formatearMomento(emitidoEn)}`, MARGEN);
    doc.moveDown(1.2);
    doc
      .font(BASE)
      .fontSize(8.5)
      .fillColor(COLOR.suave)
      .text(leyendaVerificacion(numero), MARGEN, doc.y, { width: ANCHO });
  }

  //número de página y de informe en todas las hojas; el margen inferior se anula un instante para poder escribir ahí
  //sin que el texto salte a una página nueva
  private pie(doc: Doc, numero: number): void {
    const rango = doc.bufferedPageRange();
    for (let i = rango.start; i < rango.start + rango.count; i++) {
      doc.switchToPage(i);
      const margenInferior = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const y = doc.page.height - 34;
      doc.font(BASE).fontSize(8).fillColor(COLOR.suave);
      doc.text(`SIADA · Informe de auditoría N.º ${numero}`, MARGEN, y, {
        width: ANCHO / 2,
        align: 'left',
        lineBreak: false,
      });
      doc.text(
        `Página ${i - rango.start + 1} de ${rango.count}`,
        MARGEN + ANCHO / 2,
        y,
        { width: ANCHO / 2, align: 'right', lineBreak: false },
      );
      doc.page.margins.bottom = margenInferior;
    }
  }
}
