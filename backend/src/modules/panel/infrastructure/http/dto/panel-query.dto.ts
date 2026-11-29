import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const PanelQuerySchema = z.object({
  ejercicioFiscal: z.coerce
    .number()
    .int()
    .min(2000, 'El ejercicio fiscal debe ser válido')
    .max(2100, 'El ejercicio fiscal debe ser válido')
    .optional()
    .describe(
      'Si falta, se usa el ejercicio más reciente que tenga rendiciones',
    ),
});

export class PanelQueryDto extends createZodDto(PanelQuerySchema) {}

export const PanelOrganismoParamsSchema = z.object({
  organismoId: z.coerce
    .number()
    .int()
    .positive('El ID del organismo debe ser válido')
    .max(2147483647, 'El ID del organismo está fuera de rango'),
});

export class PanelOrganismoParamsDto extends createZodDto(
  PanelOrganismoParamsSchema,
) {}
