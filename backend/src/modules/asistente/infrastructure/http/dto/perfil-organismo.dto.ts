import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

const ID_MAXIMO = 2147483647;

export const PerfilOrganismoQuerySchema = z.object({
  organismoId: z.coerce
    .number()
    .int()
    .positive('El ID del organismo debe ser válido')
    .max(ID_MAXIMO, 'El ID del organismo está fuera de rango')
    .describe('Organismo del que se pide el perfil'),
});

export class PerfilOrganismoQueryDto extends createZodDto(
  PerfilOrganismoQuerySchema,
) {}

export const ReglaPerfilSchema = z.object({
  codigoRegla: z.string().describe('Código de la regla (V3, C4, P1…)'),
  descripcion: z.string().describe('Nombre legible de la regla'),
  confirmados: z
    .number()
    .describe('Hallazgos confirmados en las auditorías cerradas'),
  descartados: z
    .number()
    .describe('Hallazgos descartados en las auditorías cerradas'),
  meses: z
    .number()
    .describe('Meses distintos en que se confirmaron hallazgos de la regla'),
  senales: z
    .array(z.enum(['REINCIDENTE', 'SUELE_DESCARTARSE']))
    .describe(
      'REINCIDENTE: confirmada en 2 meses distintos o más. SUELE_DESCARTARSE: al menos 3 hallazgos revisados y la mitad o más descartados',
    ),
});

export const PerfilOrganismoSchema = z.object({
  rendicionesCerradas: z
    .number()
    .describe('Rendiciones con la auditoría cerrada de las que sale el perfil'),
  hallazgosConfirmados: z.number().describe('Hallazgos confirmados en total'),
  tendencia: z
    .enum(['MEJORA', 'EMPEORA', 'ESTABLE', 'SIN_DATOS'])
    .describe(
      'Compara los hallazgos confirmados de las dos últimas rendiciones cerradas',
    ),
  reglas: z
    .array(ReglaPerfilSchema)
    .describe('Solo las reglas con hallazgos, las más frecuentes primero'),
});

export class PerfilOrganismoDto extends createZodDto(PerfilOrganismoSchema) {}
