import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AccesoCuentaService,
  type ActorAcceso,
} from '../../../cuentas/application/services/acceso-cuenta.service.js';
import { OrganismoRepositoryPort } from '../../../organismos/application/ports/out/organismo-repository.port.js';
import type { PerfilOrganismo } from '../../domain/perfil-organismo.js';
import { PerfilOrganismoService } from '../services/perfil-organismo.service.js';

//lo que el copiloto sabe de un organismo por su historial: la misma información que recibe el modelo, para mostrarla al
//auditor. El permiso va antes que la existencia: un 404 distinto le revelaría a quien no puede verlo qué organismos hay
@Injectable()
export class ObtenerPerfilOrganismoUseCase {
  constructor(
    private readonly accesoCuenta: AccesoCuentaService,
    private readonly organismoRepository: OrganismoRepositoryPort,
    private readonly perfil: PerfilOrganismoService,
  ) {}

  async execute(
    actor: ActorAcceso,
    organismoId: number,
  ): Promise<PerfilOrganismo> {
    if (!(await this.accesoCuenta.puedeLeer(actor, organismoId))) {
      throw new ForbiddenException(
        'El organismo no está entre los que tiene asignados.',
      );
    }
    if (!(await this.organismoRepository.buscarPorId(organismoId))) {
      throw new NotFoundException(
        `El Organismo con ID ${organismoId} no existe.`,
      );
    }
    return this.perfil.obtener(organismoId);
  }
}
