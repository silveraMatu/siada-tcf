import type { INestApplication } from '@nestjs/common';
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
  obtenerOrganismoPanelId,
  reiniciarAuditoria,
  resolverCuentaMensualId,
} from '../helpers/fixtures.js';

//meses del organismo del panel: 1 y 2 con la auditoría cerrada (el mismo hallazgo V2 los dos meses), 3 presentado y sin
//auditar desde hace 20 días y 4 en borrador
const MES_CERRADO_A = 1;
const MES_CERRADO_B = 2;
const MES_SIN_AUDITAR = 3;
const MES_BORRADOR = 4;
const DIAS_SIN_AUDITAR = 20;

//Corre contra la base real y NO limpia lo que crea. El panel junta a TODOS los organismos de la base, así que los totales
//globales no se pueden afirmar: las cifras exactas se verifican en el detalle del organismo propio de este spec y en el
//panel solo se comprueba que ese organismo aparece con sus números.
//Cada mes carga el mismo banco y un libro de ingresos y egresos con dos hallazgos: V2 (100 de diferencia) y C6. Se
//confirma V2 y se descarta C6.
describe('Panel del juez (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let organismoId: number;
  let auditor: { bearer: string; usuarioId: number };
  let responsableBearer: string;
  let juez: string;
  let admin: string;
  const cuentas: Record<number, number> = {};

  const api = () => request(app.getHttpServer());
  const get = (ruta: string, bearer: string | null) => {
    const peticion = api().get(`/api/v1${ruta}`);
    return bearer ? peticion.set('Authorization', bearer) : peticion;
  };
  const ruta = (id: number, sufijo: string) =>
    `/api/v1/auditoria/cuentas-mensuales/${id}/${sufijo}`;

  const cargarYPresentar = async (mes: number) => {
    const cuentaId = cuentas[mes]!;
    await reiniciarAuditoria(dataSource, cuentaId, 'EN_BORRADOR');
    const dia = `${EJERCICIO}-${String(mes).padStart(2, '0')}-10`;
    const fila = (n: number, extra: Record<string, unknown>) => ({
      fila: n,
      fecha: dia,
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
      .set('Authorization', responsableBearer)
      .send({
        numeroCuentaCte: '999-PANEL/E2E',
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
      .set('Authorization', responsableBearer)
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
      .set('Authorization', responsableBearer)
      .expect(200);
  };

  const auditarYCerrar = async (mes: number) => {
    const cuentaId = cuentas[mes]!;
    await api()
      .post(ruta(cuentaId, 'documentos/auditar'))
      .set('Authorization', auditor.bearer)
      .expect(200);
    const observaciones: { id: number; codigoRegla: string }[] = (
      await api()
        .get(ruta(cuentaId, 'observaciones'))
        .set('Authorization', auditor.bearer)
        .expect(200)
    ).body;
    const revisar = (id: number, cuerpo: object) =>
      api()
        .patch(`/api/v1/auditoria/observaciones/${id}`)
        .set('Authorization', auditor.bearer)
        .send(cuerpo)
        .expect(200);
    await revisar(observaciones.find((o) => o.codigoRegla === 'V2')!.id, {
      decision: 'CONFIRMAR',
    });
    await revisar(observaciones.find((o) => o.codigoRegla === 'C6')!.id, {
      decision: 'DESCARTAR',
      motivo: 'Diferencia de redondeo aclarada por el responsable.',
    });
    await api()
      .post(ruta(cuentaId, 'cerrar'))
      .set('Authorization', auditor.bearer)
      .send({ conclusion: 'Se confirma el saldo de banco de la fila 2.' })
      .expect(200);
  };

  beforeAll(async () => {
    ({ app, dataSource } = await createTestApp());
    organismoId = await obtenerOrganismoPanelId(dataSource);
    for (const mes of [
      MES_CERRADO_A,
      MES_CERRADO_B,
      MES_SIN_AUDITAR,
      MES_BORRADOR,
    ]) {
      cuentas[mes] = await resolverCuentaMensualId(app, organismoId, mes);
    }
    auditor = await crearAuditorConSesion(app, organismoId);
    ({ bearer: responsableBearer } = await crearResponsableConSesion(
      app,
      organismoId,
    ));
    juez = await crearSesionConRol(app, 'JUEZ_TRAMITE');
    admin = await obtenerBearerAdmin(app);

    for (const mes of [MES_CERRADO_A, MES_CERRADO_B]) {
      await cargarYPresentar(mes);
      await auditarYCerrar(mes);
    }
    await cargarYPresentar(MES_SIN_AUDITAR);
    await dataSource.query(
      `UPDATE cuentas_mensuales SET presentada_en = now() - make_interval(days => $2) WHERE id = $1`,
      [cuentas[MES_SIN_AUDITAR], DIAS_SIN_AUDITAR],
    );
    await reiniciarAuditoria(dataSource, cuentas[MES_BORRADOR]!, 'EN_BORRADOR');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('seguridad', () => {
    it.each(['/panel/juez', '/panel/juez/organismos/1'])(
      '%s: 401 sin token',
      async (url) => {
        await get(url, null).expect(401);
      },
    );

    it('403 para el auditor, el responsable y el supervisor; 200 para el juez y el admin', async () => {
      for (const url of [
        '/panel/juez',
        `/panel/juez/organismos/${organismoId}`,
      ]) {
        for (const bearer of [
          auditor.bearer,
          responsableBearer,
          await crearSesionConRol(app, 'SUPERVISOR'),
        ]) {
          await get(url, bearer).expect(403);
        }
        await get(url, juez).expect(200);
        await get(url, admin).expect(200);
      }
    });

    it('el juez ve resultados pero no los libros ni el anexo en Excel', async () => {
      const cuenta = cuentas[MES_CERRADO_A]!;
      await get(`/cuentas-mensuales/${cuenta}/libro-banco`, juez).expect(403);
      await get(`/cuentas-mensuales/${cuenta}/ingresos-egresos`, juez).expect(
        403,
      );
      await api()
        .get(ruta(cuenta, 'informe/excel'))
        .set('Authorization', juez)
        .expect(403);
    });

    it('el juez baja el informe PDF de una rendición cerrada y no de una abierta', async () => {
      const pdf = await api()
        .get(ruta(cuentas[MES_CERRADO_A]!, 'informe/pdf'))
        .set('Authorization', juez)
        .buffer(true)
        .parse((res, cb) => {
          const partes: Buffer[] = [];
          res.on('data', (p: Buffer) => partes.push(p));
          res.on('end', () => cb(null, Buffer.concat(partes)));
        })
        .expect(200);
      expect((pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');

      await api()
        .get(ruta(cuentas[MES_SIN_AUDITAR]!, 'informe/pdf'))
        .set('Authorization', juez)
        .expect(409);
    });
  });

  describe('detalle de un organismo', () => {
    let detalle: Record<string, any>;

    beforeAll(async () => {
      detalle = (
        await get(
          `/panel/juez/organismos/${organismoId}?ejercicioFiscal=${EJERCICIO}`,
          juez,
        ).expect(200)
      ).body;
    });

    it('trae el organismo con su auditor y sin datos personales', () => {
      expect(detalle.organismo).toMatchObject({
        id: organismoId,
        nombre: '__E2E__ Organismo Panel',
        rubro: 'TURISMO',
        active: true,
        auditor: { id: auditor.usuarioId },
      });
      expect(Object.keys(detalle.organismo.auditor).sort()).toEqual([
        'apellido',
        'id',
        'nombre',
      ]);
      expect(detalle.ejercicioFiscal).toBe(EJERCICIO);
      expect(detalle.ejerciciosDisponibles).toContain(EJERCICIO);
    });

    it('las cifras exactas: 4 rendiciones, 2 cerradas, 2 confirmados, 2 descartados y 200 de diferencia', () => {
      expect(detalle.resumen).toEqual({
        rendiciones: 4,
        rendicionesCerradas: 2,
        hallazgosConfirmados: 2,
        hallazgosDescartados: 2,
        importeEnDiscrepancia: 200,
      });
      expect(
        detalle.estadosRendiciones.map(
          (e: { estado: string; cantidad: number }) => [e.estado, e.cantidad],
        ),
      ).toEqual([
        ['EN_BORRADOR', 1],
        ['LISTO_PARA_AUDITAR', 1],
        ['EN_AUDITORIA', 0],
        ['AUDITADA', 0],
        ['CON_OBSERVACIONES', 2],
      ]);
    });

    it('reparte los hallazgos por regla y por categoría', () => {
      expect(detalle.hallazgosPorRegla).toEqual([
        {
          codigoRegla: 'V2',
          descripcion: 'Saldo de banco (ingresos y egresos)',
          confirmados: 2,
          descartados: 0,
        },
        {
          codigoRegla: 'C6',
          descripcion: 'Saldo final bancario',
          confirmados: 0,
          descartados: 2,
        },
      ]);
      const categorias = Object.fromEntries(
        detalle.hallazgosPorCategoria.map(
          (c: { clave: string; confirmados: number; descartados: number }) => [
            c.clave,
            [c.confirmados, c.descartados],
          ],
        ),
      );
      expect(categorias).toEqual({
        saldos: [2, 0],
        gasto: [0, 0],
        cruces: [0, 2],
        cheques: [0, 0],
        rai: [0, 0],
        fechas: [0, 0],
      });
    });

    it('la evolución mensual tiene un punto por rendición del ejercicio', () => {
      expect(detalle.evolucionMensual).toEqual([
        { mes: 1, confirmados: 1, importeEnDiscrepancia: 100 },
        { mes: 2, confirmados: 1, importeEnDiscrepancia: 100 },
        { mes: 3, confirmados: 0, importeEnDiscrepancia: 0 },
        { mes: 4, confirmados: 0, importeEnDiscrepancia: 0 },
      ]);
    });

    it('lista los hallazgos confirmados con importes y quién los revisó, sin movimientos de los libros', () => {
      expect(detalle.hallazgos).toHaveLength(2);
      expect(detalle.hallazgos[0]).toMatchObject({
        cuentaMensualId: cuentas[MES_CERRADO_A],
        mes: 1,
        codigoRegla: 'V2',
        descripcionRegla: 'Saldo de banco (ingresos y egresos)',
        libroOrigen: 'INGRESOS_EGRESOS',
        valorInformado: 1400,
        valorCalculado: 1500,
        diferencia: 100,
        revisadaPor: { id: auditor.usuarioId },
      });
      const crudo = JSON.stringify(detalle);
      expect(crudo).not.toContain('Cobro');
      expect(crudo).not.toContain('999-PANEL');
      expect(crudo).not.toMatch(/hashContenido|password|dni/i);
    });

    it('marca como cerradas solo las rendiciones con auditoría cerrada, para ofrecer su informe', () => {
      expect(
        detalle.rendiciones.map(
          (r: { mes: number; estado: string; cerrada: boolean }) => [
            r.mes,
            r.estado,
            r.cerrada,
          ],
        ),
      ).toEqual([
        [1, 'CON_OBSERVACIONES', true],
        [2, 'CON_OBSERVACIONES', true],
        [3, 'LISTO_PARA_AUDITAR', false],
        [4, 'EN_BORRADOR', false],
      ]);
      expect(detalle.rendiciones[0].cuentaMensualId).toBe(cuentas[MES_CERRADO_A]);
    });

    it('un ejercicio sin rendiciones da todo en cero y 404 si el organismo no existe', async () => {
      const vacio = (
        await get(
          `/panel/juez/organismos/${organismoId}?ejercicioFiscal=2031`,
          juez,
        ).expect(200)
      ).body;
      expect(vacio.ejercicioFiscal).toBe(2031);
      expect(vacio.rendiciones).toEqual([]);
      expect(vacio.resumen.hallazgosConfirmados).toBe(0);

      await get(`/panel/juez/organismos/${ID_INEXISTENTE}`, juez).expect(404);
    });

    it('400 con un id o un ejercicio inválidos', async () => {
      await get('/panel/juez/organismos/abc', juez).expect(400);
      await get(
        `/panel/juez/organismos/${organismoId}?ejercicioFiscal=1999`,
        juez,
      ).expect(400);
      await get(
        `/panel/juez/organismos/${organismoId}?ejercicioFiscal=abc`,
        juez,
      ).expect(400);
    });
  });

  describe('panel general', () => {
    let panel: Record<string, any>;

    beforeAll(async () => {
      panel = (
        await get(`/panel/juez?ejercicioFiscal=${EJERCICIO}`, juez).expect(200)
      ).body;
    });

    it('trae las secciones y los ejercicios disponibles', () => {
      expect(panel.ejercicioFiscal).toBe(EJERCICIO);
      expect(panel.ejerciciosDisponibles).toContain(EJERCICIO);
      expect(Object.keys(panel.tarjetas).sort()).toEqual([
        'hallazgosConfirmados',
        'importeEnDiscrepancia',
        'organismosActivos',
        'organismosSinAuditor',
        'rendiciones',
        'rendicionesCerradas',
      ]);
      expect(panel.estadosRendiciones).toHaveLength(5);
      expect(panel.tarjetas.rendiciones).toBeGreaterThanOrEqual(4);
      expect(panel.tarjetas.hallazgosConfirmados).toBeGreaterThanOrEqual(2);
    });

    it('el organismo del spec aparece en el ranking con sus cifras', () => {
      const fila = panel.organismos.find(
        (o: { organismoId: number }) => o.organismoId === organismoId,
      );
      expect(fila).toMatchObject({
        nombre: '__E2E__ Organismo Panel',
        rubroEtiqueta: 'Turismo (Ministerio de Turismo)',
        rendiciones: 4,
        rendicionesCerradas: 2,
        hallazgosConfirmados: 2,
        hallazgosDescartados: 2,
        importeEnDiscrepancia: 200,
        auditor: { id: auditor.usuarioId },
      });
      //el ranking va de más a menos importe
      const importes: number[] = panel.organismos.map(
        (o: { importeEnDiscrepancia: number }) => o.importeEnDiscrepancia,
      );
      expect(importes).toEqual([...importes].sort((a, b) => b - a));
    });

    it('cuenta la regla V2 entre los hallazgos por regla', () => {
      const v2 = panel.hallazgosPorRegla.find(
        (r: { codigoRegla: string }) => r.codigoRegla === 'V2',
      );
      expect(v2.confirmados).toBeGreaterThanOrEqual(2);
    });

    it('marca la reincidencia: V2 confirmada en dos meses distintos del organismo', () => {
      expect(panel.reincidencia).toContainEqual({
        organismoId,
        organismoNombre: '__E2E__ Organismo Panel',
        codigoRegla: 'V2',
        descripcion: 'Saldo de banco (ingresos y egresos)',
        meses: 2,
      });
    });

    it('la productividad del auditor: 1 organismo y 2 auditorías cerradas', () => {
      const fila = panel.productividad.find(
        (p: { auditor: { id: number } }) => p.auditor.id === auditor.usuarioId,
      );
      expect(fila).toMatchObject({ organismos: 1, auditoriasCerradas: 2 });
      //se cerraron al instante: el promedio es un número de días (no nulo)
      expect(typeof fila.diasPromedioCierre).toBe('number');
    });

    it('avisa de la rendición que lleva 20 días sin auditarse, sin hablar de plazos', () => {
      const alerta = panel.alertas.find(
        (a: { cuentaMensualId: number | null }) =>
          a.cuentaMensualId === cuentas[MES_SIN_AUDITAR],
      );
      expect(alerta).toMatchObject({
        tipo: 'SIN_AUDITAR',
        organismoId,
        mensaje: `La rendición de marzo de __E2E__ Organismo Panel lleva ${DIAS_SIN_AUDITAR} días sin auditarse.`,
      });
      expect(JSON.stringify(panel.alertas)).not.toMatch(/venc|plazo/i);
    });

    it('un ejercicio sin rendiciones devuelve el panel en cero, y sin ejercicio usa el más reciente', async () => {
      const vacio = (await get('/panel/juez?ejercicioFiscal=2031', juez).expect(200))
        .body;
      expect(vacio.ejercicioFiscal).toBe(2031);
      expect(vacio.tarjetas.rendiciones).toBe(0);
      expect(vacio.organismos.every((o: { rendiciones: number }) => o.rendiciones === 0)).toBe(true);

      const sinPedir = (await get('/panel/juez', admin).expect(200)).body;
      expect(sinPedir.ejercicioFiscal).toBe(sinPedir.ejerciciosDisponibles[0]);
    });

    it('400 con un ejercicio inválido', async () => {
      await get('/panel/juez?ejercicioFiscal=1999', juez).expect(400);
      await get('/panel/juez?ejercicioFiscal=abc', juez).expect(400);
    });

    it('no trae datos personales de nadie', () => {
      expect(JSON.stringify(panel)).not.toMatch(/"dni"|"email"|password/i);
    });
  });
});
