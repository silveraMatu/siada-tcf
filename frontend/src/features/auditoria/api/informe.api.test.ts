import { beforeEach, describe, expect, it, vi } from 'vitest';

import { api } from '@/lib/api';
import {
  descargarInforme,
  nombreDeDescarga,
  verificarInforme,
} from './informe.api';

vi.mock('@/lib/api', () => ({ api: { get: vi.fn(), post: vi.fn() } }));

beforeEach(() => vi.clearAllMocks());

describe('nombreDeDescarga', () => {
  it('saca el nombre del header Content-Disposition', () => {
    expect(
      nombreDeDescarga(
        'attachment; filename="informe-auditoria-pirane-2026-03.pdf"',
        'x.pdf',
      ),
    ).toBe('informe-auditoria-pirane-2026-03.pdf');
  });

  it('sin header usa el nombre por defecto', () => {
    expect(nombreDeDescarga(undefined, 'informe-auditoria.pdf')).toBe(
      'informe-auditoria.pdf',
    );
    expect(nombreDeDescarga('attachment', 'informe-auditoria.pdf')).toBe(
      'informe-auditoria.pdf',
    );
  });
});

describe('descargarInforme', () => {
  it('pide el PDF como blob y devuelve el archivo con el nombre del servidor', async () => {
    const blob = new Blob(['%PDF-']);
    vi.mocked(api.get).mockResolvedValue({
      data: blob,
      headers: { 'content-disposition': 'attachment; filename="a.pdf"' },
    });

    const archivo = await descargarInforme(5, 'pdf');

    expect(api.get).toHaveBeenCalledWith(
      '/auditoria/cuentas-mensuales/5/informe/pdf',
      { responseType: 'blob' },
    );
    expect(archivo).toEqual({ blob, nombre: 'a.pdf' });
  });

  it('el anexo sale de la ruta de Excel', async () => {
    vi.mocked(api.get).mockResolvedValue({ data: new Blob(), headers: {} });

    const archivo = await descargarInforme(5, 'excel');

    expect(api.get).toHaveBeenCalledWith(
      '/auditoria/cuentas-mensuales/5/informe/excel',
      { responseType: 'blob' },
    );
    expect(archivo.nombre).toBe('anexo-informe.xlsx');
  });
});

describe('verificarInforme', () => {
  it('sube el PDF en el campo «archivo» y devuelve el resultado', async () => {
    const respuesta = { original: false };
    vi.mocked(api.post).mockResolvedValue({ data: respuesta });
    const archivo = new File(['%PDF-'], 'informe.pdf', {
      type: 'application/pdf',
    });

    const resultado = await verificarInforme(archivo);

    const [ruta, cuerpo] = vi.mocked(api.post).mock.calls[0];
    expect(ruta).toBe('/auditoria/informes/verificar');
    expect((cuerpo as FormData).get('archivo')).toBe(archivo);
    expect(resultado).toBe(respuesta);
  });
});
