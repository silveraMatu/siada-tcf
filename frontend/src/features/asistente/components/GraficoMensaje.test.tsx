// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { toPng } from 'html-to-image';
import { toast } from 'sonner';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

import type { GraficoAsistente } from '../types';
import { nombreDeImagen } from '../lib/nombre-imagen';
import { GraficoMensaje } from './GraficoMensaje';

vi.mock('html-to-image', () => ({ toPng: vi.fn() }));
vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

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

const GRAFICO: GraficoAsistente = {
  id: 'c1',
  tipo: 'barras',
  titulo: 'Gasto frente a ingreso',
  categorias: ['Enero', 'Febrero'],
  series: [
    { nombre: 'Egresos', valores: [1026300.75, 840540.4] },
    { nombre: 'Ingresos', valores: [982450.75, 1231900.1] },
  ],
  parcial: false,
};

describe('GraficoMensaje', () => {
  it.each([
    ['barras', GRAFICO],
    ['torta', { ...GRAFICO, tipo: 'torta', series: [GRAFICO.series[0]!] }],
    ['linea', { ...GRAFICO, tipo: 'linea' }],
  ] as const)('dibuja un gráfico de %s con su título', (_tipo, grafico) => {
    render(<GraficoMensaje grafico={grafico as GraficoAsistente} />);

    expect(screen.getByRole('heading', { name: 'Gasto frente a ingreso' })).toBeTruthy();
    expect(
      screen.getByRole('img', { name: 'Gasto frente a ingreso' }),
    ).toBeTruthy();
  });

  it('«Ver datos» cambia el gráfico por una tabla con los números exactos y vuelve', async () => {
    const usuario = userEvent.setup();
    render(<GraficoMensaje grafico={GRAFICO} />);

    await usuario.click(screen.getByRole('button', { name: 'Ver datos' }));

    const tabla = screen.getByRole('table');
    expect(within(tabla).getByText('Enero')).toBeTruthy();
    expect(within(tabla).getByText('1.026.300,75')).toBeTruthy();
    expect(within(tabla).getByText('1.231.900,1')).toBeTruthy();
    expect(screen.queryByRole('img')).toBeNull();
    // una sola tabla: la accesible del gráfico no se duplica con la visible
    expect(screen.getAllByRole('table')).toHaveLength(1);

    await usuario.click(screen.getByRole('button', { name: 'Ver gráfico' }));
    expect(screen.getByRole('img')).toBeTruthy();
  });

  it('descarga el gráfico como imagen con un nombre derivado del título', async () => {
    const usuario = userEvent.setup();
    vi.mocked(toPng).mockResolvedValue('data:image/png;base64,AAAA');
    const clic = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    render(<GraficoMensaje grafico={GRAFICO} />);

    await usuario.click(screen.getByRole('button', { name: 'Descargar imagen' }));

    await waitFor(() => expect(clic).toHaveBeenCalledTimes(1));
    expect(toPng).toHaveBeenCalledTimes(1);
    const enlace = clic.mock.contexts[0] as HTMLAnchorElement;
    expect(enlace.download).toBe('grafico-gasto-frente-a-ingreso.png');
    expect(enlace.href).toBe('data:image/png;base64,AAAA');
    clic.mockRestore();
  });

  it('si la imagen no se puede generar avisa y no descarga nada', async () => {
    const usuario = userEvent.setup();
    vi.mocked(toPng).mockRejectedValue(new Error('falló'));
    const clic = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});
    render(<GraficoMensaje grafico={GRAFICO} />);

    await usuario.click(screen.getByRole('button', { name: 'Descargar imagen' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(clic).not.toHaveBeenCalled();
    clic.mockRestore();
  });

  it('no se puede descargar la imagen mientras se ven los datos', async () => {
    const usuario = userEvent.setup();
    render(<GraficoMensaje grafico={GRAFICO} />);

    await usuario.click(screen.getByRole('button', { name: 'Ver datos' }));

    expect(
      (screen.getByRole('button', { name: 'Descargar imagen' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  it('avisa cuando el gráfico muestra solo los primeros datos', () => {
    render(<GraficoMensaje grafico={{ ...GRAFICO, parcial: true }} />);
    expect(screen.getByText(/incluye solo los primeros/)).toBeTruthy();
  });

  it('muestra los textos del modelo como texto, nunca como HTML', () => {
    const { container } = render(
      <GraficoMensaje
        grafico={{
          ...GRAFICO,
          titulo: '<img src=x onerror=alert(1)>',
          categorias: ['<script>alert(1)</script>', 'Febrero'],
          series: [{ nombre: '<b>Egresos</b>', valores: [1, 2] }],
        }}
      />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(
      screen.getByRole('heading', { name: '<img src=x onerror=alert(1)>' }),
    ).toBeTruthy();
  });
});

describe('nombreDeImagen', () => {
  it('quita tildes y símbolos', () => {
    expect(nombreDeImagen('Reincidencias por regla: ¡V3 y V4!')).toBe(
      'grafico-reincidencias-por-regla-v3-y-v4.png',
    );
  });

  it('con un título vacío o solo de símbolos usa un nombre genérico', () => {
    expect(nombreDeImagen('???')).toBe('grafico-asistente.png');
  });

  it('recorta los títulos largos', () => {
    expect(nombreDeImagen('a'.repeat(200)).length).toBeLessThanOrEqual(
      'grafico-.png'.length + 60,
    );
  });
});
