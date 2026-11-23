// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { verificarInforme } from '../api/informe.api';
import { VerificarInformePage } from './VerificarInformePage';

vi.mock('../api/informe.api', () => ({ verificarInforme: vi.fn() }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function renderPagina() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <VerificarInformePage />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

const pdf = () =>
  new File(['%PDF-1.3'], 'informe.pdf', { type: 'application/pdf' });

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('VerificarInformePage', () => {
  it('no deja verificar sin elegir un archivo', () => {
    renderPagina();

    expect(
      (screen.getByRole('button', { name: 'Verificar' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('un informe original muestra de qué informe se trata', async () => {
    vi.mocked(verificarInforme).mockResolvedValue({
      original: true,
      informe: {
        numero: 42,
        organismo: 'Municipalidad de Pirané',
        ejercicioFiscal: 2026,
        mes: 3,
        estadoFinal: 'CON_OBSERVACIONES',
        emitidoPor: 'Ana Auditora',
        emitidoEn: '2026-11-23T20:00:00.000Z',
      },
    });
    const user = renderPagina();

    await user.upload(screen.getByLabelText('Informe en PDF'), pdf());
    await user.click(screen.getByRole('button', { name: 'Verificar' }));

    expect(await screen.findByText('El informe es original')).toBeTruthy();
    expect(screen.getByText('Municipalidad de Pirané')).toBeTruthy();
    expect(screen.getByText('Marzo 2026')).toBeTruthy();
    expect(screen.getByText('Ana Auditora')).toBeTruthy();
    expect(verificarInforme).toHaveBeenCalledTimes(1);
  });

  it('un PDF que no coincide lo dice sin dar más detalle', async () => {
    vi.mocked(verificarInforme).mockResolvedValue({ original: false });
    const user = renderPagina();

    await user.upload(screen.getByLabelText('Informe en PDF'), pdf());
    await user.click(screen.getByRole('button', { name: 'Verificar' }));

    expect(
      await screen.findByText('No coincide con ningún informe emitido'),
    ).toBeTruthy();
    expect(screen.queryByText('El informe es original')).toBeNull();
  });

  it('al elegir otro archivo se borra el resultado anterior', async () => {
    vi.mocked(verificarInforme).mockResolvedValue({ original: false });
    const user = renderPagina();
    await user.upload(screen.getByLabelText('Informe en PDF'), pdf());
    await user.click(screen.getByRole('button', { name: 'Verificar' }));
    await screen.findByText('No coincide con ningún informe emitido');

    await user.upload(screen.getByLabelText('Informe en PDF'), pdf());

    await waitFor(() =>
      expect(
        screen.queryByText('No coincide con ningún informe emitido'),
      ).toBeNull(),
    );
  });
});
