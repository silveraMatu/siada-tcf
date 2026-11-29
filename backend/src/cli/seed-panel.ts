import { NestFactory } from '@nestjs/core';
import type { INestApplicationContext } from '@nestjs/common';
import { pathToFileURL } from 'node:url';
import { DataSource } from 'typeorm';
import { ZodError } from 'zod';
import { AppModule } from '../app.module.js';
import { CerrarAuditoriaUseCase } from '../modules/auditoria/application/use-cases/cerrar-auditoria.use-case.js';
import { EjecutarAuditoriaUseCase } from '../modules/auditoria/application/use-cases/ejecutar-auditoria.use-case.js';
import { ListarObservacionesUseCase } from '../modules/auditoria/application/use-cases/listar-observaciones.use-case.js';
import { RevisarObservacionUseCase } from '../modules/auditoria/application/use-cases/revisar-observacion.use-case.js';
import { RegistrarUsuarioUseCase } from '../modules/auth/application/use-cases/registrar-usuario.use-case.js';
import { RegistroSchema } from '../modules/auth/infrastructure/http/dto/registro.dto.js';
import { CuentaMensualRepositoryPort } from '../modules/cuentas/application/ports/out/cuenta-mensual-repository.port.js';
import type { ActorAcceso } from '../modules/cuentas/application/services/acceso-cuenta.service.js';
import { PresentarCuentaMensualUseCase } from '../modules/cuentas/application/use-cases/presentar-cuenta-mensual.use-case.js';
import { ResolverCuentaMensualUseCase } from '../modules/cuentas/application/use-cases/resolver-cuenta-mensual.use-case.js';
import { EstadoCuentaMensual } from '../modules/cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import { IngestarIngresosEgresosUseCase } from '../modules/ingresos-egresos/application/use-cases/ingestar-ingresos-egresos.use-case.js';
import { IngestarLibroBancoUseCase } from '../modules/libro-banco/application/use-cases/ingestar-libro-banco.use-case.js';
import { OrganismoRepositoryPort } from '../modules/organismos/application/ports/out/organismo-repository.port.js';
import { AsignarAuditorUseCase } from '../modules/organismos/application/use-cases/asignar-auditor.use-case.js';
import { CrearOrganismoUseCase } from '../modules/organismos/application/use-cases/crear-organismo.use-case.js';
import { IngestarRaciUseCase } from '../modules/raci/application/use-cases/ingestar-raci.use-case.js';
import { IngestarRaiUseCase } from '../modules/rai/application/use-cases/ingestar-rai.use-case.js';
import { ResponsableRepositoryPort } from '../modules/responsables/application/ports/out/responsable-repository.port.js';
import { AsignarOrganismoAResponsableUseCase } from '../modules/responsables/application/use-cases/asignar-organismo.use-case.js';
import { CrearResponsableUseCase } from '../modules/responsables/application/use-cases/crear-responsable.use-case.js';
import { UsuarioRepositoryPort } from '../modules/usuarios/application/ports/out/usuario-repository.port.js';
import { ActivarUsuarioYAsignarRolesUseCase } from '../modules/usuarios/application/use-cases/activar-usuario-y-asignar-roles.use-case.js';
import { Rol } from '../modules/usuarios/domain/enums/rol.enum.js';
import { CLAVE_SEED, sembrar } from './seed.js';
import { EJERCICIO_SEED } from './seed-datos.js';
import {
  AUDITORES_PANEL,
  MOTIVO_DESCARTE_PANEL,
  organismosDelPanel,
  type MesPanel,
} from './seed-panel-datos.js';

export interface ResultadoSeedPanel {
  organismos: {
    organismoId: number;
    nombre: string;
    meses: { mes: number; cuentaId: number; accion: string }[];
  }[];
  auditores: { email: string; id: number }[];
}

const CONCLUSION_CON_HALLAZGOS =
  'Se confirman las observaciones señaladas: el organismo debe regularizar los saldos y remitir la documentación respaldatoria.';
const CONCLUSION_SIN_HALLAZGOS =
  'No se observan irregularidades que ameriten observaciones en la rendición del mes.';

