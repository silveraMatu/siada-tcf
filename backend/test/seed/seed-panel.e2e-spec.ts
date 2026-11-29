import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { CLAVE_SEED, USUARIOS_SEED } from '../../src/cli/seed.js';
import {
  AUDITORES_PANEL,
  organismosDelPanel,
  reglasEsperadas,
  type MesPanel,
} from '../../src/cli/seed-panel-datos.js';
import {
  sembrarPanel,
  type ResultadoSeedPanel,
} from '../../src/cli/seed-panel.js';
import { createTestApp } from '../helpers/create-test-app.js';

//el estado en que debe quedar cada mes sembrado: una auditoría cerrada sin hallazgos confirmados queda AUDITADA
function estadoEsperado(mes: MesPanel): string {
  if (mes.estado === 'BORRADOR') return 'EN_BORRADOR';
  if (mes.estado === 'PRESENTADA') return 'LISTO_PARA_AUDITAR';
  if (mes.estado === 'EN_AUDITORIA') return 'EN_AUDITORIA';
  const confirmadas = reglasEsperadas(mes.errores).filter(
    (regla) => !(mes.descartar ?? []).includes(regla),
  );
  return confirmadas.length > 0 ? 'CON_OBSERVACIONES' : 'AUDITADA';
}

//Corre contra la base real y NO limpia lo que crea: es la misma siembra que usa el desarrollo. Recorre el flujo real
//(cargar, presentar, auditar, revisar y cerrar), así que de paso prueba que ese flujo funciona de punta a punta.
describe('Script seed:panel (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let primera: ResultadoSeedPanel;
  let segunda: ResultadoSeedPanel;

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    primera = await sembrarPanel(app);
    segunda = await sembrarPanel(app);
  }, 180_000);

  afterAll(async () => {
    await app.close();
  });

  it('se puede repetir: la segunda corrida encuentra todo y no duplica nada', async () => {
    expect(segunda.organismos.map((o) => o.organismoId)).toEqual(
      primera.organismos.map((o) => o.organismoId),
    );
    expect(segunda.auditores).toEqual(primera.auditores);
    for (const [i, organismo] of segunda.organismos.entries()) {
      expect(organismo.meses.map((m) => m.cuentaId)).toEqual(
        primera.organismos[i]!.meses.map((m) => m.cuentaId),
      );
    }

    const nombres = organismosDelPanel().map((o) => o.nombre);
    const filas = await dataSource.query(
      `SELECT nombre FROM organismos WHERE nombre = ANY($1)`,
      [nombres],
    );
    expect(filas).toHaveLength(nombres.length);

    //la rendición ya presentada no se vuelve a tocar: solo los borradores se vuelven a cargar
    for (const organismo of segunda.organismos) {
      for (const mes of organismo.meses) {
        expect(mes.accion).toMatch(
          /ya presentada, sin cambios|libros cargados, en borrador/,
        );
      }
    }
  });

  it('cada mes queda en el estado previsto y con sus cuatro libros', async () => {
    for (const [i, definicion] of organismosDelPanel().entries()) {
      for (const mes of definicion.meses) {
        const { cuentaId } = primera.organismos[i]!.meses.find(
          (_, indice) => indice === mes.mes - 1,
        )!;
        const [{ estado }] = await dataSource.query(
          `SELECT estado FROM cuentas_mensuales WHERE id = $1`,
          [cuentaId],
        );
        expect([definicion.nombre, mes.mes, estado]).toEqual([
          definicion.nombre,
          mes.mes,
          estadoEsperado(mes),
        ]);
        const [{ libros }] = await dataSource.query(
          `SELECT (SELECT count(*) FROM libros_banco WHERE cuenta_mensual_id = $1)::int
                + (SELECT count(*) FROM ingresos_egresos WHERE cuenta_mensual_id = $1)::int
                + (SELECT count(*) FROM raci WHERE cuenta_mensual_id = $1)::int
                + (SELECT count(*) FROM rai WHERE cuenta_mensual_id = $1)::int AS libros`,
          [cuentaId],
        );
        expect(libros).toBe(4);
      }
    }
  });

  it('las auditorías cerradas guardan quién las cerró y las demás no se cerraron', async () => {
    for (const [i, definicion] of organismosDelPanel().entries()) {
      for (const mes of definicion.meses) {
        const { cuentaId } = primera.organismos[i]!.meses[mes.mes - 1]!;
        const ejecuciones = await dataSource.query(
          `SELECT cerrada_en, cerrada_por_id FROM ejecuciones_auditoria WHERE cuenta_mensual_id = $1`,
          [cuentaId],
        );
        if (mes.estado === 'CERRADA') {
          expect(ejecuciones).toHaveLength(1);
          expect(ejecuciones[0].cerrada_en).not.toBeNull();
          expect(ejecuciones[0].cerrada_por_id).not.toBeNull();
        } else if (mes.estado === 'EN_AUDITORIA') {
          expect(ejecuciones).toHaveLength(1);
          expect(ejecuciones[0].cerrada_en).toBeNull();
        } else {
          expect(ejecuciones).toHaveLength(0);
        }
      }
    }
  });

  it('los organismos quedan con su auditor y uno sin ninguno', async () => {
    for (const [i, definicion] of organismosDelPanel().entries()) {
      const [{ auditor_id }] = await dataSource.query(
        `SELECT auditor_id FROM organismos WHERE id = $1`,
        [primera.organismos[i]!.organismoId],
      );
      expect(auditor_id).toBe(
        definicion.auditor === null
          ? null
          : primera.auditores[definicion.auditor]!.id,
      );
    }
    expect(primera.auditores).toHaveLength(AUDITORES_PANEL.length);
  });

  it('el juez ve en el panel lo sembrado: ranking, reincidencia y alertas', async () => {
    const juez = USUARIOS_SEED.find((u) => u.rol === 'JUEZ_TRAMITE')!;
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: juez.email, password: CLAVE_SEED })
      .expect(200);
    const panel = (
      await request(app.getHttpServer())
        .get('/api/v1/panel/juez?ejercicioFiscal=2026')
        .set('Authorization', `Bearer ${login.body.accessToken}`)
        .expect(200)
    ).body;

    const [parques, obras, hospital, escuela, comunicacion] =
      primera.organismos.map((o) =>
        panel.organismos.find(
          (fila: { organismoId: number }) => fila.organismoId === o.organismoId,
        ),
      );
    //Obras encabeza el ranking (los cheques que no están en el banco son pagos enteros sin respaldo) y Parques le sigue;
    //la auditoría que sigue en curso (V3 abierta) no suma
    expect(
      panel.organismos
        .slice(0, 2)
        .map((o: { organismoId: number }) => o.organismoId),
    ).toEqual([obras.organismoId, parques.organismoId]);
    expect(obras).toMatchObject({ hallazgosConfirmados: 6 });
    expect(obras.importeEnDiscrepancia).toBeGreaterThan(
      parques.importeEnDiscrepancia,
    );
    expect(parques).toMatchObject({
      rendiciones: 6,
      rendicionesCerradas: 4,
      hallazgosConfirmados: 7,
    });
    expect(parques.importeEnDiscrepancia).toBeGreaterThan(0);
    expect(escuela).toMatchObject({
      rendicionesCerradas: 2,
      hallazgosConfirmados: 0,
      hallazgosDescartados: 1,
      importeEnDiscrepancia: 0,
    });
    expect(hospital.hallazgosConfirmados).toBe(1);
    expect(obras.rendicionesCerradas).toBe(3);
    expect(comunicacion).toMatchObject({ auditor: null, rendicionesCerradas: 0 });

    //V3 se repite tres meses en Parques y V1 otros tres en Obras
    expect(panel.reincidencia).toContainEqual(
      expect.objectContaining({
        organismoId: parques.organismoId,
        codigoRegla: 'V3',
        meses: 3,
      }),
    );
    expect(panel.reincidencia).toContainEqual(
      expect.objectContaining({
        organismoId: obras.organismoId,
        codigoRegla: 'V1',
        meses: 3,
      }),
    );

    //Comunicación no tiene auditor y sus rendiciones esperan hace semanas
    const alertas = panel.alertas as { tipo: string; organismoId: number }[];
    expect(alertas).toContainEqual(
      expect.objectContaining({
        tipo: 'SIN_AUDITOR',
        organismoId: comunicacion.organismoId,
      }),
    );
    expect(
      alertas.filter(
        (a) => a.tipo === 'SIN_AUDITAR' && a.organismoId === comunicacion.organismoId,
      ),
    ).toHaveLength(2);

    //los tres auditores cerraron auditorías
    for (const auditor of primera.auditores) {
      const fila = panel.productividad.find(
        (p: { auditor: { id: number } }) => p.auditor.id === auditor.id,
      );
      expect(fila.auditoriasCerradas).toBeGreaterThan(0);
      expect(fila.diasPromedioCierre).toBeGreaterThan(0);
    }
  });

  it('los usuarios sembrados pueden iniciar sesión con la clave del seed', async () => {
    for (const { email } of [
      ...primera.auditores,
      ...organismosDelPanel().map((o) => o.responsable),
    ]) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: CLAVE_SEED })
        .expect(200);
    }
  });
});
