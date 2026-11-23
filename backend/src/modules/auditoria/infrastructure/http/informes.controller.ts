import {
  BadRequestException,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '../../../auth/infrastructure/security/jwt-auth.guard.js';
import { Roles } from '../../../auth/infrastructure/security/roles.decorator.js';
import { RolesGuard } from '../../../auth/infrastructure/security/roles.guard.js';
import { AccionActividad } from '../../../registro-actividad/domain/enums/accion-actividad.enum.js';
import { Registrar } from '../../../registro-actividad/infrastructure/http/registrar.decorator.js';
import { Rol } from '../../../usuarios/domain/enums/rol.enum.js';
import { VerificarInformeUseCase } from '../../application/use-cases/verificar-informe.use-case.js';
import { VerificacionInformeResponseDto } from './dto/verificacion-informe-response.dto.js';

//un informe pesa unos cientos de KB: el tope evita que alguien suba cualquier cosa grande
//lo único que se usa del archivo que entrega multer
interface ArchivoSubido {
  buffer: Buffer;
}

export const TAMANO_MAXIMO_INFORME_BYTES = 10 * 1024 * 1024;

@ApiTags('Auditoría')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Falta el token o no es válido' })
@ApiForbiddenResponse({
  description: 'Requiere el rol ADMIN, AUDITOR o JUEZ_TRAMITE',
})
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.AUDITOR, Rol.JUEZ_TRAMITE)
@Controller('auditoria/informes')
export class InformesController {
  constructor(private readonly verificarInforme: VerificarInformeUseCase) {}

  @Post('verificar')
  @Registrar(AccionActividad.INFORME_VERIFICADO)
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('archivo', {
      limits: { fileSize: TAMANO_MAXIMO_INFORME_BYTES, files: 1 },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { archivo: { type: 'string', format: 'binary' } },
      required: ['archivo'],
    },
  })
  @ApiOperation({
    summary: 'Verificar que un PDF es un informe emitido por SIADA',
    description:
      'Calcula la huella del archivo y la busca entre las de los informes emitidos. Si coincide, devuelve los datos básicos de la emisión; si no, `original: false`, sin distinguir la causa (otro documento, un monto cambiado o un archivo vuelto a guardar). Nunca devuelve los hallazgos.',
  })
  @ApiResponse({ status: 200, type: VerificacionInformeResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Falta el archivo, no es un PDF o es demasiado grande',
  })
  async verificar(
    @UploadedFile() archivo: ArchivoSubido | undefined,
  ): Promise<VerificacionInformeResponseDto> {
    if (!archivo) {
      throw new BadRequestException('Falta el archivo (campo «archivo»).');
    }
    const resultado = await this.verificarInforme.execute(archivo.buffer);
    if (!resultado.original) return { original: false };
    const { emision } = resultado;
    return {
      original: true,
      informe: {
        numero: emision.id,
        organismo: emision.organismoNombre,
        ejercicioFiscal: emision.ejercicioFiscal,
        mes: emision.mes,
        estadoFinal: emision.estadoFinal,
        emitidoPor: emision.emitidoPorNombre,
        emitidoEn: emision.emitidoEn.toISOString(),
      },
    };
  }
}
