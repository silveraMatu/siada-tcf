import type { EstadoCuentaMensual } from '../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import type { LibroOrigen } from '../../auditoria/domain/rules/validations.js';

//de quién se trata cuando una fila dice «el auditor» o «quién revisó»: lo mínimo para mostrarlo, nunca DNI ni email
export interface PersonaPanel {
  id: number;
  nombre: string;
  apellido: string;
}

export type ConteoEstados = Record<EstadoCuentaMensual, number>;

//un organismo con la cantidad de rendiciones del ejercicio en cada estado
export interface FilaOrganismoPanel {
  organismoId: number;
  nombre: string;
  rubro: string;
  active: boolean;
  auditor: PersonaPanel | null;
  estados: ConteoEstados;
}

//lo confirmado y lo descartado de las auditorías CERRADAS; el importe es la suma de la diferencia de lo confirmado
export interface FilaHallazgosOrganismo {
  organismoId: number;
  confirmados: number;
  descartados: number;
  importe: number;
}

export interface FilaHallazgosRegla {
  codigoRegla: string;
  confirmados: number;
  descartados: number;
}

export interface FilaProductividad {
  auditor: PersonaPanel;
  //organismos activos que lleva hoy
  organismos: number;
  auditoriasCerradas: number;
  //días entre que se presentó la rendición y se cerró su auditoría; null si no cerró ninguna
  diasPromedioCierre: number | null;
}

//una regla confirmada en `meses` meses distintos del ejercicio para un mismo organismo
export interface FilaReincidencia {
  organismoId: number;
  organismoNombre: string;
  codigoRegla: string;
  meses: number;
}

export interface RendicionPendiente {
  cuentaMensualId: number;
  organismoId: number;
  organismoNombre: string;
  mes: number;
  presentadaEn: Date;
}

//una rendición de un organismo con lo que dejó su auditoría cerrada (ceros si todavía no se cerró)
export interface FilaRendicionOrganismo {
  cuentaMensualId: number;
  mes: number;
  estado: EstadoCuentaMensual;
  cerradaEn: Date | null;
  confirmados: number;
  descartados: number;
  importe: number;
}

export interface FilaHallazgoConfirmado {
  id: number;
  cuentaMensualId: number;
  mes: number;
  codigoRegla: string;
  libroOrigen: LibroOrigen;
  descripcion: string;
  valorInformado: number | null;
  valorCalculado: number | null;
  diferencia: number | null;
  revisadaPor: PersonaPanel | null;
  revisadaEn: Date | null;
}

export interface OrganismoPanel {
  id: number;
  nombre: string;
  rubro: string;
  rubroEtiqueta: string;
  active: boolean;
  auditor: PersonaPanel | null;
}

//---- lo que devuelve el panel ----

export interface TarjetasPanel {
  organismosActivos: number;
  organismosSinAuditor: number;
  rendiciones: number;
  rendicionesCerradas: number;
  hallazgosConfirmados: number;
  //suma de la diferencia de los hallazgos confirmados; las reglas pueden señalar un mismo error de fondo, así que
  //puede sobrecontar (igual que en el informe)
  importeEnDiscrepancia: number;
}

export interface EstadoRendiciones {
  estado: EstadoCuentaMensual;
  cantidad: number;
}

export interface OrganismoRanking {
  organismoId: number;
  nombre: string;
  rubro: string;
  rubroEtiqueta: string;
  active: boolean;
  auditor: PersonaPanel | null;
  rendiciones: number;
  rendicionesCerradas: number;
  hallazgosConfirmados: number;
  hallazgosDescartados: number;
  importeEnDiscrepancia: number;
}

export interface HallazgosPorRegla {
  codigoRegla: string;
  descripcion: string;
  confirmados: number;
  descartados: number;
}

export type TipoAlerta = 'SIN_AUDITOR' | 'SIN_AUDITAR';

export interface AlertaPanel {
  tipo: TipoAlerta;
  organismoId: number;
  organismoNombre: string;
  //solo en SIN_AUDITAR
  cuentaMensualId: number | null;
  mensaje: string;
}

export interface ReincidenciaPanel {
  organismoId: number;
  organismoNombre: string;
  codigoRegla: string;
  descripcion: string;
  meses: number;
}

export interface PanelJuez {
  //null si todavía no hay ninguna rendición
  ejercicioFiscal: number | null;
  ejerciciosDisponibles: number[];
  tarjetas: TarjetasPanel;
  estadosRendiciones: EstadoRendiciones[];
  organismos: OrganismoRanking[];
  hallazgosPorRegla: HallazgosPorRegla[];
  productividad: FilaProductividad[];
  reincidencia: ReincidenciaPanel[];
  alertas: AlertaPanel[];
}

export interface HallazgosPorCategoria {
  clave: string;
  titulo: string;
  confirmados: number;
  descartados: number;
}

export interface EvolucionMensual {
  mes: number;
  confirmados: number;
  importeEnDiscrepancia: number;
}

export interface RendicionDelOrganismo {
  cuentaMensualId: number;
  mes: number;
  estado: EstadoCuentaMensual;
  //la auditoría está cerrada: ya se puede bajar el informe
  cerrada: boolean;
  cerradaEn: Date | null;
  hallazgosConfirmados: number;
  hallazgosDescartados: number;
  importeEnDiscrepancia: number;
}

export interface HallazgoDelOrganismo {
  id: number;
  cuentaMensualId: number;
  mes: number;
  codigoRegla: string;
  descripcionRegla: string;
  libroOrigen: LibroOrigen;
  descripcion: string;
  valorInformado: number | null;
  valorCalculado: number | null;
  diferencia: number | null;
  revisadaPor: PersonaPanel | null;
  revisadaEn: Date | null;
}

export interface DetalleOrganismoPanel {
  organismo: OrganismoPanel;
  ejercicioFiscal: number | null;
  ejerciciosDisponibles: number[];
  resumen: {
    rendiciones: number;
    rendicionesCerradas: number;
    hallazgosConfirmados: number;
    hallazgosDescartados: number;
    importeEnDiscrepancia: number;
  };
  estadosRendiciones: EstadoRendiciones[];
  hallazgosPorRegla: HallazgosPorRegla[];
  hallazgosPorCategoria: HallazgosPorCategoria[];
  evolucionMensual: EvolucionMensual[];
  hallazgos: HallazgoDelOrganismo[];
  rendiciones: RendicionDelOrganismo[];
}
