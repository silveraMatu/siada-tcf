// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import { obtenerPanelJuez } from '../api/panel.api';
import type { PanelJuez } from '../types';
import { PanelJuezPage } from './PanelJuezPage';

vi.mock('../api/panel.api', () => ({
  obtenerPanelJuez: vi.fn(),
  obtenerDetalleOrganismoPanel: vi.fn(),
}));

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

const ESTADOS = [
  { estado: 'EN_BORRADOR', cantidad: 1 },
  { estado: 'LISTO_PARA_AUDITAR', cantidad: 2 },
  { estado: 'EN_AUDITORIA', cantidad: 0 },
  { estado: 'AUDITADA', cantidad: 3 },
  { estado: 'CON_OBSERVACIONES', cantidad: 4 },
] as const;

const PANEL: PanelJuez = {
  ejercicioFiscal: 2026,
  ejerciciosDisponibles: [2026, 2025],
  tarjetas: {
    organismosActivos: 5,
    organismosSinAuditor: 1,
    rendiciones: 10,
    rendicionesCerradas: 7,
    hallazgosConfirmados: 12,
    importeEnDiscrepancia: 1234567.89,
  },
  estadosRendiciones: [...ESTADOS],
  organismos: [
    {
      organismoId: 7,
      nombre: 'Secretaría de Obras',
      rubro: 'PLANIFICACION_OBRAS_SERVICIOS',
      rubroEtiqueta: 'Planificación (Ministerio de Planificación)',
      active: true,
      auditor: { id: 3, nombre: 'Gustavo', apellido: 'Ramos' },
      rendiciones: 5,
      rendicionesCerradas: 3,
      hallazgosConfirmados: 6,
      hallazgosDescartados: 0,
      importeEnDiscrepancia: 1000000,
    },
    {
      organismoId: 8,
      nombre: 'Comunicación Social',
      rubro: 'COMUNICACION_SOCIAL',
      rubroEtiqueta: 'Comunicación Social (Jefatura)',
      active: true,
      auditor: null,
      rendiciones: 2,
      rendicionesCerradas: 0,
      hallazgosConfirmados: 0,
      hallazgosDescartados: 0,
      importeEnDiscrepancia: 0,
    },
  ],
  hallazgosPorRegla: [
    { codigoRegla: 'V3', descripcion: 'Saldo de cuenta', confirmados: 6, descartados: 0 },
  ],
  productividad: [
    {
      auditor: { id: 3, nombre: 'Gustavo', apellido: 'Ramos' },
      organismos: 1,
      auditoriasCerradas: 3,
      diasPromedioCierre: 6.7,
    },
  ],
  reincidencia: [
    {
      organismoId: 7,
      organismoNombre: 'Secretaría de Obras',
      codigoRegla: 'V3',
      descripcion: 'Saldo de cuenta',
      meses: 3,
    },
  ],
  alertas: [
    {
      tipo: 'SIN_AUDITOR',
      organismoId: 8,
      organismoNombre: 'Comunicación Social',
      cuentaMensualId: null,
      mensaje: 'Comunicación Social no tiene auditor asignado.',
    },
    {
      tipo: 'SIN_AUDITAR',
      organismoId: 8,
      organismoNombre: 'Comunicación Social',
      cuentaMensualId: 91,
      mensaje: 'La rendición de enero de Comunicación Social lleva 25 días sin auditarse.',
    },
  ],
};

function renderPagina() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PanelJuezPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

