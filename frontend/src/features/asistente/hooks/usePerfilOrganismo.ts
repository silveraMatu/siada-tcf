import { useQuery } from '@tanstack/react-query';

import { obtenerPerfilOrganismo } from '../api/asistente.api';

/** El perfil no es imprescindible para chatear: si falla, el chat sigue sin la tarjeta (sin reintentos ruidosos). */
export function usePerfilOrganismo(organismoId?: number) {
  return useQuery({
    queryKey: ['asistente', 'perfil', organismoId],
    queryFn: () => obtenerPerfilOrganismo(organismoId as number),
    enabled: organismoId !== undefined,
    retry: false,
  });
}
