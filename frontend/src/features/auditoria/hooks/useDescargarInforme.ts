import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { descargarBlob } from '@/features/actividad/lib/descargar';
import { getErrorMessage } from '@/lib/api';
import { descargarInforme } from '../api/informe.api';
import type { FormatoInforme } from '../types/informe.types';

/** Baja el informe (PDF o anexo Excel) de una auditoría cerrada y lo guarda como descarga del navegador. */
export function useDescargarInforme(cuentaMensualId: number) {
  return useMutation({
    mutationFn: (formato: FormatoInforme) =>
      descargarInforme(cuentaMensualId, formato),
    onSuccess: ({ blob, nombre }) => descargarBlob(blob, nombre),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