describe('PanelJuezPage', () => {
  it('mientras carga muestra un estado de carga', () => {
    vi.mocked(obtenerPanelJuez).mockReturnValue(new Promise(() => {}));
    renderPagina();
    expect(screen.getByRole('status', { name: 'Cargando el panel' })).toBeTruthy();
  });

  it('muestra las tarjetas con los números del servidor', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    renderPagina();

    expect(await screen.findByText('Organismos activos')).toBeTruthy();
    expect(screen.getByText('1 sin auditor')).toBeTruthy();
    expect(screen.getByText('7 con la auditoría cerrada')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText(/1\.234\.567,89/)).toBeTruthy();
  });

  it('pide el panel sin ejercicio y después con el que se elige, marcando el activo', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    const usuario = renderPagina();
    await screen.findByText('Organismos activos');
    expect(obtenerPanelJuez).toHaveBeenLastCalledWith(undefined);

    const grupo = screen.getByRole('group', { name: 'Ejercicio fiscal' });
    expect(
      within(grupo).getByRole('button', { name: '2026' }).getAttribute('aria-pressed'),
    ).toBe('true');

    await usuario.click(within(grupo).getByRole('button', { name: '2025' }));

    expect(obtenerPanelJuez).toHaveBeenLastCalledWith(2025);
  });

  it('las alertas llevan al detalle del organismo y dicen lo que pasa con texto', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    renderPagina();

    const alertas = await screen.findByRole('region', { name: 'Alertas' });
    const enlace = within(alertas).getByRole('link', {
      name: /lleva 25 días sin auditarse/,
    });
    expect(enlace.getAttribute('href')).toBe('/panel/organismos/8');
    expect(within(alertas).getByText(/no tiene auditor asignado/)).toBeTruthy();
  });

  it('sin alertas no muestra la franja', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue({ ...PANEL, alertas: [] });
    renderPagina();

    await screen.findByText('Organismos activos');
    expect(screen.queryByRole('region', { name: 'Alertas' })).toBeNull();
  });

  it('el ranking lista los organismos en orden y cada uno lleva a su detalle', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    renderPagina();

    const seccion = await screen.findByRole('region', {
      name: 'Organismos por riesgo',
    });
    const filas = within(seccion).getAllByRole('listitem');
    expect(filas).toHaveLength(2);
    expect(within(filas[0]!).getByText(/Secretaría de Obras/)).toBeTruthy();
    expect(
      within(filas[0]!).getByRole('link').getAttribute('href'),
    ).toBe('/panel/organismos/7');
    expect(within(filas[1]!).getByText(/Sin auditor/)).toBeTruthy();
  });

  it('muestra la reincidencia como grilla con el número de meses escrito', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    renderPagina();

    const seccion = await screen.findByRole('region', { name: 'Reincidencia' });
    expect(within(seccion).getByRole('columnheader', { name: 'V3' })).toBeTruthy();
    expect(within(seccion).getByLabelText('V3: 3 meses')).toBeTruthy();
  });

  it('sin reincidencia lo dice con una frase', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue({ ...PANEL, reincidencia: [] });
    renderPagina();

    expect(
      await screen.findByText(/no hay reincidencia en este ejercicio/),
    ).toBeTruthy();
  });

  it('con la productividad muestra la tabla del auditor con sus días de cierre', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    renderPagina();

    const seccion = await screen.findByRole('region', {
      name: 'Trabajo de los auditores',
    });
    const fila = within(seccion)
      .getAllByRole('row')
      .find((r) => within(r).queryByText('Gustavo Ramos'))!;
    expect(within(fila).getByText('6,7')).toBeTruthy();
  });

  it('sin hallazgos en el ejercicio no dibuja un gráfico vacío', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue({
      ...PANEL,
      hallazgosPorRegla: [],
    });
    renderPagina();

    expect(
      await screen.findByText('Todavía no hay hallazgos en auditorías cerradas.'),
    ).toBeTruthy();
  });

  it('sin ninguna rendición muestra el estado vacío', async () => {
    vi.mocked(obtenerPanelJuez).mockResolvedValue({
      ...PANEL,
      ejercicioFiscal: null,
      ejerciciosDisponibles: [],
      organismos: [],
    });
    renderPagina();

    expect(await screen.findByText('Todavía no hay rendiciones')).toBeTruthy();
  });

  it('si falla muestra el error y permite reintentar', async () => {
    vi.mocked(obtenerPanelJuez).mockRejectedValueOnce(new Error('caído'));
    vi.mocked(obtenerPanelJuez).mockResolvedValue(PANEL);
    const usuario = renderPagina();

    await usuario.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByText('Organismos activos')).toBeTruthy();
  });
});