//agrega al seed común cinco organismos con auditorías en todos los estados (cerradas con hallazgos confirmados y
//descartados, una en curso, otras esperando y otras en borrador), para que el panel del juez tenga qué mostrar.
//Recorre el flujo real (cargar, presentar, auditar, revisar y cerrar) con los casos de uso, así que las cifras salen del
//motor y no de filas inventadas. Después corre las fechas con SQL para que haya plazos variados. Se puede repetir:
//una rendición que ya se presentó no se toca (la evidencia es inmutable)
export async function sembrarPanel(
  app: INestApplicationContext,
): Promise<ResultadoSeedPanel> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'El seed crea usuarios con una clave conocida: no corre en producción',
    );
  }
  //primero el seed común: deja al juez, al supervisor y a los demás usuarios de prueba
  await sembrar(app);

  const get = <T>(token: abstract new (...args: never[]) => T): T =>
    app.get(token, { strict: false });
  const dataSource = get(DataSource);
  const usuarios = get(UsuarioRepositoryPort);
  const registrar = get(RegistrarUsuarioUseCase);
  const activar = get(ActivarUsuarioYAsignarRolesUseCase);

  const asegurarUsuario = async (
    datos: { nombre: string; apellido: string; dni: string; email: string },
    rol: Rol,
  ): Promise<{ id: number; email: string }> => {
    const entrada = RegistroSchema.parse({ ...datos, password: CLAVE_SEED });
    const usuario =
      (await usuarios.buscarPorEmail(entrada.email)) ??
      (await registrar.execute(entrada));
    if (!usuario.active || !usuario.roles.includes(rol)) {
      await activar.execute(usuario.id!, true, [rol]);
    }
    return { id: usuario.id!, email: entrada.email };
  };

  const auditores = [];
  for (const datos of AUDITORES_PANEL) {
    auditores.push(await asegurarUsuario(datos, Rol.AUDITOR));
  }

  const organismosRepo = get(OrganismoRepositoryPort);
  const responsablesRepo = get(ResponsableRepositoryPort);
  const resolver = get(ResolverCuentaMensualUseCase);
  const cuentas = get(CuentaMensualRepositoryPort);
  const ingestarBanco = get(IngestarLibroBancoUseCase);
  const ingestarIE = get(IngestarIngresosEgresosUseCase);
  const ingestarRaci = get(IngestarRaciUseCase);
  const ingestarRai = get(IngestarRaiUseCase);
  const presentar = get(PresentarCuentaMensualUseCase);
  const ejecutar = get(EjecutarAuditoriaUseCase);
  const listar = get(ListarObservacionesUseCase);
  const revisar = get(RevisarObservacionUseCase);
  const cerrar = get(CerrarAuditoriaUseCase);

  const resultado: ResultadoSeedPanel = { organismos: [], auditores };

  for (const definicion of organismosDelPanel()) {
    const organismo =
      (await organismosRepo.buscarTodos()).find(
        (o) => o.nombre === definicion.nombre,
      ) ??
      (await get(CrearOrganismoUseCase).execute(
        definicion.nombre,
        definicion.rubro,
      ));
    const organismoId = organismo.id!;

    const responsableUsuario = await asegurarUsuario(
      definicion.responsable,
      Rol.RESPONSABLE,
    );
    const responsable =
      (await responsablesRepo.buscarPorUsuarioId(responsableUsuario.id)) ??
      (await get(CrearResponsableUseCase).execute(responsableUsuario.id));
    if (responsable.organismoId !== organismoId) {
      await get(AsignarOrganismoAResponsableUseCase).execute(
        responsable.id!,
        organismoId,
      );
    }

    const auditor =
      definicion.auditor === null ? null : auditores[definicion.auditor]!;
    if (auditor && organismo.auditorId !== auditor.id) {
      await get(AsignarAuditorUseCase).execute(organismoId, auditor.id);
    }
    const actorAuditor: ActorAcceso | null = auditor
      ? { usuarioId: auditor.id, roles: [Rol.AUDITOR] }
      : null;

    const meses: ResultadoSeedPanel['organismos'][number]['meses'] = [];
    for (const mes of definicion.meses) {
      const cuenta = await resolver.execute(
        organismoId,
        EJERCICIO_SEED,
        mes.mes,
        { usuarioId: responsableUsuario.id, esAdmin: false },
      );
      const cuentaId = cuenta.id!;

      //una vez presentada la evidencia es inmutable: no se toca
      if (
        (await cuentas.buscarPorId(cuentaId))?.estado !==
        EstadoCuentaMensual.EN_BORRADOR
      ) {
        meses.push({ mes: mes.mes, cuentaId, accion: 'ya presentada, sin cambios' });
        continue;
      }

      for (const libro of mes.rendicion.librosBanco) {
        await ingestarBanco.execute(
          cuentaId,
          { ...libro, reemplazar: true },
          responsableUsuario.id,
        );
      }
      await ingestarIE.execute(
        cuentaId,
        { ...mes.rendicion.ingresosEgresos, reemplazar: true },
        responsableUsuario.id,
      );
      await ingestarRaci.execute(
        cuentaId,
        { ...mes.rendicion.raci, reemplazar: true },
        responsableUsuario.id,
      );
      await ingestarRai.execute(
        cuentaId,
        { ...mes.rendicion.rai, reemplazar: true },
        responsableUsuario.id,
      );
      if (mes.estado === 'BORRADOR') {
        meses.push({ mes: mes.mes, cuentaId, accion: 'libros cargados, en borrador' });
        continue;
      }

      await presentar.execute(cuentaId, responsableUsuario.id);
      await dataSource.query(
        `UPDATE cuentas_mensuales SET presentada_en = now() - make_interval(days => $2::int) WHERE id = $1`,
        [cuentaId, mes.presentadaHaceDias ?? 1],
      );
      if (mes.estado === 'PRESENTADA' || !actorAuditor) {
        meses.push({
          mes: mes.mes,
          cuentaId,
          accion: `presentada hace ${mes.presentadaHaceDias ?? 1} días, sin auditar`,
        });
        continue;
      }

      await ejecutar.execute(cuentaId, actorAuditor);
      if (mes.estado === 'EN_AUDITORIA') {
        await fecharAuditoria(dataSource, cuentaId, 2, null);
        meses.push({ mes: mes.mes, cuentaId, accion: 'auditoría en curso' });
        continue;
      }

      const observaciones = await listar.execute(cuentaId, actorAuditor);
      let confirmadas = 0;
      for (const observacion of observaciones) {
        const descarta = (mes.descartar ?? []).includes(observacion.codigoRegla);
        await revisar.execute(
          observacion.id!,
          descarta
            ? { decision: 'DESCARTAR', motivo: MOTIVO_DESCARTE_PANEL }
            : { decision: 'CONFIRMAR' },
          actorAuditor,
        );
        if (!descarta) confirmadas += 1;
      }
      await cerrar.execute(
        cuentaId,
        confirmadas > 0 ? CONCLUSION_CON_HALLAZGOS : CONCLUSION_SIN_HALLAZGOS,
        actorAuditor,
      );
      const dias = diasDeCierre(mes);
      await fecharAuditoria(dataSource, cuentaId, Math.floor(dias / 2), dias);
      meses.push({
        mes: mes.mes,
        cuentaId,
        accion: `auditoría cerrada en ${dias} días (${confirmadas} confirmados, ${observaciones.length - confirmadas} descartados)`,
      });
    }
    resultado.organismos.push({
      organismoId,
      nombre: definicion.nombre,
      meses,
    });
  }

  return resultado;
}

