import type { EstadoCuentaMensual } from '@/features/cuentas/types';

/** Quién es una persona en el panel: solo nombre, nunca DNI ni email. */
export interface PersonaPanel {
  id: number;
  nombre: string;
  apellido: string;
}

export interface EstadoRendiciones {
  estado: EstadoCuentaMensual;
  cantidad: number;
}

export interface TarjetasPanel {
  organismosActivos: number;
  organismosSinAuditor: number;
  rendiciones: number;
  rendicionesCerradas: number;
  hallazgosConfirmados: number;
  /** Suma de la diferencia de lo confirmado: varias reglas pueden señalar un mismo error, así que puede sobrecontar. */
  importeEnDiscrepancia: number;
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

export interface ProductividadAuditor {
  auditor: PersonaPanel;
  organismos: number;
  auditoriasCerradas: number;
  /** Días entre la presentación y el cierre; null si no cerró ninguna. */
  diasPromedioCierre: number | null;
}

export interface Reincidencia {
  organismoId: number;
  organismoNombre: string;
  codigoRegla: string;
  descripcion: string;
  /** En cuántos meses distintos se confirmó la misma regla (siempre 2 o más). */
  meses: number;
}

export type TipoAlerta = 'SIN_AUDITOR' | 'SIN_AUDITAR';

export interface AlertaPanel {
  tipo: TipoAlerta;
  organismoId: number;
  organismoNombre: string;
  cuentaMensualId: number | null;
  mensaje: string;
}

/** `GET /panel/juez` */
export interface PanelJuez {
  /** Null si todavía no hay ninguna rendición. */
  ejercicioFiscal: number | null;
  ejerciciosDisponibles: number[];
  tarjetas: TarjetasPanel;
  estadosRendiciones: EstadoRendiciones[];
  /** Ranking por riesgo: primero el de mayor importe en discrepancia. */
  organismos: OrganismoRanking[];
  hallazgosPorRegla: HallazgosPorRegla[];
  productividad: ProductividadAuditor[];
  reincidencia: Reincidencia[];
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
  /** Si es true ya se puede bajar el informe PDF. */
  cerrada: boolean;
  cerradaEn: string | null;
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
  libroOrigen: string;
  descripcion: string;
  valorInformado: number | null;
  valorCalculado: number | null;
  diferencia: number | null;
  revisadaPor: PersonaPanel | null;
  revisadaEn: string | null;
}

/** `GET /panel/juez/organismos/:id`: resultados de la auditoría, nunca los libros. */
export interface DetalleOrganismoPanel {
  organismo: {
    id: number;
    nombre: string;
    rubro: string;
    rubroEtiqueta: string;
    active: boolean;
    auditor: PersonaPanel | null;
  };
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
