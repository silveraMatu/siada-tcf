import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/infrastructure/security/jwt-auth.guard.js';
import { Roles } from '../../../auth/infrastructure/security/roles.decorator.js';
import { RolesGuard } from '../../../auth/infrastructure/security/roles.guard.js';
import { Rol } from '../../../usuarios/domain/enums/rol.enum.js';
import { ObtenerDetalleOrganismoPanelUseCase } from '../../application/use-cases/obtener-detalle-organismo-panel.use-case.js';
import { ObtenerPanelJuezUseCase } from '../../application/use-cases/obtener-panel-juez.use-case.js';
import {
  PanelOrganismoParamsDto,
  PanelQueryDto,
} from './dto/panel-query.dto.js';
import {
  DetalleOrganismoPanelResponseDto,
  PanelJuezResponseDto,
} from './dto/panel-response.dto.js';

@ApiTags('Panel del juez')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Falta el token o no es válido' })
@ApiForbiddenResponse({ description: 'Requiere el rol JUEZ_TRAMITE o ADMIN' })
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.JUEZ_TRAMITE, Rol.ADMIN)
@Controller('panel/juez')
export class PanelController {
  constructor(
    private readonly obtenerPanel: ObtenerPanelJuezUseCase,
    private readonly obtenerDetalle: ObtenerDetalleOrganismoPanelUseCase,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Tablero de seguimiento de todos los organismos',
    description:
      'Estado de las rendiciones, ranking de organismos por importe en discrepancia, hallazgos por regla, productividad de los auditores, reincidencia y alertas, para un ejercicio fiscal. Cuenta solo la última ejecución de cada rendición y los hallazgos de las auditorías cerradas. Son agregados: no trae los libros.',
  })
  @ApiResponse({ status: 200, type: PanelJuezResponseDto })
  obtener(@Query() { ejercicioFiscal }: PanelQueryDto) {
    return this.obtenerPanel.execute(ejercicioFiscal);
  }

  @Get('organismos/:organismoId')
  @ApiOperation({
    summary: 'Detalle de un organismo para el juez',
    description:
      'Hallazgos confirmados (regla, importes y quién los revisó), evolución por mes y rendiciones del ejercicio, con las que ya se pueden bajar como informe PDF (`GET /auditoria/cuentas-mensuales/:id/informe/pdf`). No incluye los libros.',
  })
  @ApiResponse({ status: 200, type: DetalleOrganismoPanelResponseDto })
  @ApiNotFoundResponse({ description: 'El organismo no existe' })
  detalle(
    @Param() { organismoId }: PanelOrganismoParamsDto,
    @Query() { ejercicioFiscal }: PanelQueryDto,
  ) {
    return this.obtenerDetalle.execute(organismoId, ejercicioFiscal);
  }
}
