import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import asistenteConfig from '../../config/asistente.config.js';
import { CuentasModule } from '../cuentas/cuentas.module.js';
import { OrganismosModule } from '../organismos/organismos.module.js';
import { AsistenteIAPort } from './application/ports/out/asistente-ia.port.js';
import { PerfilOrganismoRepositoryPort } from './application/ports/out/perfil-organismo-repository.port.js';
import { PerfilOrganismoService } from './application/services/perfil-organismo.service.js';
import { ObtenerPerfilOrganismoUseCase } from './application/use-cases/obtener-perfil-organismo.use-case.js';
import { ConsultarAsistenteUseCase } from './application/use-cases/consultar-asistente.use-case.js';
import { HttpAsistenteIAAdapter } from './infrastructure/adapters/driven/ia/http-asistente-ia.adapter.js';
import { TypeOrmPerfilOrganismoRepositoryAdapter } from './infrastructure/adapters/driven/persistence/typeorm-perfil-organismo.repository.js';
import { AsistenteController } from './infrastructure/http/asistente.controller.js';

@Module({
  imports: [
    ConfigModule.forFeature(asistenteConfig),
    OrganismosModule,
    CuentasModule,
  ],
  controllers: [AsistenteController],
  providers: [
    ConsultarAsistenteUseCase,
    ObtenerPerfilOrganismoUseCase,
    PerfilOrganismoService,
    {
      provide: PerfilOrganismoRepositoryPort,
      useClass: TypeOrmPerfilOrganismoRepositoryAdapter,
    },
    { provide: AsistenteIAPort, useClass: HttpAsistenteIAAdapter },
  ],
})
export class AsistenteModule {}
