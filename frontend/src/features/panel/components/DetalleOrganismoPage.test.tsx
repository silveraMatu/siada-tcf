// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { descargarInforme } from '@/features/auditoria/api/informe.api';
import { descargarBlob } from '@/features/actividad/lib/descargar';
import { obtenerDetalleOrganismoPanel } from '../api/panel.api';
import type { DetalleOrganismoPanel } from '../types';
import { DetalleOrganismoPage } from './DetalleOrganismoPage';

vi.mock('../api/panel.api', () => ({
  obtenerPanelJuez: vi.fn(),
  obtenerDetalleOrganismoPanel: vi.fn(),
}));
vi.mock('@/features/auditoria/api/informe.api', () => ({
  descargarInforme: vi.fn(),
}));
vi.mock('@/features/actividad/lib/descargar', () => ({ descargarBlob: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

// jsdom no trae ResizeObserver, que Recharts usa para medir el contenedor.
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const DETALLE: DetalleOrganismoPanel = {
  organismo: {
    id: 5,
    nombre: 'Dirección de Parques',
    rubro: 'TURISMO',
    rubroEtiqueta: 'Turismo (Ministerio de Turismo)',
    active: true,
    auditor: { id: 2, nombre: 'Marta', apellido: 'Ledesma' },
  },
  ejercicioFiscal: 2026,
  ejerciciosDisponibles: [2026, 2025],
  resumen: {
    rendiciones: 3,
    rendicionesCerradas: 2,
    hallazgosConfirmados: 2,
    hallazgosDescartados: 1,
    importeEnDiscrepancia: 200,
  },
  estadosRendiciones: [
    { estado: 'EN_BORRADOR', cantidad: 1 },
    { estado: 'LISTO_PARA_AUDITAR', cantidad: 0 },
    { estado: 'EN_AUDITORIA', cantidad: 0 },
    { estado: 'AUDITADA', cantidad: 0 },
    { estado: 'CON_OBSERVACIONES', cantidad: 2 },
  ],
  hallazgosPorRegla: [
    { codigoRegla: 'V2', descripcion: 'Saldo de banco', confirmados: 2, descartados: 0 },
    { codigoRegla: 'C6', descripcion: 'Saldo final', confirmados: 0, descartados: 1 },
  ],
  hallazgosPorCategoria: [
    { clave: 'saldos', titulo: 'Saldos y sumas', confirmados: 2, descartados: 0 },
    { clave: 'cruces', titulo: 'Cruces de importes', confirmados: 0, descartados: 1 },
  ],
  evolucionMensual: [
    { mes: 1, confirmados: 1, importeEnDiscrepancia: 100 },
    { mes: 2, confirmados: 1, importeEnDiscrepancia: 100 },
    { mes: 3, confirmados: 0, importeEnDiscrepancia: 0 },
  ],
  hallazgos: [
    {
      id: 10,
      cuentaMensualId: 101,
      mes: 1,
      codigoRegla: 'V2',
      descripcionRegla: 'Saldo de banco',
      libroOrigen: 'INGRESOS_EGRESOS',
      descripcion: 'No cuadra',
      valorInformado: 1400,
      valorCalculado: 1500,
      diferencia: 100,
      revisadaPor: { id: 2, nombre: 'Marta', apellido: 'Ledesma' },
      revisadaEn: '2026-03-10T12:00:00.000Z',
    },
  ],
  rendiciones: [
    {
      cuentaMensualId: 101,
      mes: 1,
      estado: 'CON_OBSERVACIONES',
      cerrada: true,
      cerradaEn: '2026-03-10T12:00:00.000Z',
      hallazgosConfirmados: 1,
      hallazgosDescartados: 1,
      importeEnDiscrepancia: 100,
    },
    {
      cuentaMensualId: 102,
      mes: 2,
      estado: 'CON_OBSERVACIONES',
      cerrada: true,
      cerradaEn: '2026-04-10T12:00:00.000Z',
      hallazgosConfirmados: 1,
      hallazgosDescartados: 0,
      importeEnDiscrepancia: 100,
    },
    {
      cuentaMensualId: 103,
      mes: 3,
      estado: 'EN_BORRADOR',
      cerrada: false,
      cerradaEn: null,
      hallazgosConfirmados: 0,
      hallazgosDescartados: 0,
      importeEnDiscrepancia: 0,
    },
  ],
};

function renderPagina(ruta = '/panel/organismos/5') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[ruta]}>
        <Routes>
          <Route path="/panel/organismos/:id" element={<DetalleOrganismoPage />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

describe('DetalleOrganismoPage', () => {
  it('muestra el organismo, su rubro y su auditor, y vuelve al panel', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue(DETALLE);
    renderPagina();

    expect(
      await screen.findByRole('heading', { name: 'Dirección de Parques' }),
    ).toBeTruthy();
    expect(
      screen.getByText(/Turismo \(Ministerio de Turismo\) · Auditor: Marta Ledesma/),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Volver al panel/ }).getAttribute('href'),
    ).toBe('/panel');
    expect(obtenerDetalleOrganismoPanel).toHaveBeenCalledWith(5, undefined);
  });

  it('un organismo sin auditor lo dice', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue({
      ...DETALLE,
      organismo: { ...DETALLE.organismo, auditor: null },
    });
    renderPagina();

    expect(await screen.findByText(/Sin auditor asignado/)).toBeTruthy();
  });

  it('las tarjetas traen el resumen del ejercicio', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue(DETALLE);
    renderPagina();

    expect(await screen.findByText('2 con la auditoría cerrada')).toBeTruthy();
    expect(screen.getByText('Hallazgos descartados')).toBeTruthy();
  });

  it('al elegir otro ejercicio lo pide', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue(DETALLE);
    const usuario = renderPagina();

    await usuario.click(await screen.findByRole('button', { name: '2025' }));

    expect(obtenerDetalleOrganismoPanel).toHaveBeenLastCalledWith(5, 2025);
  });

  it('solo las rendiciones cerradas ofrecen el informe, y es solo el PDF (no el Excel)', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue(DETALLE);
    renderPagina();

    const seccion = await screen.findByRole('region', { name: 'Rendiciones' });
    expect(within(seccion).getAllByRole('button', { name: /Informe PDF/ })).toHaveLength(2);
    expect(within(seccion).queryByRole('button', { name: /Excel/ })).toBeNull();
    expect(within(seccion).getByText('Cuando cierre la auditoría')).toBeTruthy();
  });

  it('el botón baja el informe de esa rendición y lo guarda', async () => {
    const blob = new Blob(['%PDF-']);
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue(DETALLE);
    vi.mocked(descargarInforme).mockResolvedValue({ blob, nombre: 'informe.pdf' });
    const usuario = renderPagina();

    await usuario.click(
      await screen.findByRole('button', {
        name: 'Informe PDF de Dirección de Parques, Febrero',
      }),
    );

    expect(descargarInforme).toHaveBeenCalledWith(102, 'pdf');
    await vi.waitFor(() =>
      expect(descargarBlob).toHaveBeenCalledWith(blob, 'informe.pdf'),
    );
  });

  it('lista los hallazgos confirmados con importes y quién los revisó', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue(DETALLE);
    renderPagina();

    const seccion = await screen.findByRole('region', { name: 'Hallazgos confirmados' });
    const fila = within(seccion).getAllByRole('row')[1]!;
    expect(within(fila).getByText('V2')).toBeTruthy();
    expect(within(fila).getByText('Ingresos y Egresos')).toBeTruthy();
    expect(within(fila).getByText(/1\.400,00/)).toBeTruthy();
    expect(within(fila).getByText(/1\.500,00/)).toBeTruthy();
    expect(within(fila).getByText('Marta Ledesma')).toBeTruthy();
  });

  it('sin hallazgos no dibuja gráficos vacíos', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue({
      ...DETALLE,
      resumen: { ...DETALLE.resumen, hallazgosConfirmados: 0, hallazgosDescartados: 0 },
      hallazgosPorRegla: [],
      hallazgos: [],
    });
    renderPagina();

    expect(
      await screen.findByText('No hay hallazgos confirmados en este ejercicio.'),
    ).toBeTruthy();
    expect(
      screen.getAllByText('Todavía no hay hallazgos en auditorías cerradas.'),
    ).toHaveLength(2);
  });

  it('un organismo sin rendiciones muestra el estado vacío', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockResolvedValue({
      ...DETALLE,
      ejercicioFiscal: null,
      ejerciciosDisponibles: [],
      rendiciones: [],
    });
    renderPagina();

    expect(
      await screen.findByText('Este organismo todavía no tiene rendiciones'),
    ).toBeTruthy();
  });

  it('un id inválido no consulta nada', async () => {
    renderPagina('/panel/organismos/abc');

    expect(
      await screen.findByText('No encontramos ese organismo'),
    ).toBeTruthy();
    expect(obtenerDetalleOrganismoPanel).not.toHaveBeenCalled();
  });

  it('si el servidor responde 404 muestra el mensaje y permite reintentar', async () => {
    vi.mocked(obtenerDetalleOrganismoPanel).mockRejectedValue(new Error('no existe'));
    renderPagina();

    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy();
  });
});
