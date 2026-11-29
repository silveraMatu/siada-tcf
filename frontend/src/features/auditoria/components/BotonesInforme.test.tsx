// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toast } from 'sonner';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { descargarBlob } from '@/features/actividad/lib/descargar';
import { descargarInforme } from '../api/informe.api';
import { BotonesInforme } from './BotonesInforme';

vi.mock('../api/informe.api', () => ({ descargarInforme: vi.fn() }));
vi.mock('@/features/actividad/lib/descargar', () => ({
  descargarBlob: vi.fn(),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderBotones() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <BotonesInforme
        cuentaMensualId={5}
        descripcion="Municipalidad de Pirané, Marzo 2026"
      />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('BotonesInforme', () => {
  it('ofrece el PDF y el anexo en Excel, con el nombre de la rendición', () => {
    renderBotones();

    expect(
      screen.getByRole('button', {
        name: 'Informe PDF de Municipalidad de Pirané, Marzo 2026',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Anexo Excel de Municipalidad de Pirané, Marzo 2026',
      }),
    ).toBeTruthy();
  });

  it('con formatos limitados ofrece solo esos (el juez de trámite no baja el Excel)', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <BotonesInforme
          cuentaMensualId={5}
          descripcion="Municipalidad de Pirané, Marzo 2026"
          formatos={['pdf']}
        />
      </QueryClientProvider>,
    );

    expect(screen.getByRole('button', { name: /Informe PDF/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Anexo Excel/ })).toBeNull();
  });

  it('al pedir el PDF lo baja y lo guarda con el nombre que manda el servidor', async () => {
    const blob = new Blob(['%PDF-']);
    vi.mocked(descargarInforme).mockResolvedValue({ blob, nombre: 'a.pdf' });
    const user = renderBotones();

    await user.click(screen.getByRole('button', { name: /^Informe PDF/ }));

    await waitFor(() =>
      expect(descargarBlob).toHaveBeenCalledWith(blob, 'a.pdf'),
    );
    expect(descargarInforme).toHaveBeenCalledWith(5, 'pdf');
  });

  it('el anexo pide el formato Excel', async () => {
    vi.mocked(descargarInforme).mockResolvedValue({
      blob: new Blob(),
      nombre: 'a.xlsx',
    });
    const user = renderBotones();

    await user.click(screen.getByRole('button', { name: /^Anexo Excel/ }));

    await waitFor(() =>
      expect(descargarInforme).toHaveBeenCalledWith(5, 'excel'),
    );
  });

  it('mientras se genera el informe no deja pedir otro', async () => {
    vi.mocked(descargarInforme).mockReturnValue(new Promise(() => {}));
    const user = renderBotones();

    await user.click(screen.getByRole('button', { name: /^Informe PDF/ }));

    expect(await screen.findByText('Generando…')).toBeTruthy();
    expect(
      (
        screen.getByRole('button', {
          name: /^Anexo Excel/,
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('si el servidor lo rechaza muestra el mensaje y no descarga nada', async () => {
    vi.mocked(descargarInforme).mockRejectedValue(new Error('boom'));
    const user = renderBotones();

    await user.click(screen.getByRole('button', { name: /^Informe PDF/ }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(descargarBlob).not.toHaveBeenCalled();
  });
});
