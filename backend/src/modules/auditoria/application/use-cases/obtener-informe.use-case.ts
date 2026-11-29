import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CuentaMensualRepositoryPort } from '../../../cuentas/application/ports/out/cuenta-mensual-repository.port.js';
import {
  AccesoCuentaService,
  type ActorAcceso,
} from '../../../cuentas/application/services/acceso-cuenta.service.js';
import { EstadoCuentaMensual } from '../../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import { OrganismoRepositoryPort } from '../../../organismos/application/ports/out/organismo-repository.port.js';
import { ContextoActividadPort } from '../../../registro-actividad/application/ports/out/contexto-actividad.port.js';
import { armarInforme } from '../../domain/informe/armar-informe.js';
import { desdeHoraDeBase } from '../../domain/informe/formato-informe.js';
import type {
  EstadoFinalInforme,
  InformeAuditoria,
  LibroInforme,
} from '../../domain/informe/informe-auditoria.domain.js';
import { LibroOrigen } from '../../domain/rules/validations.js';
import {
  DocumentosAuditablesPort,
  type DocumentosAuditables,
} from '../ports/out/documentos-auditables.port.js';
import { EjecucionAuditoriaRepositoryPort } from '../ports/out/ejecucion-auditoria-repository.port.js';
import { MovimientosObservadosPort } from '../ports/out/movimientos-observados.port.js';
import { ObservacionRepositoryPort } from '../ports/out/observacion-repository.port.js';

export const MENSAJE_INFORME_SIN_CIERRE =
  'El informe solo se puede emitir cuando la auditoría de la rendición está cerrada.';

function librosDelInforme(documentos: DocumentosAuditables): LibroInforme[] {
  const libros: LibroInforme[] = [];
  for (const banco of documentos.librosBanco) {
    libros.push({
      libro: LibroOrigen.LIBRO_BANCO,
      numeroCuentaCte: banco.numeroCuentaCte,
      subidoPor: banco.subidoPor ?? null,
      subidoEn: desdeHoraDeBase(banco.fechaCreacion),
      hashContenido: banco.hashContenido ?? null,
    });
  }
  const ie = documentos.ingresosEgresos;
  if (ie) {
    libros.push({
      libro: LibroOrigen.INGRESOS_EGRESOS,
      numeroCuentaCte: ie.numeroCuentaCte,
      subidoPor: ie.subidoPor ?? null,
      subidoEn: desdeHoraDeBase(ie.fechaCreacion),
      hashContenido: ie.hashContenido ?? null,
    });
  }
  for (const [libro, documento] of [
    [LibroOrigen.RACI, documentos.raci],
    [LibroOrigen.RAI, documentos.rai],
  ] as const) {
    if (!documento) continue;
    libros.push({
      libro,
      numeroCuentaCte: null,
      subidoPor: documento.subidoPor ?? null,
      subidoEn: desdeHoraDeBase(documento.fechaCreacion),
      hashContenido: documento.hashContenido ?? null,
    });
  }
  return libros;
}

//reúne lo que dice el informe de una auditoría cerrada; lo usan el PDF y el Excel. Primero el permiso y después el estado:
//un 409 distinto revelaría el estado de la rendición a quien no puede verla
@Injectable()
export class ObtenerInformeUseCase {
  constructor(
    private readonly cuentaMensualRepository: CuentaMensualRepositoryPort,
    private readonly organismoRepository: OrganismoRepositoryPort,
    private readonly ejecucionRepository: EjecucionAuditoriaRepositoryPort,
    private readonly observacionRepository: ObservacionRepositoryPort,
    private readonly documentos: DocumentosAuditablesPort,
    private readonly movimientos: MovimientosObservadosPort,
    private readonly accesoCuenta: AccesoCuentaService,
    private readonly actividad: ContextoActividadPort,
  ) {}

  async execute(
    cuentaMensualId: number,
    actor: ActorAcceso,
  ): Promise<InformeAuditoria> {
    const cuenta =
      await this.cuentaMensualRepository.buscarPorId(cuentaMensualId);
    if (!cuenta) {
      throw new NotFoundException(
        `La Cuenta Mensual con ID ${cuentaMensualId} no existe.`,
      );
    }

    const organismoId =
      await this.cuentaMensualRepository.obtenerOrganismoId(cuentaMensualId);
    if (organismoId !== null) this.actividad.organismo(organismoId);
    //el informe es el resultado de la auditoría, no los libros: lo puede ver también el juez de trámite
    if (!(await this.accesoCuenta.puedeVerResultados(actor, organismoId))) {
      throw new ForbiddenException(
        'La Cuenta Mensual no pertenece a un organismo al que tenga acceso.',
      );
    }

    const cerrada =
      cuenta.estado === EstadoCuentaMensual.AUDITADA ||
      cuenta.estado === EstadoCuentaMensual.CON_OBSERVACIONES;
    const ejecucion = cerrada
      ? await this.ejecucionRepository.buscarUltima(cuentaMensualId)
      : null;
    if (!cerrada || !ejecucion?.estaCerrada() || organismoId === null) {
      throw new ConflictException(MENSAJE_INFORME_SIN_CIERRE);
    }

    const [organismo, ejercicioFiscal, observaciones, documentos] =
      await Promise.all([
        this.organismoRepository.buscarPorId(organismoId),
        this.cuentaMensualRepository.obtenerEjercicioFiscal(cuentaMensualId),
        this.observacionRepository.obtenerPorEjecucion(ejecucion.id!),
        this.documentos.cargar(cuentaMensualId),
      ]);
    if (!organismo || ejercicioFiscal === null) {
      throw new NotFoundException(
        `La Cuenta Mensual con ID ${cuentaMensualId} no tiene organismo o ejercicio.`,
      );
    }

    return armarInforme({
      cuentaMensualId,
      organismo: {
        id: organismoId,
        nombre: organismo.nombre,
        rubro: organismo.rubro,
      },
      ejercicioFiscal,
      mes: cuenta.mes,
      estadoFinal: ejecucion.estadoFinal as EstadoFinalInforme,
      presentadaPor: cuenta.presentadaPor ?? null,
      presentadaEn: cuenta.presentadaEn ?? null,
      ejecutadaPor: ejecucion.ejecutadaPor,
      ejecutadaEn: ejecucion.ejecutadaEn ?? null,
      cerradaPor: ejecucion.cerradaPor,
      cerradaEn: ejecucion.cerradaEn,
      versionReglas: ejecucion.versionReglas,
      conclusion: ejecucion.conclusion ?? '',
      libros: librosDelInforme(documentos),
      observaciones,
      movimientos: await this.movimientos.cargar(observaciones),
    });
  }
}
