//catálogo cerrado de rubros: el servicio de IA elige su contexto por este código, así que
//cualquier alta o baja debe reflejarse en ia-agent-service (contexto_rubro.py) y en las etiquetas del front
export enum Rubro {
  COMUNICACION_SOCIAL = 'COMUNICACION_SOCIAL',
  COMUNIDAD = 'COMUNIDAD',
  CULTURA_EDUCACION = 'CULTURA_EDUCACION',
  DESARROLLO_HUMANO = 'DESARROLLO_HUMANO',
  ECONOMIA_HACIENDA_FINANZAS = 'ECONOMIA_HACIENDA_FINANZAS',
  GOBIERNO_JUSTICIA_SEGURIDAD_TRABAJO = 'GOBIERNO_JUSTICIA_SEGURIDAD_TRABAJO',
  PLANIFICACION_OBRAS_SERVICIOS = 'PLANIFICACION_OBRAS_SERVICIOS',
  PRODUCCION_AMBIENTE = 'PRODUCCION_AMBIENTE',
  TURISMO = 'TURISMO',
  //secretarías especializadas y cualquier organismo fuera de los demás rubros: instrucciones genéricas
  OTROS = 'OTROS',
}

//el nombre legible de cada rubro, para los documentos que emite el backend (el informe de auditoría); el front tiene
//la misma tabla en `features/organismos/types`
const ETIQUETA_RUBRO: Record<Rubro, string> = {
  [Rubro.COMUNICACION_SOCIAL]:
    'Comunicación Social (Ministerio Jefatura de Gabinete)',
  [Rubro.COMUNIDAD]: 'Comunidad (Ministerio de la Comunidad)',
  [Rubro.CULTURA_EDUCACION]:
    'Cultura y Educación (Ministerio de Cultura y Educación)',
  [Rubro.DESARROLLO_HUMANO]:
    'Desarrollo Humano (Ministerio de Desarrollo Humano)',
  [Rubro.ECONOMIA_HACIENDA_FINANZAS]:
    'Economía, Hacienda y Finanzas (Ministerio de Economía, Hacienda y Finanzas)',
  [Rubro.GOBIERNO_JUSTICIA_SEGURIDAD_TRABAJO]:
    'Gobierno, Justicia, Seguridad y Trabajo (Ministerio de Gobierno, Justicia, Seguridad y Trabajo)',
  [Rubro.PLANIFICACION_OBRAS_SERVICIOS]:
    'Planificación, Inversión, Obras y Servicios Públicos (Ministerio de Planificación, Inversión, Obras y Servicios Públicos)',
  [Rubro.PRODUCCION_AMBIENTE]:
    'Producción y Ambiente (Ministerio de la Producción y Ambiente)',
  [Rubro.TURISMO]: 'Turismo (Ministerio de Turismo)',
  [Rubro.OTROS]: 'Otros (secretarías especializadas y demás organismos)',
};

//si llegara un código que no se conoce se muestra tal cual
export function etiquetaRubro(rubro: string): string {
  return ETIQUETA_RUBRO[rubro as Rubro] ?? rubro;
}
