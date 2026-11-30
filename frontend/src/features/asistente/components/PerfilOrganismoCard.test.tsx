// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { PerfilOrganismo } from '../types';
import { PerfilOrganismoCard } from './PerfilOrganismoCard';

afterEach(cleanup);

const PERFIL: PerfilOrganismo = {
  rendicionesCerradas: 3,
  hallazgosConfirmados: 5,
  tendencia: 'EMPEORA',
  reglas: [
    {
      codigoRegla: 'V3',
      descripcion: 'Saldo de cuenta',
      confirmados: 3,
      descartados: 0,
      meses: 3,
      senales: ['REINCIDENTE'],
    },
    {
      codigoRegla: 'F1',
      descripcion: 'Fechas',
      confirmados: 1,
      descartados: 2,
      meses: 1,
      senales: ['SUELE_DESCARTARSE'],
    },
    {
      codigoRegla: 'V1',
      descripcion: 'Saldo de caja',
      confirmados: 1,
      descartados: 0,
      meses: 1,
      senales: [],
    },
  ],
};

describe('PerfilOrganismoCard', () => {
  it('cuenta de dónde sale el perfil y aclara que no cambia las reglas', () => {
    render(<PerfilOrganismoCard perfil={PERFIL} />);

    const tarjeta = screen.getByRole('region', {
      name: 'Lo que SIADA sabe de este organismo',
    });
    expect(tarjeta.textContent).toContain('3 auditorías cerradas');
    expect(tarjeta.textContent).toContain('5 hallazgos confirmados');
    expect(tarjeta.textContent).toContain(
      'no cambia el resultado de ninguna regla',
    );
  });

  it('muestra la reincidencia, lo que se descarta seguido y la tendencia, todo con texto', () => {
    render(<PerfilOrganismoCard perfil={PERFIL} />);

    expect(
      screen.getByText(/Reincidente · V3 Saldo de cuenta \(3 meses\)/),
    ).toBeTruthy();
    expect(
      screen.getByText(/Se descarta seguido · F1 Fechas \(2 de 3\)/),
    ).toBeTruthy();
    expect(
      screen.getByText('Empeora frente a la rendición anterior'),
    ).toBeTruthy();
  });

  it('no lista como señal una regla sin nada destacable', () => {
    render(<PerfilOrganismoCard perfil={PERFIL} />);

    expect(screen.queryByText(/V1/)).toBeNull();
  });

  it('singular: una auditoría cerrada y un hallazgo', () => {
    render(
      <PerfilOrganismoCard
        perfil={{
          ...PERFIL,
          rendicionesCerradas: 1,
          hallazgosConfirmados: 1,
          reglas: [],
          tendencia: 'SIN_DATOS',
        }}
      />,
    );

    expect(
      screen.getByText(/1 auditoría cerrada · 1 hallazgo confirmado\./),
    ).toBeTruthy();
  });

  it('sin señales ni tendencia dice que todavía no hay patrones', () => {
    render(
      <PerfilOrganismoCard
        perfil={{ ...PERFIL, reglas: [], tendencia: 'SIN_DATOS' }}
      />,
    );

    expect(screen.getByText(/Todavía no hay patrones destacados/)).toBeTruthy();
  });

  it('los textos que llegan del servidor se pintan como texto, nunca como HTML', () => {
    const { container } = render(
      <PerfilOrganismoCard
        perfil={{
          ...PERFIL,
          reglas: [
            {
              ...PERFIL.reglas[0]!,
              descripcion: '<img src=x onerror=alert(1)>',
            },
          ],
        }}
      />,
    );

    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror=alert(1)>');
  });
});
