import { api } from '@/lib/api';
import type { DetalleOrganismoPanel, PanelJuez } from '../types';

/**
 * El tablero de seguimiento de todos los organismos (JUEZ_TRAMITE o ADMIN). Sin ejercicio, el servidor usa el
 * más reciente que tenga rendiciones. Son agregados: no trae los libros.
 */
export async function obtenerPanelJuez(
  ejercicioFiscal?: number,
): Promise<PanelJuez> {
  const { data } = await api.get<PanelJuez>('/panel/juez', {
    params: ejercicioFiscal === undefined ? undefined : { ejercicioFiscal },
  });
  return data;
}

/** El detalle de un organismo (JUEZ_TRAMITE o ADMIN); 404 si no existe. */
export async function obtenerDetalleOrganismoPanel(
  organismoId: number,
  ejercicioFiscal?: number,
): Promise<DetalleOrganismoPanel> {
  const { data } = await api.get<DetalleOrganismoPanel>(
    `/panel/juez/organismos/${organismoId}`,
    {
      params: ejercicioFiscal === undefined ? undefined : { ejercicioFiscal },
    },
  );
  return data;
}