const diasDeCierre = (mes: MesPanel): number => Math.max(2, mes.diasHastaCierre ?? 2);

//corre las fechas de la auditoría respecto de la presentación: ejecutada a los `diasEjecucion`, revisada un día después
//y, si está cerrada, cerrada a los `diasCierre`. Sin esto todo quedaría con la hora en que se corrió el seed
async function fecharAuditoria(
  dataSource: DataSource,
  cuentaId: number,
  diasEjecucion: number,
  diasCierre: number | null,
): Promise<void> {
  await dataSource.query(
    `UPDATE ejecuciones_auditoria e
     SET ejecutada_en = cm.presentada_en + make_interval(days => $2::int),
         cerrada_en = CASE WHEN $3::int IS NULL THEN e.cerrada_en
                           ELSE cm.presentada_en + make_interval(days => $3::int) END
     FROM cuentas_mensuales cm
     WHERE cm.id = e.cuenta_mensual_id AND e.cuenta_mensual_id = $1`,
    [cuentaId, diasEjecucion, diasCierre],
  );
  await dataSource.query(
    `UPDATE observaciones o
     SET revisada_en = e.ejecutada_en + interval '1 day'
     FROM ejecuciones_auditoria e
     WHERE e.id = o.ejecucion_id AND o.cuenta_mensual_id = $1 AND o.revisada_en IS NOT NULL`,
    [cuentaId],
  );
}

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });
  try {
    const resultado = await sembrarPanel(app);
    console.log(`Ejercicio ${EJERCICIO_SEED}. Auditores (clave de todos: ${CLAVE_SEED}):`);
    for (const a of resultado.auditores) console.log(`  AUDITOR       ${a.email}`);
    for (const o of resultado.organismos) {
      console.log(`${o.nombre} (id ${o.organismoId}):`);
      for (const m of o.meses) {
        console.log(`  mes ${m.mes} (cuenta ${m.cuentaId}): ${m.accion}`);
      }
    }
    console.log(
      'Ingrese como juez (seed.juez@siada.dev) o como administrador para ver el panel de seguimiento.',
    );
  } finally {
    await app.close();
  }
}

//solo corre al ejecutarlo directamente (node dist/cli/seed-panel.js), no al importarlo desde los tests
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch((error) => {
    if (error instanceof ZodError) {
      console.error('Datos inválidos:');
      for (const issue of error.issues) {
        console.error(`- ${issue.path.join('.')}: ${issue.message}`);
      }
    } else {
      console.error(error instanceof Error ? error.message : error);
    }
    process.exit(1);
  });
}
