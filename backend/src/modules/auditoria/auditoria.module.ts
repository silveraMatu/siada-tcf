import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ObservacionEntity } from './infrastructure/entities/observaciones.entity.js';
import { AuditoriaController } from './infrastructure/http/auditoria.controller.js';
import { EjecutarAuditoriaUseCase } from './application/use-cases/ejecutar-auditoria.use-case.js';
import { CerrarAuditoriaUseCase } from './application/use-cases/cerrar-auditoria.use-case.js';
import { RevisarObservacionUseCase } from './application/use-cases/revisar-observacion.use-case.js';
import { ObservacionesController } from './infrastructure/http/observaciones.controller.js';
import { ObtenerEjecucionUseCase } from './application/use-cases/obtener-ejecucion.use-case.js';
import { ListarObservacionesUseCase } from './application/use-cases/listar-observaciones.use-case.js';
import { ObservacionRepositoryPort } from './application/ports/out/observacion-repository.port.js';
import { DocumentosAuditablesPort } from './application/ports/out/documentos-auditables.port.js';
import { EjecucionAuditoriaRepositoryPort } from './application/ports/out/ejecucion-auditoria-repository.port.js';
import { EjecucionAuditoriaEntity } from './infrastructure/entities/ejecucion-auditoria.entity.js';
import { RepositoriosDocumentosAuditablesAdapter } from './infrastructure/adapters/driven/documentos/repositorios-documentos-auditables.adapter.js';
import { TypeOrmEjecucionAuditoriaRepositoryAdapter } from './infrastructure/adapters/driven/persistence/typeorm-ejecucion-auditoria-repository.adapter.js';
import { TypeOrmObservacionRepositoryAdapter } from './infrastructure/adapters/driven/persistence/typeorm-observacion-repository.adapter.js';
import { crearReglasAuditoria } from './domain/engine/reglas-auditoria.js';
import { MotorAuditoriaService } from './domain/engine/motor-auditoria.service.js';
import { IngresosEgresosModule } from '../ingresos-egresos/ingresos-egresos.module.js';
import { LibroBancoModule } from '../libro-banco/libro-banco.module.js';
import { RaciModule } from '../raci/raci.module.js';
import { RaiModule } from '../rai/rai.module.js';
import { CuentasModule } from '../cuentas/cuentas.module.js';
import { OrganismosModule } from '../organismos/organismos.module.js';
import { InformeEmitidoEntity } from './infrastructure/entities/informe-emitido.entity.js';
import { InformesController } from './infrastructure/http/informes.controller.js';
import { ObtenerInformeUseCase } from './application/use-cases/obtener-informe.use-case.js';
import { EmitirInformePdfUseCase } from './application/use-cases/emitir-informe-pdf.use-case.js';
import { GenerarAnexoExcelUseCase } from './application/use-cases/generar-anexo-excel.use-case.js';
import { VerificarInformeUseCase } from './application/use-cases/verificar-informe.use-case.js';
import { MovimientosObservadosPort } from './application/ports/out/movimientos-observados.port.js';
import {
  GeneradorExcelInformePort,
  GeneradorPdfInformePort,
} from './application/ports/out/generador-informe.port.js';
import { RegistroInformesPort } from './application/ports/out/registro-informes.port.js';
import { TypeOrmMovimientosObservadosAdapter } from './infrastructure/adapters/driven/persistence/typeorm-movimientos-observados.adapter.js';
import { TypeOrmRegistroInformesAdapter } from './infrastructure/adapters/driven/persistence/typeorm-registro-informes.adapter.js';
import { InformesEmitidosInicializador } from './infrastructure/adapters/driven/persistence/informes-emitidos.inicializador.js';
import { PdfKitInformeAdapter } from './infrastructure/adapters/driven/informe/pdfkit-informe.adapter.js';
import { ExcelJsInformeAdapter } from './infrastructure/adapters/driven/informe/exceljs-informe.adapter.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ObservacionEntity,
      EjecucionAuditoriaEntity,
      InformeEmitidoEntity,
    ]),
    LibroBancoModule,
    IngresosEgresosModule,
    RaciModule,
    RaiModule,
    CuentasModule,
    OrganismosModule,
  ],
  controllers: [
    AuditoriaController,
    ObservacionesController,
    InformesController,
  ],
  providers: [
    //el motor es dominio puro (sin decoradores): se arma acá con las reglas disponibles
    {
      provide: MotorAuditoriaService,
      //el orden de las reglas es el de la respuesta
      useFactory: () => new MotorAuditoriaService(crearReglasAuditoria()),
    },
    EjecutarAuditoriaUseCase,
    ObtenerEjecucionUseCase,
    RevisarObservacionUseCase,
    CerrarAuditoriaUseCase,
    ListarObservacionesUseCase,
    ObtenerInformeUseCase,
    EmitirInformePdfUseCase,
    GenerarAnexoExcelUseCase,
    VerificarInformeUseCase,
    InformesEmitidosInicializador,
    { provide: GeneradorPdfInformePort, useClass: PdfKitInformeAdapter },
    { provide: GeneradorExcelInformePort, useClass: ExcelJsInformeAdapter },
    { provide: RegistroInformesPort, useClass: TypeOrmRegistroInformesAdapter },
    {
      provide: MovimientosObservadosPort,
      useClass: TypeOrmMovimientosObservadosAdapter,
    },
    {
      provide: EjecucionAuditoriaRepositoryPort,
      useClass: TypeOrmEjecucionAuditoriaRepositoryAdapter,
    },
    {
      provide: DocumentosAuditablesPort,
      useClass: RepositoriosDocumentosAuditablesAdapter,
    },
    {
      provide: ObservacionRepositoryPort,
      useClass: TypeOrmObservacionRepositoryAdapter,
    },
  ],
})
export class AuditoriaModule {}
