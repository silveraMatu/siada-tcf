import { Injectable } from '@nestjs/common';
import {
  armarPerfil,
  type PerfilOrganismo,
} from '../../domain/perfil-organismo.js';
import { PerfilOrganismoRepositoryPort } from '../ports/out/perfil-organismo-repository.port.js';

//Arma el perfil de un organismo desde su historial. No evalúa permisos: quien lo llama ya comprobó que el actor
//puede ver el organismo
@Injectable()
export class PerfilOrganismoService {
  constructor(private readonly repositorio: PerfilOrganismoRepositoryPort) {}

  async obtener(organismoId: number): Promise<PerfilOrganismo> {
    const [reglas, cierres] = await Promise.all([
      this.repositorio.reglas(organismoId),
      this.repositorio.cierres(organismoId),
    ]);
    return armarPerfil(reglas, cierres);
  }
}
