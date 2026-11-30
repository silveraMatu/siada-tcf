import { IngresosEgresos } from '../modules/ingresos-egresos/domain/entities/ingresos-egresos.domain.js';
import { TransaccionIngresoEgreso } from '../modules/ingresos-egresos/domain/entities/transaccion-ingreso-egreso.domain.js';
import { LibroBanco } from '../modules/libro-banco/domain/entities/libro-banco.domain.js';
import { TransaccionLibroBanco } from '../modules/libro-banco/domain/entities/transaccion-libro-banco.domain.js';
import { MotorAuditoriaService } from '../modules/auditoria/domain/engine/motor-auditoria.service.js';
import { crearReglasAuditoria } from '../modules/auditoria/domain/engine/reglas-auditoria.js';
import { EstadoValidacion } from '../modules/auditoria/domain/types/auditoria.types.js';
import { Raci } from '../modules/raci/domain/entities/raci.domain.js';
import { TransaccionRaci } from '../modules/raci/domain/entities/transaccion-raci.domain.js';
import { Rai } from '../modules/rai/domain/entities/rai.domain.js';
import { TransaccionRai } from '../modules/rai/domain/entities/transaccion-rai.domain.js';
import { armarPerfil } from '../modules/asistente/domain/perfil-organismo.js';
import { EJERCICIO_SEED, type RendicionSeed } from './seed-datos.js';
import {
  AUDITORES_PANEL,
  organismosDelPanel,
  reglasEsperadas,
} from './seed-panel-datos.js';

//las mismas reglas, en el mismo orden, que registra el módulo de auditoría
const motor = new MotorAuditoriaService(crearReglasAuditoria());

//pasa los comandos del seed a dominio, con ids crecientes como los guarda la base
function auditar(rendicion: RendicionSeed, mes: number) {
  let id = 1;
  const resultados = motor.ejecutarAuditoriaCompleta({
    cuentaMensualId: 1,
    librosBanco: rendicion.librosBanco.map(
      (libro, posicion) =>
        new LibroBanco(
          1,
          libro.numeroCuentaCte,
          libro.transacciones.map(
            (t) =>
              new TransaccionLibroBanco(
                t.fecha ?? null,
                t.cheque ?? null,
                t.aLaOrdenDe,
                t.depositos,
                t.retiro,
                t.saldo,
                id++,
              ),
          ),
          posicion + 1,
        ),
    ),
    ingresosEgresos: new IngresosEgresos(
      1,
      rendicion.ingresosEgresos.numeroCuentaCte ?? null,
      rendicion.ingresosEgresos.transacciones.map(
        (t) =>
          new TransaccionIngresoEgreso({
            ...t,
            cheque: t.cheque ?? null,
            comprobante: t.comprobante ?? null,
            cuentasVariasConcepto: t.cuentasVariasConcepto ?? null,
            id: id++,
          }),
      ),
      1,
    ),
    raci: new Raci(
      1,
      rendicion.raci.transacciones.map(
        (t) =>
          new TransaccionRaci({
            ...t,
            expediente: t.expediente ?? null,
            compromisoInstrumentoLegal: t.compromisoInstrumentoLegal ?? null,
            compromisoOrdenProvision: t.compromisoOrdenProvision ?? null,
            devengadoOrdenPago: t.devengadoOrdenPago ?? null,
            pagoNumeroCheque: t.pagoNumeroCheque ?? null,
            id: id++,
          }),
      ),
      1,
    ),
    rai: new Rai(
      1,
      rendicion.rai.transacciones.map(
        (t) =>
          new TransaccionRai({
            ...t,
            asiento: t.asiento ?? null,
            planillaNumero: t.planillaNumero ?? null,
            id: id++,
          }),
      ),
      1,
    ),
    periodo: { ejercicioFiscal: EJERCICIO_SEED, mes },
  });
  return resultados;
}

