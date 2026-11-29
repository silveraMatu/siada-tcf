// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import type { AlertaPanel } from '../types';
import { ALERTAS_VISIBLES, FranjaAlertas } from './FranjaAlertas';

afterEach(cleanup);

const alerta = (n: number): AlertaPanel => ({
  tipo: 'SIN_AUDITOR',
  organismoId: n,
  organismoNombre: `Organismo ${n}`,
  cuentaMensualId: null,
  mensaje: `Organismo ${n} no tiene auditor asignado.`,
});

const renderFranja = (cantidad: number) =>
  render(
    <MemoryRouter>
      <FranjaAlertas alertas={Array.from({ length: cantidad }, (_, i) => alerta(i + 1))} />
    </MemoryRouter>,
  );

describe('FranjaAlertas', () => {
  it('sin alertas no muestra nada', () => {
    const { container } = renderFranja(0);
    expect(container.firstChild).toBeNull();
  });

  it('con pocas alertas las muestra todas y no ofrece desplegar', () => {
    renderFranja(ALERTAS_VISIBLES);
    expect(screen.getAllByRole('link')).toHaveLength(ALERTAS_VISIBLES);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('con muchas muestra las primeras, cuenta el total y despliega el resto a pedido', async () => {
    const usuario = renderFranja(12) && userEvent.setup();

    expect(screen.getByText('Requiere atención · 12')).toBeTruthy();
    expect(screen.getAllByRole('link')).toHaveLength(ALERTAS_VISIBLES);

    const boton = screen.getByRole('button', { name: 'Ver las 7 restantes' });
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    await usuario.click(boton);

    expect(screen.getAllByRole('link')).toHaveLength(12);
    const menos = screen.getByRole('button', { name: 'Ver menos' });
    expect(menos.getAttribute('aria-expanded')).toBe('true');
    await usuario.click(menos);
    expect(screen.getAllByRole('link')).toHaveLength(ALERTAS_VISIBLES);
  });

  it('cada alerta lleva al detalle de su organismo', () => {
    renderFranja(1);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/panel/organismos/1');
  });
});
