// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';

import type { OrganismoRanking } from '../types';
import { ORGANISMOS_VISIBLES, RankingOrganismos } from './RankingOrganismos';

afterEach(cleanup);

const organismo = (n: number, extra: Partial<OrganismoRanking> = {}): OrganismoRanking => ({
  organismoId: n,
  nombre: `Organismo ${n}`,
  rubro: 'OTROS',
  rubroEtiqueta: 'Otros (secretarías)',
  active: true,
  auditor: null,
  rendiciones: 2,
  rendicionesCerradas: 1,
  hallazgosConfirmados: 1,
  hallazgosDescartados: 0,
  importeEnDiscrepancia: 100 * (30 - n),
  ...extra,
});

const renderRanking = (organismos: OrganismoRanking[]) =>
  render(
    <MemoryRouter>
      <RankingOrganismos organismos={organismos} />
    </MemoryRouter>,
  );

describe('RankingOrganismos', () => {
  it('con pocos organismos los muestra todos, numerados, sin botón', () => {
    renderRanking([organismo(1), organismo(2)]);

    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('con muchos muestra los de más riesgo y despliega el resto a pedido', async () => {
    const usuario = userEvent.setup();
    renderRanking(Array.from({ length: 25 }, (_, i) => organismo(i + 1)));

    expect(screen.getAllByRole('listitem')).toHaveLength(ORGANISMOS_VISIBLES);
    await usuario.click(screen.getByRole('button', { name: 'Ver los 15 restantes' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(25);
    await usuario.click(screen.getByRole('button', { name: 'Ver menos' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(ORGANISMOS_VISIBLES);
  });

  it('dice las auditorías cerradas sin errores de número y marca al inactivo y al que no tiene auditor', () => {
    renderRanking([
      organismo(1, { rendiciones: 1, rendicionesCerradas: 1, active: false }),
    ]);

    expect(screen.getByText(/Auditorías cerradas: 1 de 1/)).toBeTruthy();
    expect(screen.getByText('Inactivo')).toBeTruthy();
    expect(screen.getByText(/Sin auditor/)).toBeTruthy();
  });

  it('un nombre larguísimo no rompe el ancho: corta donde haga falta', () => {
    renderRanking([organismo(1, { nombre: 'n'.repeat(300) })]);

    const nombre = screen.getByText(/nnnn/);
    expect(nombre.className).toContain('break-words');
  });
});
