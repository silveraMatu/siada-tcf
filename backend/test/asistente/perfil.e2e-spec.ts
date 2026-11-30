import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp } from '../helpers/create-test-app.js';
import {
  ID_INEXISTENTE,
  crearAuditorConSesion,
  crearResponsableConSesion,
  obtenerBearerAdmin,
  obtenerOrganismoPerfilId,
  reiniciarAuditoria,
  resolverCuentaMensualId,
} from '../helpers/fixtures.js';

type Hallazgo = { regla: string; estado: 'CONFIRMADA' | 'DESCARTADA' };

//Corre contra la base real y NO limpia lo que crea. Las auditorías del organismo propio se siembran por SQL (la lógica
//del perfil se prueba aparte con datos puros; acá importa la consulta y el permiso) y cada corrida las deja como al empezar.
//Mes 1: V3 y F1 confirmados, más una ejecución VIEJA con C1 que no debe contar (cuenta solo la última de cada rendición).
//Mes 2: V3 confirmado y F1 descartado. Mes 3: V3 y V1 confirmados y F1 descartado.
//Mes 4: auditoría todavía abierta con V7 confirmado, que no cuenta (el historial son las cerradas).
describe('Perfil del organismo para el asistente (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let organismoId: number;
  let auditor: { bearer: string; usuarioId: number };

  const api = () => request(app.getHttpServer());
  const perfil = (
    organismo: number | string,
    bearer: string | null = auditor.bearer,
  ) => {
    const peticion = api().get(
      `/api/v1/asistente/perfil?organismoId=${organismo}`,
    );
    return bearer ? peticion.set('Authorization', bearer) : peticion;
  };

  const sembrarEjecucion = async (
    cuentaId: number,
    version: string,
    cerrada: boolean,
    hallazgos: Hallazgo[],
  ) => {
    const [ejecucion] = await dataSource.query(
      `INSERT INTO ejecuciones_auditoria (cuenta_mensual_id, version_reglas, ejecutada_por_id, resultados, cerrada_en, cerrada_por_id, conclusion, estado_final)
       VALUES ($1, $2, $3, '[]'::jsonb, ${cerrada ? 'now()' : 'NULL'}, ${cerrada ? '$3' : 'NULL'}, ${cerrada ? "'Cierre de prueba'" : 'NULL'}, ${cerrada ? "'CON_OBSERVACIONES'" : 'NULL'})
       RETURNING id`,
      [cuentaId, version, auditor.usuarioId],
    );
    for (const h of hallazgos) {
      await dataSource.query(
        `INSERT INTO observaciones (cuenta_mensual_id, ejecucion_id, codigo_regla, tipo, descripcion, libro_origen, estado, motivo_descarte)
         VALUES ($1, $2, $3, 'INTERNA', 'Hallazgo de prueba', 'INGRESOS_EGRESOS', $4, $5)`,
        [
          cuentaId,
          ejecucion.id,
          h.regla,
          h.estado,
          h.estado === 'DESCARTADA' ? 'Motivo de prueba' : null,
        ],
      );
    }
  };

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    organismoId = await obtenerOrganismoPerfilId(dataSource);
    auditor = await crearAuditorConSesion(app, organismoId);

    const cuenta = (mes: number) =>
      resolverCuentaMensualId(app, organismoId, mes);
    const [m1, m2, m3, m4] = await Promise.all([1, 2, 3, 4].map(cuenta));
    for (const id of [m1, m2, m3, m4]) {
      await reiniciarAuditoria(dataSource, id, 'CON_OBSERVACIONES');
    }
    await sembrarEjecucion(m1!, 'v-vieja', true, [
      { regla: 'C1', estado: 'CONFIRMADA' },
    ]);
    await sembrarEjecucion(m1!, 'v-nueva', true, [
      { regla: 'V3', estado: 'CONFIRMADA' },
      { regla: 'F1', estado: 'CONFIRMADA' },
    ]);
    await sembrarEjecucion(m2!, 'v-nueva', true, [
      { regla: 'V3', estado: 'CONFIRMADA' },
      { regla: 'F1', estado: 'DESCARTADA' },
    ]);
    await sembrarEjecucion(m3!, 'v-nueva', true, [
      { regla: 'V3', estado: 'CONFIRMADA' },
      { regla: 'V1', estado: 'CONFIRMADA' },
      { regla: 'F1', estado: 'DESCARTADA' },
    ]);
    await sembrarEjecucion(m4!, 'v-nueva', false, [
      { regla: 'V7', estado: 'CONFIRMADA' },
    ]);
  });

  afterAll(async () => {
    await app.close();
  });

  it('sin token → 401', async () => {
    await perfil(organismoId, null).expect(401);
  });

  it('un RESPONSABLE no puede pedirlo (403)', async () => {
    const responsable = await crearResponsableConSesion(app, organismoId);
    await perfil(organismoId, responsable.bearer).expect(403);
  });

  it('un auditor que no tiene asignado el organismo recibe 403', async () => {
    const otro = await crearAuditorConSesion(app);
    await perfil(organismoId, otro.bearer).expect(403);
  });

  it('organismoId ausente o inválido → 400', async () => {
    await api()
      .get('/api/v1/asistente/perfil')
      .set('Authorization', auditor.bearer)
      .expect(400);
    await perfil('abc').expect(400);
    await perfil(0).expect(400);
  });

  it('un ADMIN lo pide para cualquier organismo; si no existe, 404', async () => {
    const admin = await obtenerBearerAdmin(app);
    await perfil(organismoId, admin).expect(200);
    await perfil(ID_INEXISTENTE, admin).expect(404);
  });

  it('cuenta solo la última ejecución de cada rendición y solo las auditorías cerradas', async () => {
    const respuesta = await perfil(organismoId).expect(200);

    expect(respuesta.body).toEqual({
      rendicionesCerradas: 3,
      hallazgosConfirmados: 5,
      //el mes 3 tiene 2 confirmados y el mes 2 tiene 1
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
          descripcion: expect.any(String),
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
    });
    //ni la ejecución vieja del mes 1 (C1) ni la auditoría abierta del mes 4 (V7)
    const codigos = respuesta.body.reglas.map(
      (r: { codigoRegla: string }) => r.codigoRegla,
    );
    expect(codigos).not.toContain('C1');
    expect(codigos).not.toContain('V7');
  });

  it('nunca expone el texto de los motivos de descarte', async () => {
    const respuesta = await perfil(organismoId).expect(200);
    expect(JSON.stringify(respuesta.body)).not.toContain('Motivo de prueba');
  });

  it('un organismo sin auditorías cerradas devuelve el perfil en cero', async () => {
    const nombre = '__E2E__ Organismo Perfil Vacío';
    const existente = await dataSource.query(
      `SELECT id FROM organismos WHERE nombre = $1 LIMIT 1`,
      [nombre],
    );
    const vacioId: number =
      existente[0]?.id ??
      (
        await dataSource.query(
          `INSERT INTO organismos (nombre, rubro, active) VALUES ($1, 'OTROS', true) RETURNING id`,
          [nombre],
        )
      )[0].id;

    const respuesta = await perfil(
      vacioId,
      await obtenerBearerAdmin(app),
    ).expect(200);

    expect(respuesta.body).toEqual({
      rendicionesCerradas: 0,
      hallazgosConfirmados: 0,
      tendencia: 'SIN_DATOS',
      reglas: [],
    });
  });
});
