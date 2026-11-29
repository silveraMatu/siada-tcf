import type {
  FilaHallazgoConfirmado,
  FilaHallazgosOrganismo,
  FilaHallazgosRegla,
  FilaOrganismoPanel,
  FilaProductividad,
  FilaReincidencia,
  FilaRendicionOrganismo,
  RendicionPendiente,
} from '../../../domain/panel.types.js';

//Consultas de solo lectura para el panel del juez. Todas cuentan únicamente la ÚLTIMA ejecución de cada rendición y los
//importes y hallazgos solo de auditorías CERRADAS: lo que está a medio revisar todavía no es un resultado
export abstract class PanelRepositoryPort {
  //ejercicios que tienen al menos una rendición, del más reciente al más viejo; con `organismoId`, solo los de ese organismo
  abstract ejerciciosConRendiciones(organismoId?: number): Promise<number[]>;

  //todos los organismos con sus rendiciones del ejercicio por estado (los que no tienen, en cero)
  abstract resumenOrganismos(ejercicioFiscal: number): Promise<FilaOrganismoPanel[]>;

  abstract hallazgosPorOrganismo(
    ejercicioFiscal: number,
  ): Promise<FilaHallazgosOrganismo[]>;

  //por regla; con `organismoId`, solo los de ese organismo
  abstract hallazgosPorRegla(
    ejercicioFiscal: number,
    organismoId?: number,
  ): Promise<FilaHallazgosRegla[]>;

  //los auditores que llevan organismos o cerraron auditorías en el ejercicio
  abstract productividadAuditores(
    ejercicioFiscal: number,
  ): Promise<FilaProductividad[]>;

  //pares (organismo, regla) con hallazgos confirmados, con la cantidad de meses distintos en que se repitió
  abstract reincidencias(ejercicioFiscal: number): Promise<FilaReincidencia[]>;

  //rendiciones listas para auditar que nadie tomó todavía
  abstract rendicionesSinAuditar(
    ejercicioFiscal: number,
  ): Promise<RendicionPendiente[]>;

  //null si el organismo no existe; `estados` va en cero (el detalle los calcula con las rendiciones)
  abstract buscarOrganismo(
    organismoId: number,
  ): Promise<FilaOrganismoPanel | null>;

  abstract rendicionesDelOrganismo(
    organismoId: number,
    ejercicioFiscal: number,
  ): Promise<FilaRendicionOrganismo[]>;

  abstract hallazgosConfirmados(
    organismoId: number,
    ejercicioFiscal: number,
  ): Promise<FilaHallazgoConfirmado[]>;
}
