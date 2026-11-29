import { Module } from '@nestjs/common';
import { PanelRepositoryPort } from './application/ports/out/panel-repository.port.js';
import { ObtenerDetalleOrganismoPanelUseCase } from './application/use-cases/obtener-detalle-organismo-panel.use-case.js';
import { ObtenerPanelJuezUseCase } from './application/use-cases/obtener-panel-juez.use-case.js';
import { TypeOrmPanelRepositoryAdapter } from './infrastructure/adapters/driven/persistence/typeorm-panel.repository.js';
import { PanelController } from './infrastructure/http/panel.controller.js';

@Module({
  controllers: [PanelController],
  providers: [
    ObtenerPanelJuezUseCase,
    ObtenerDetalleOrganismoPanelUseCase,
    { provide: PanelRepositoryPort, useClass: TypeOrmPanelRepositoryAdapter },
  ],
})
export class PanelModule {}
