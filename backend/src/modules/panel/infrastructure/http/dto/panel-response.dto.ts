import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';
import { EstadoCuentaMensual } from '../../../../cuentas/domain/enums/estado-cuenta-mensual.enum.js';
import { LibroOrigen } from '../../../../auditoria/domain/rules/validations.js';

const PersonaSchema = z
  .object({ id: z.number().int(), nombre: z.string(), apellido: z.string() })
  .describe('Solo id, nombre y apellido: nunca DNI ni email');

const EstadoRendicionesSchema = z.object({
  estado: z.enum(EstadoCuentaMensual),
  cantidad: z.number().int(),
});

const HallazgosPorReglaSchema = z.object({
  codigoRegla: z.string().describe('V1…V7, C1…C6, P1…P3, F1'),
  descripcion: z.string(),
  confirmados: z.number().int(),
  descartados: z.number().int(),
});

export const PanelJuezSchema = z.object({
  ejercicioFiscal: z
    .number()
    .int()
    .nullable()
    .describe('null si todavía no hay ninguna rendición'),
  ejerciciosDisponibles: z.array(z.number().int()),
  tarjetas: z.object({
    organismosActivos: z.number().int(),
    organismosSinAuditor: z.number().int(),
    rendiciones: z.number().int(),
    rendicionesCerradas: z.number().int(),
    hallazgosConfirmados: z.number().int(),
    importeEnDiscrepancia: z
      .number()
      .describe(
        'Suma de la diferencia de lo confirmado; varias reglas pueden señalar un mismo error, así que puede sobrecontar',
      ),
  }),
  estadosRendiciones: z.array(EstadoRendicionesSchema),
  organismos: z
    .array(
      z.object({
        organismoId: z.number().int(),
        nombre: z.string(),
        rubro: z.string(),
        rubroEtiqueta: z.string(),
        active: z.boolean(),
        auditor: PersonaSchema.nullable(),
        rendiciones: z.number().int(),
        rendicionesCerradas: z.number().int(),
        hallazgosConfirmados: z.number().int(),
        hallazgosDescartados: z.number().int(),
        importeEnDiscrepancia: z.number(),
      }),
    )
    .describe('Ranking por riesgo: primero el de mayor importe en discrepancia'),
  hallazgosPorRegla: z.array(HallazgosPorReglaSchema),
  productividad: z.array(
    z.object({
      auditor: PersonaSchema,
      organismos: z.number().int(),
      auditoriasCerradas: z.number().int(),
      diasPromedioCierre: z
        .number()
        .nullable()
        .describe('Días entre la presentación y el cierre; null si no cerró ninguna'),
    }),
  ),
  reincidencia: z.array(
    z.object({
      organismoId: z.number().int(),
      organismoNombre: z.string(),
      codigoRegla: z.string(),
      descripcion: z.string(),
      meses: z
        .number()
        .int()
        .describe('En cuántos meses distintos se confirmó la misma regla (siempre 2 o más)'),
    }),
  ),
  alertas: z.array(
    z.object({
      tipo: z.enum(['SIN_AUDITOR', 'SIN_AUDITAR']),
      organismoId: z.number().int(),
      organismoNombre: z.string(),
      cuentaMensualId: z.number().int().nullable(),
      mensaje: z.string(),
    }),
  ),
});

export class PanelJuezResponseDto extends createZodDto(PanelJuezSchema) {}

export const DetalleOrganismoPanelSchema = z.object({
  organismo: z.object({
    id: z.number().int(),
    nombre: z.string(),
    rubro: z.string(),
    rubroEtiqueta: z.string(),
    active: z.boolean(),
    auditor: PersonaSchema.nullable(),
  }),
  ejercicioFiscal: z.number().int().nullable(),
  ejerciciosDisponibles: z.array(z.number().int()),
  resumen: z.object({
    rendiciones: z.number().int(),
    rendicionesCerradas: z.number().int(),
    hallazgosConfirmados: z.number().int(),
    hallazgosDescartados: z.number().int(),
    importeEnDiscrepancia: z.number(),
  }),
  estadosRendiciones: z.array(EstadoRendicionesSchema),
  hallazgosPorRegla: z.array(HallazgosPorReglaSchema),
  hallazgosPorCategoria: z.array(
    z.object({
      clave: z.string(),
      titulo: z.string(),
      confirmados: z.number().int(),
      descartados: z.number().int(),
    }),
  ),
  evolucionMensual: z.array(
    z.object({
      mes: z.number().int(),
      confirmados: z.number().int(),
      importeEnDiscrepancia: z.number(),
    }),
  ),
  hallazgos: z
    .array(
      z.object({
        id: z.number().int(),
        cuentaMensualId: z.number().int(),
        mes: z.number().int(),
        codigoRegla: z.string(),
        descripcionRegla: z.string(),
        libroOrigen: z.enum(LibroOrigen),
        descripcion: z.string(),
        valorInformado: z.number().nullable(),
        valorCalculado: z.number().nullable(),
        diferencia: z.number().nullable(),
        revisadaPor: PersonaSchema.nullable(),
        revisadaEn: z.iso.datetime().nullable(),
      }),
    )
    .describe('Los hallazgos confirmados de las auditorías cerradas. Nunca los movimientos de los libros'),
  rendiciones: z.array(
    z.object({
      cuentaMensualId: z.number().int(),
      mes: z.number().int(),
      estado: z.enum(EstadoCuentaMensual),
      cerrada: z
        .boolean()
        .describe('Si es true se puede bajar el informe PDF de la rendición'),
      cerradaEn: z.iso.datetime().nullable(),
      hallazgosConfirmados: z.number().int(),
      hallazgosDescartados: z.number().int(),
      importeEnDiscrepancia: z.number(),
    }),
  ),
});

export class DetalleOrganismoPanelResponseDto extends createZodDto(
  DetalleOrganismoPanelSchema,
) {}
