import type {
  FilaPerfilCierre,
  FilaPerfilRegla,
} from '../../../domain/perfil-organismo.js';

//Consultas de solo lectura para el perfil de un organismo. Cuentan únicamente la ÚLTIMA ejecución de cada rendición y solo
//las auditorías CERRADAS (lo que está a medio revisar todavía no es historial), de todos los ejercicios del organismo
export abstract class PerfilOrganismoRepositoryPort {
  //hallazgos confirmados y descartados por regla, y en cuántos meses distintos se confirmó
  abstract reglas(organismoId: number): Promise<FilaPerfilRegla[]>;

  //una fila por rendición con la auditoría cerrada, con sus hallazgos confirmados
  abstract cierres(organismoId: number): Promise<FilaPerfilCierre[]>;
}
