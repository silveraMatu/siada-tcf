export type EstadoPaso =
  | 'en_curso'
  | 'completado'
  | 'sin_resultados'
  | 'error'
  // puede llegar un estado nuevo que aún no conocemos
  | (string & {});

/**
 * Un paso del razonamiento de la IA, contado en lenguaje de negocio: qué buscó, en qué áreas y qué
 * encontró. Nunca trae SQL, tablas, columnas ni filas. Todo es texto plano: se pinta tal cual.
 * Cada paso llega dos veces con el mismo `id`: primero `en_curso` y luego con su estado final.
 */
export interface PasoRazonamiento {
  id: string;
  /** Hoy siempre `consulta_datos`; puede llegar otra que aún no conocemos. */
  accion: string;
  /** Lo que busca el agente, p. ej. «Total de depósitos del libro banco de febrero». */
  descripcion: string;
  /** Áreas consultadas en palabras de negocio, p. ej. «libro banco». */
  fuentes: string[];
  estado: EstadoPaso;
  /** P. ej. «Encontré 3 registros»; null mientras el paso sigue en curso. */
  resultado: string | null;
  /** Null si el paso falló o sigue en curso. */
  cantidadRegistros: number | null;
  duracionMs: number | null;
  /** Había más registros que los que analizó el agente (tope de 50). */
  parcial: boolean;
}

export type TipoGrafico = 'barras' | 'torta' | 'linea';

/**
 * Un gráfico que el auditor pidió. Lo arma el servidor con lo que devolvió la base (el modelo elige el
 * tipo y la consulta, nunca las cifras). Todos los textos son planos: se pintan tal cual, nunca como HTML.
 */
export interface GraficoAsistente {
  /** El mismo id del paso que lo produjo. */
  id: string;
  tipo: TipoGrafico;
  titulo: string;
  categorias: string[];
  /** De 1 a 3 series con un valor por categoría; una torta lleva una sola. */
  series: { nombre: string; valores: number[] }[];
  /** La consulta tenía más datos y el gráfico muestra solo los primeros. */
  parcial: boolean;
}

export interface MensajeChat {
  id: string;
  rol: 'user' | 'assistant';
  /** Las respuestas del asistente pueden traer Markdown. */
  contenido: string;
  pasos?: PasoRazonamiento[];
  graficos?: GraficoAsistente[];
  /** El mensaje del asistente es un aviso de falla o de cancelación, no una respuesta del modelo. */
  esError?: boolean;
}

export interface ConsultaAsistente {
  pregunta: string;
  organismoId?: number;
  cuentaMensualId?: number;
}

export interface RespuestaAsistente {
  respuesta: string;
  /** Null si el auditor no tiene ningún organismo asignado: el texto es un aviso fijo del backend. */
  organismoId: number | null;
  /** Solo los estados finales, en orden; `[]` si el modelo no consultó nada. */
  pasos: PasoRazonamiento[];
  /** Los gráficos pedidos, en orden; `[]` si el auditor no pidió ninguno. */
  graficos: GraficoAsistente[];
}

/** Eventos del stream `POST /asistente/consultas/stream`, ya validados. */
export type EventoAsistente =
  | { tipo: 'pensando'; mensaje: string }
  | { tipo: 'paso'; paso: PasoRazonamiento }
  | { tipo: 'grafico'; grafico: GraficoAsistente }
  | { tipo: 'respuesta'; respuesta: string; organismoId: number | null }
  | { tipo: 'fin' }
  | { tipo: 'error'; mensaje: string };

export type SenalRegla = 'REINCIDENTE' | 'SUELE_DESCARTARSE' | (string & {});

export type TendenciaPerfil =
  'MEJORA' | 'EMPEORA' | 'ESTABLE' | 'SIN_DATOS' | (string & {});

export interface ReglaPerfil {
  codigoRegla: string;
  descripcion: string;
  confirmados: number;
  descartados: number;
  /** Meses distintos en que se confirmaron hallazgos de la regla. */
  meses: number;
  senales: SenalRegla[];
}

/**
 * Lo que el copiloto sabe de un organismo por su historial: conteos y señales calculados por el servidor de las
 * auditorías cerradas. Nunca trae el texto de los motivos de descarte.
 */
export interface PerfilOrganismo {
  rendicionesCerradas: number;
  hallazgosConfirmados: number;
  tendencia: TendenciaPerfil;
  /** Solo las reglas con hallazgos, las más frecuentes primero. */
  reglas: ReglaPerfil[];
}
