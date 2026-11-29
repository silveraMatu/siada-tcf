import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { createHash } from 'node:crypto';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp } from '../helpers/create-test-app.js';
import {
  EJERCICIO,
  ID_INEXISTENTE,
  crearAuditorConSesion,
  crearResponsableConSesion,
  crearSesionConRol,
  obtenerBearerAdmin,
  obtenerOrganismoInformeId,
  reiniciarAuditoria,
  resolverCuentaMensualId,
} from '../helpers/fixtures.js';

const MES = 1;

interface Observacion {
  id: number;
  codigoRegla: string;
}

//Corre contra la base de datos real y NO limpia lo que crea. Banco consistente (depósitos 1500, retiros 200, saldo final 1300)
//y un libro de ingresos y egresos con dos hallazgos: V2 en la fila 2 y C6. Se confirma V2 y se descarta C6.
describe('Informe de la auditoría cerrada (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let organismoId: number;
  let cuentaId: number;
  let auditor: { bearer: string; usuarioId: number };

  const api = () => request(app.getHttpServer());
  const ruta = (sufijo: string, id: number | string = cuentaId) =>
    `/api/v1/auditoria/cuentas-mensuales/${id}/${sufijo}`;
  const pdf = (
    bearer: string | null = auditor.bearer,
    id: number | string = cuentaId,
  ) => {
    const peticion = api()
      .get(ruta('informe/pdf', id))
      .buffer(true)
      .parse((res, callback) => {
        const partes: Buffer[] = [];
        res.on('data', (parte: Buffer) => partes.push(parte));
        res.on('end', () => callback(null, Buffer.concat(partes)));
      });
    return bearer ? peticion.set('Authorization', bearer) : peticion;
  };
  const excel = (
    bearer: string | null = auditor.bearer,
    id: number | string = cuentaId,
  ) => {
    const peticion = api().get(ruta('informe/excel', id));
    return bearer ? peticion.set('Authorization', bearer) : peticion;
  };
  const verificar = (archivo: Buffer | null, bearer: string | null) => {
    const peticion = api().post('/api/v1/auditoria/informes/verificar');
    const conToken = bearer ? peticion.set('Authorization', bearer) : peticion;
    return archivo
      ? conToken.attach('archivo', archivo, 'informe.pdf')
      : conToken;
  };

  const sinRevisar = async () => {
    await reiniciarAuditoria(dataSource, cuentaId);
    await api()
      .post(ruta('documentos/auditar'))
      .set('Authorization', auditor.bearer)
      .expect(200);
  };
  const cerrarAuditoria = async () => {
    const observaciones: Observacion[] = (
      await api()
        .get(ruta('observaciones'))
        .set('Authorization', auditor.bearer)
        .expect(200)
    ).body;
    const v2 = observaciones.find((o) => o.codigoRegla === 'V2')!;
    const c6 = observaciones.find((o) => o.codigoRegla === 'C6')!;
    const revisar = (id: number, cuerpo: object) =>
      api()
        .patch(`/api/v1/auditoria/observaciones/${id}`)
        .set('Authorization', auditor.bearer)
        .send(cuerpo)
        .expect(200);
    await revisar(v2.id, { decision: 'CONFIRMAR' });
    await revisar(c6.id, {
      decision: 'DESCARTAR',
      motivo: 'Diferencia de redondeo aclarada por el responsable.',
    });
    await api()
      .post(ruta('cerrar'))
      .set('Authorization', auditor.bearer)
      .send({ conclusion: 'Se confirma el saldo de banco de la fila 2.' })
      .expect(200);
  };

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    organismoId = await obtenerOrganismoInformeId(dataSource);
    cuentaId = await resolverCuentaMensualId(app, organismoId, MES);
    auditor = await crearAuditorConSesion(app, organismoId);

    await reiniciarAuditoria(dataSource, cuentaId, 'EN_BORRADOR');
    const { bearer } = await crearResponsableConSesion(app, organismoId);
    const fila = (n: number, extra: Record<string, unknown>) => ({
      fila: n,
      fecha: `${EJERCICIO}-01-10`,
      concepto: `Fila ${n}`,
      cajaDebe: 0,
      cajaHaber: 0,
      cajaSaldo: 0,
      bancoDebe: 0,
      bancoHaber: 0,
      bancoSaldo: 0,
      egresoInc1: 0,
      egresoInc2: 0,
      egresoInc3: 0,
      egresoInc4: 0,
      egresoInc5: 0,
      ingresoMunicipal: 0,
      ingresoOtras: 0,
      cuentasVariasDebe: 0,
      cuentasVariasHaber: 0,
      ...extra,
    });
    await api()
      .post(`/api/v1/cuentas-mensuales/${cuentaId}/libro-banco/ingestar`)
      .set('Authorization', bearer)
      .send({
        numeroCuentaCte: '999-INFORME/E2E',
        reemplazar: true,
        transacciones: [
          { aLaOrdenDe: 'Base', depositos: 1000, retiro: 0, saldo: 1000 },
          { aLaOrdenDe: 'Cobro', depositos: 500, retiro: 0, saldo: 1500 },
          { aLaOrdenDe: 'Pago', depositos: 0, retiro: 200, saldo: 1300 },
        ],
      })
      .expect(201);
    await api()
      .post(`/api/v1/cuentas-mensuales/${cuentaId}/ingresos-egresos/ingestar`)
      .set('Authorization', bearer)
      .send({
        reemplazar: true,
        transacciones: [
          fila(1, { bancoDebe: 1000, bancoSaldo: 1000 }),
          fila(2, { bancoDebe: 500, bancoSaldo: 1400 }),
          fila(3, { bancoHaber: 200, bancoSaldo: 1200 }),
        ],
      })
      .expect(201);
    await api()
      .patch(`/api/v1/cuentas-mensuales/${cuentaId}/presentar`)
      .set('Authorization', bearer)
      .expect(200);
  });

  afterAll(async () => {
    //sin limpieza de datos a proposito: solo se cierra la aplicacion
    await app.close();
  });

  describe('antes del cierre', () => {
    it('409: con la auditoría en curso todavía no hay informe', async () => {
      await sinRevisar();

      const res = await pdf().expect(409);
      expect(res.body.toString()).toContain('cerrada');
      await excel().expect(409);
    });
  });

  describe('seguridad', () => {
    beforeAll(async () => {
      await sinRevisar();
      await cerrarAuditoria();
    });

    it('401 sin token y 403 para quien no puede auditar la rendición', async () => {
      await pdf(null).expect(401);
      await excel(null).expect(401);
      for (const bearer of [
        await crearSesionConRol(app, 'RESPONSABLE'),
        await crearSesionConRol(app, 'SUPERVISOR'),
        //un auditor al que no le asignaron el organismo
        (await crearAuditorConSesion(app)).bearer,
      ]) {
        await pdf(bearer).expect(403);
        await excel(bearer).expect(403);
      }
    });

    it('el juez de trámite baja el PDF de cualquier organismo (queda registrado) pero no el Excel ni los libros', async () => {
      const juez = await crearSesionConRol(app, 'JUEZ_TRAMITE');
      const antes = await dataSource.query(
        `SELECT count(*)::int AS n FROM informes_emitidos WHERE cuenta_mensual_id = $1`,
        [cuentaId],
      );

      const res = await pdf(juez).expect(200);

      expect(res.headers['content-type']).toMatch(/application\/pdf/);
      expect((res.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
      const despues = await dataSource.query(
        `SELECT count(*)::int AS n FROM informes_emitidos WHERE cuenta_mensual_id = $1`,
        [cuentaId],
      );
      expect(despues[0].n).toBe(antes[0].n + 1);
      //el Excel sigue siendo del auditor y del admin
      await excel(juez).expect(403);
      //y los libros siguen cerrados para el juez
      await api()
        .get(`/api/v1/cuentas-mensuales/${cuentaId}/libro-banco`)
        .set('Authorization', juez)
        .expect(403);
      await api()
        .get(`/api/v1/cuentas-mensuales/${cuentaId}/ingresos-egresos`)
        .set('Authorization', juez)
        .expect(403);
    });

    it('404 si la cuenta no existe y 400 si el id es inválido', async () => {
      await pdf(auditor.bearer, ID_INEXISTENTE).expect(404);
      await pdf(auditor.bearer, 'abc').expect(400);
    });
  });

  describe('informe de una auditoría cerrada', () => {
    beforeAll(async () => {
      await sinRevisar();
      await cerrarAuditoria();
    });

    it('el auditor asignado y el admin reciben un PDF como descarga', async () => {
      for (const bearer of [auditor.bearer, await obtenerBearerAdmin(app)]) {
        const res = await pdf(bearer).expect(200);

        expect(res.headers['content-type']).toContain('application/pdf');
        expect(res.headers['content-disposition']).toMatch(
          /attachment; filename="informe-auditoria-e2e-organismo-informe-2026-01\.pdf"/,
        );
        expect((res.body as Buffer).subarray(0, 5).toString('latin1')).toBe(
          '%PDF-',
        );
      }
    });

    it('el anexo en Excel es un libro .xlsx', async () => {
      const res = await excel()
        .buffer(true)
        .parse((r, cb) => {
          const partes: Buffer[] = [];
          r.on('data', (p: Buffer) => partes.push(p));
          r.on('end', () => cb(null, Buffer.concat(partes)));
        })
        .set('Authorization', auditor.bearer)
        .expect(200);

      expect(res.headers['content-type']).toContain('spreadsheetml');
      expect((res.body as Buffer).subarray(0, 2).toString('latin1')).toBe('PK');
    });

    it('cada emisión deja registrada la huella del PDF, con quién y cuándo', async () => {
      const res = await pdf().expect(200);
      const huella = createHash('sha256')
        .update(res.body as Buffer)
        .digest('hex');

      const [fila] = await dataSource.query(
        `SELECT id, cuenta_mensual_id, emitido_por_id, estado_final, tamano_bytes FROM informes_emitidos WHERE hash_sha256 = $1`,
        [huella],
      );
      expect(fila).toMatchObject({
        cuenta_mensual_id: cuentaId,
        emitido_por_id: auditor.usuarioId,
        estado_final: 'CON_OBSERVACIONES',
        tamano_bytes: (res.body as Buffer).length,
      });
    });

    it('la bitácora registra la emisión con su N.º y su huella, sin el contenido', async () => {
      await pdf().expect(200);

      const [evento] = await dataSource.query(
        `SELECT resultado, detalle FROM registro_actividad
         WHERE accion = 'INFORME_GENERADO' AND cuenta_mensual_id = $1 ORDER BY id DESC LIMIT 1`,
        [cuentaId],
      );
      expect(evento.resultado).toBe('EXITO');
      expect(evento.detalle).toMatchObject({ formato: 'PDF' });
      expect(Object.keys(evento.detalle).sort()).toEqual([
        'formato',
        'hashSha256',
        'numeroInforme',
        'tamanoBytes',
      ]);
    });

    it('el N.º que sale impreso (el de la bitácora) es el mismo con el que queda registrado y el que devuelve la verificación', async () => {
      const original = (await pdf().expect(200)).body as Buffer;
      const huella = createHash('sha256').update(original).digest('hex');

      const [evento] = await dataSource.query(
        `SELECT detalle FROM registro_actividad
         WHERE accion = 'INFORME_GENERADO' AND cuenta_mensual_id = $1 ORDER BY id DESC LIMIT 1`,
        [cuentaId],
      );
      const [fila] = await dataSource.query(
        `SELECT id FROM informes_emitidos WHERE hash_sha256 = $1`,
        [huella],
      );
      const verificado = await verificar(original, auditor.bearer).expect(200);

      expect(fila.id).toBe(evento.detalle.numeroInforme);
      expect(verificado.body.informe.numero).toBe(evento.detalle.numeroInforme);
    });

    it('un informe emitido se verifica como original; con un byte cambiado, ya no', async () => {
      const original = (await pdf().expect(200)).body as Buffer;

      const bien = await verificar(original, auditor.bearer).expect(200);
      expect(bien.body).toMatchObject({
        original: true,
        informe: {
          organismo: '__E2E__ Organismo Informe',
          ejercicioFiscal: EJERCICIO,
          mes: MES,
          estadoFinal: 'CON_OBSERVACIONES',
        },
      });

      const alterado = Buffer.from(original);
      alterado[alterado.length - 10] ^= 0xff;
      const mal = await verificar(alterado, auditor.bearer).expect(200);
      expect(mal.body).toEqual({ original: false });
    });
  });

  describe('POST /auditoria/informes/verificar', () => {
    it('lo pueden usar el auditor, el admin y el juez, y nadie más', async () => {
      const archivo = Buffer.from('%PDF-1.3\nlo que sea');

      for (const bearer of [
        auditor.bearer,
        await obtenerBearerAdmin(app),
        await crearSesionConRol(app, 'JUEZ_TRAMITE'),
      ]) {
        await verificar(archivo, bearer).expect(200);
      }
      await verificar(archivo, null).expect(401);
      for (const rol of ['RESPONSABLE', 'SUPERVISOR'] as const) {
        await verificar(archivo, await crearSesionConRol(app, rol)).expect(403);
      }
    });

    it('400: sin archivo o con algo que no es un PDF', async () => {
      await verificar(null, auditor.bearer).expect(400);
      await verificar(Buffer.from('esto no es un pdf'), auditor.bearer).expect(
        400,
      );
    });

    it('un PDF cualquiera no coincide con ningún informe emitido', async () => {
      const res = await verificar(
        Buffer.from('%PDF-1.3\notro documento'),
        auditor.bearer,
      ).expect(200);

      expect(res.body).toEqual({ original: false });
    });
  });

  describe('documentación', () => {
    it('Swagger puede describir los endpoints del informe (un tipo que no sea JSON, como Date, hace fallar el arranque)', () => {
      const documento = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().setTitle('e2e').build(),
      );

      expect(Object.keys(documento.paths)).toEqual(
        expect.arrayContaining([
          '/api/v1/auditoria/cuentas-mensuales/{cuentaMensualId}/informe/pdf',
          '/api/v1/auditoria/cuentas-mensuales/{cuentaMensualId}/informe/excel',
          '/api/v1/auditoria/informes/verificar',
        ]),
      );
    });
  });

  describe('registro de informes emitidos', () => {
    it('es de solo inserción: no se puede modificar ni borrar', async () => {
      await expect(
        dataSource.query(`UPDATE informes_emitidos SET mes = 1`),
      ).rejects.toThrow(/solo inserción/);
      await expect(
        dataSource.query(`DELETE FROM informes_emitidos`),
      ).rejects.toThrow(/solo inserción/);
      await expect(
        dataSource.query(`TRUNCATE informes_emitidos`),
      ).rejects.toThrow(/solo inserción/);
    });
  });
});
