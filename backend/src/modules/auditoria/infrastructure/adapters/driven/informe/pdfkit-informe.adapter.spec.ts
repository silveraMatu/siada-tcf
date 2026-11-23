import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { informeEjemplo } from '../../../../domain/informe/informe-ejemplo.js';
import { ExcelJsInformeAdapter } from './exceljs-informe.adapter.js';
import { PdfKitInformeAdapter } from './pdfkit-informe.adapter.js';

describe('PdfKitInformeAdapter', () => {
  const emitidoEn = new Date('2026-11-23T20:00:00Z');

  it('genera un PDF', async () => {
    const pdf = await new PdfKitInformeAdapter().generar(
      informeEjemplo(),
      42,
      emitidoEn,
    );

    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(2000);
    // para ver cómo quedó: INFORME_PDF_SALIDA=/ruta/informe.pdf npm test
    if (process.env.INFORME_PDF_SALIDA) {
      writeFileSync(process.env.INFORME_PDF_SALIDA, pdf);
    }
  });

  it('con muchos hallazgos pagina sin fallar', async () => {
    const base = informeEjemplo();
    const muchos = {
      ...base,
      confirmadas: Array.from({ length: 80 }, () => base.confirmadas[0]),
    };

    const pdf = await new PdfKitInformeAdapter().generar(muchos, 1, emitidoEn);

    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  });

  it('dos emisiones del mismo informe no dan el mismo archivo (llevan la fecha y el número)', async () => {
    const generador = new PdfKitInformeAdapter();
    const a = await generador.generar(informeEjemplo(), 1, emitidoEn);
    const b = await generador.generar(informeEjemplo(), 2, emitidoEn);

    expect(a.equals(b)).toBe(false);
  });
});

describe('ExcelJsInformeAdapter', () => {
  it('genera un libro de Excel válido', async () => {
    const xlsx = await new ExcelJsInformeAdapter().generar(informeEjemplo());

    // un .xlsx es un zip
    expect(xlsx.subarray(0, 2).toString('latin1')).toBe('PK');
  });
});
