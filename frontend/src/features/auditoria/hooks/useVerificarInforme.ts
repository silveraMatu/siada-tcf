import { useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';

import { getErrorMessage } from '@/lib/api';
import { verificarInforme } from '../api/informe.api';

/** Sube un PDF para comprobar si es un informe original; el resultado queda en `data`. */
export function useVerificarInforme() {
  return useMutation({
    mutationFn: (archivo: File) => verificarInforme(archivo),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
}
