import { keepPreviousData, useQuery } from '@tanstack/react-query';

import {
  obtenerDetalleOrganismoPanel,
  obtenerPanelJuez,
} from '../api/panel.api';
import { panelKeys } from './panel.keys';

/** Al cambiar de ejercicio se sigue mostrando el anterior hasta que llega el nuevo: el tablero no parpadea. */
export function usePanelJuez(ejercicioFiscal?: number) {
  return useQuery({
    queryKey: panelKeys.juez(ejercicioFiscal),
    queryFn: () => obtenerPanelJuez(ejercicioFiscal),
    placeholderData: keepPreviousData,
  });
}

export function useDetalleOrganismoPanel(
  organismoId: number,
  ejercicioFiscal?: number,
) {
  return useQuery({
    queryKey: panelKeys.organismo(organismoId, ejercicioFiscal),
    queryFn: () => obtenerDetalleOrganismoPanel(organismoId, ejercicioFiscal),
    placeholderData: keepPreviousData,
    enabled: Number.isInteger(organismoId) && organismoId > 0,
  });
}