describe('datos del seed del panel', () => {
  const organismos = organismosDelPanel();

  it('hay cinco organismos de rubros distintos, uno sin auditor y el resto con uno de los tres auditores', () => {
    expect(organismos).toHaveLength(5);
    expect(new Set(organismos.map((o) => o.rubro)).size).toBe(5);
    expect(organismos.filter((o) => o.auditor === null)).toHaveLength(1);
    for (const o of organismos) {
      if (o.auditor !== null) expect(AUDITORES_PANEL[o.auditor]).toBeDefined();
    }
  });

  it('los datos personales de los usuarios no se repiten (DNI y email únicos)', () => {
    const personas = [
      ...AUDITORES_PANEL,
      ...organismos.map((o) => o.responsable),
    ];
    expect(new Set(personas.map((p) => p.dni)).size).toBe(personas.length);
    expect(new Set(personas.map((p) => p.email)).size).toBe(personas.length);
    for (const p of personas) expect(p.dni).toMatch(/^\d{7,8}$/);
  });

  it('cada organismo repite sus meses sin saltos ni duplicados y deja datos para todos los estados', () => {
    for (const o of organismos) {
      expect(o.meses.map((m) => m.mes)).toEqual(o.meses.map((_, i) => i + 1));
    }
    const estados = new Set(
      organismos.flatMap((o) => o.meses.map((m) => m.estado)),
    );
    expect(estados).toEqual(
      new Set(['BORRADOR', 'PRESENTADA', 'EN_AUDITORIA', 'CERRADA']),
    );
  });

  it('solo un mes ya cerrado o ya en auditoría tiene a alguien que lo audite', () => {
    for (const o of organismos) {
      for (const m of o.meses) {
        if (m.estado === 'CERRADA' || m.estado === 'EN_AUDITORIA') {
          expect(o.auditor).not.toBeNull();
        }
        if (m.estado === 'CERRADA')
          expect(m.diasHastaCierre).toBeGreaterThan(0);
        if (m.estado !== 'BORRADOR')
          expect(m.presentadaHaceDias).toBeGreaterThan(0);
      }
    }
  });

  it('cada rendición falla exactamente en las reglas de los errores sembrados y en ninguna más', () => {
    for (const o of organismos) {
      for (const m of o.meses) {
        const fallan = auditar(m.rendicion, m.mes)
          .filter((r) => r.estado === EstadoValidacion.FALLO)
          .map((r) => r.codigoRegla)
          .sort();
        expect([o.nombre, m.mes, fallan]).toEqual([
          o.nombre,
          m.mes,
          [...reglasEsperadas(m.errores)].sort(),
        ]);
      }
    }
  });

  it('hay reincidencia: una misma regla falla en 2 o más meses de un organismo', () => {
    const parques = organismos[0]!;
    const meses = parques.meses.filter((m) =>
      auditar(m.rendicion, m.mes).some(
        (r) => r.codigoRegla === 'V3' && r.estado === EstadoValidacion.FALLO,
      ),
    );
    expect(meses.length).toBeGreaterThanOrEqual(3);
  });

  it('los hallazgos descartados son solo de reglas que el mes realmente dispara', () => {
    for (const o of organismos) {
      for (const m of o.meses) {
        for (const regla of m.descartar ?? []) {
          expect(reglasEsperadas(m.errores)).toContain(regla);
        }
      }
    }
  });

  describe('historia para el perfil del organismo y para la demostración', () => {
    //lo que las auditorías cerradas de un organismo dejan por regla, a partir de lo que se siembra
    function perfilSembrado(organismo: (typeof organismos)[number]) {
      const cerradas = organismo.meses.filter((m) => m.estado === 'CERRADA');
      const codigos = new Set(
        cerradas.flatMap((m) => reglasEsperadas(m.errores)),
      );
      const reglas = [...codigos].map((codigoRegla) => {
        const confirmados = cerradas.filter(
          (m) =>
            reglasEsperadas(m.errores).includes(codigoRegla) &&
            !(m.descartar ?? []).includes(codigoRegla),
        ).length;
        const descartados = cerradas.filter((m) =>
          (m.descartar ?? []).includes(codigoRegla),
        ).length;
        return { codigoRegla, confirmados, descartados, meses: confirmados };
      });
      const cierres = cerradas.map((m) => ({
        ejercicioFiscal: EJERCICIO_SEED,
        mes: m.mes,
        confirmados: reglasEsperadas(m.errores).filter(
          (r) => !(m.descartar ?? []).includes(r),
        ).length,
      }));
      return armarPerfil(reglas, cierres);
    }

    it('Parques muestra las tres señales del perfil: una regla reincidente, otra que se descarta seguido y una tendencia', () => {
      const perfil = perfilSembrado(organismos[0]!);
      const senales = Object.fromEntries(
        perfil.reglas.map((r) => [r.codigoRegla, r.senales]),
      );

      expect(senales.V3).toContain('REINCIDENTE');
      expect(senales.F1).toContain('SUELE_DESCARTARSE');
      expect(perfil.tendencia).toBe('MEJORA');
    });

    it('las rendiciones que quedan para auditar en vivo traen hallazgos, para que haya algo que revisar', () => {
      const [parques, obras] = organismos;
      for (const organismo of [parques!, obras!]) {
        const pendiente = organismo.meses.find(
          (m) => m.estado === 'PRESENTADA',
        );
        expect(pendiente, organismo.nombre).toBeDefined();
        expect(reglasEsperadas(pendiente!.errores).length).toBeGreaterThan(0);
      }
    });

    it('cada auditor con organismos tiene al menos una rendición presentada sin auditar', () => {
      for (const indice of AUDITORES_PANEL.keys()) {
        const suyas = organismos.filter((o) => o.auditor === indice);
        expect(
          suyas.some((o) => o.meses.some((m) => m.estado === 'PRESENTADA')),
          AUDITORES_PANEL[indice].email,
        ).toBe(true);
      }
    });

    it('los importes cambian de un mes a otro y el gasto no es una copia escalada del ingreso', () => {
      const parques = organismos[0]!;
      const totales = parques.meses.map((m) => {
        const banco = m.rendicion.librosBanco[0]!.transacciones;
        return {
          ingresos: banco.reduce((suma, t) => suma + t.depositos, 0),
          egresos: banco.reduce((suma, t) => suma + t.retiro, 0),
        };
      });

      expect(new Set(totales.map((t) => t.ingresos)).size).toBeGreaterThan(3);
      expect(new Set(totales.map((t) => t.egresos)).size).toBeGreaterThan(3);
      const razones = new Set(
        totales.map((t) => (t.egresos / t.ingresos).toFixed(3)),
      );
      expect(razones.size).toBeGreaterThan(3);
    });
  });
});
