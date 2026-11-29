// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { GraficoBarras } from './GraficoBarras';
import { GraficoDona } from './GraficoDona';
import { GraficoLinea } from './GraficoLinea';
import type { DatosGrafico } from './tipos';

// jsdom no trae ResizeObserver, que Recharts usa para medir el contenedor.
beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(cleanup);

const DOS_SERIES: DatosGrafico = {
  categorias: ['Enero', 'Febrero'],
  series: [
    { nombre: 'Egresos', valores: [100, 250] },
    { nombre: 'Ingresos', valores: [300, 50] },
  ],
};

const UNA_SERIE: DatosGrafico = {
  categorias: ['V1', 'V3'],
  series: [{ nombre: 'Hallazgos', valores: [4, 1] }],
};

const moneda = (n: number) => `$${n}`;

describe('GraficoBarras', () => {
  it('nombra el gráfico y ofrece los valores exactos en una tabla', () => {
    render(
      <GraficoBarras
        datos={DOS_SERIES}
        titulo="Gasto frente a ingreso"
        formatoValor={moneda}
      />,
    );

    expect(
      screen.getByRole('img', { name: 'Gasto frente a ingreso' }),
    ).toBeTruthy();
    const tabla = screen.getByRole('table');
    expect(within(tabla).getByText('Enero')).toBeTruthy();
    expect(within(tabla).getByText('$250')).toBeTruthy();
    expect(within(tabla).getByText('$300')).toBeTruthy();
  });

  it('muestra la leyenda con dos series y no con una', () => {
    const { unmount } = render(
      <GraficoBarras datos={DOS_SERIES} titulo="Dos series" />,
    );
    expect(screen.getByText('Egresos', { selector: 'li span' })).toBeTruthy();
    expect(screen.getByText('Ingresos', { selector: 'li span' })).toBeTruthy();
    unmount();

    render(<GraficoBarras datos={UNA_SERIE} titulo="Una serie" />);
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('escribe los textos como texto, nunca como HTML', () => {
    const peligroso: DatosGrafico = {
      categorias: ['<img src=x onerror=alert(1)>'],
      series: [{ nombre: '<b>serie</b>', valores: [1] }],
    };
    const { container } = render(
      <GraficoBarras datos={peligroso} titulo="Con HTML" />,
    );
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy();
  });
});

describe('GraficoLinea', () => {
  it('lleva leyenda con varias series y tabla equivalente', () => {
    render(<GraficoLinea datos={DOS_SERIES} titulo="Evolución mensual" />);

    expect(screen.getByRole('img', { name: 'Evolución mensual' })).toBeTruthy();
    expect(screen.getByText('Ingresos', { selector: 'li span' })).toBeTruthy();
    expect(within(screen.getByRole('table')).getByText('Febrero')).toBeTruthy();
  });
});

describe('GraficoDona', () => {
  it('muestra el total, cada porción con su porcentaje y la tabla', () => {
    render(
      <GraficoDona
        datos={{
          categorias: ['Cerradas', 'En auditoría'],
          series: [{ nombre: 'Rendiciones', valores: [3, 1] }],
        }}
        titulo="Estado de las rendiciones"
        etiquetaTotal="rendiciones"
      />,
    );

    expect(screen.getByText('4')).toBeTruthy();
    expect(screen.getByText('rendiciones')).toBeTruthy();
    expect(screen.getByText('3 · 75%')).toBeTruthy();
    expect(screen.getByText('1 · 25%')).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();
  });

  it('no dibuja el total cuando no hay datos positivos', () => {
    const { container } = render(
      <GraficoDona
        datos={{
          categorias: ['A'],
          series: [{ nombre: 'Valores', valores: [0] }],
        }}
        titulo="Vacía"
      />,
    );
    // El total del centro no aparece; la tabla accesible sigue mostrando el 0.
    expect(container.querySelector('.text-2xl')).toBeNull();
    expect(screen.getByRole('table')).toBeTruthy();
  });
});
