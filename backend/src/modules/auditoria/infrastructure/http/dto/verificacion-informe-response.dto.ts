import { createZodDto } from 'nestjs-zod';
import { z } from 'zod';

export const VerificacionInformeResponseSchema = z.object({
  original: z
    .boolean()
    .describe('true si el PDF es exactamente uno de los que emitió SIADA'),
  informe: z
    .object({
      numero: z.number().int(),
      organismo: z.string(),
      ejercicioFiscal: z.number().int(),
      mes: z.number().int(),
      estadoFinal: z.string(),
      emitidoPor: z.string(),
      emitidoEn: z.iso.datetime(),
    })
    .optional()
    .describe('Solo si es original: datos básicos de la emisión'),
});

export class VerificacionInformeResponseDto extends createZodDto(
  VerificacionInformeResponseSchema,
) {}
