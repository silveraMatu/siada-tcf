import { isAxiosError } from 'axios';

import { api } from '@/lib/api';
import type {
  FormatoInforme,
  VerificacionInforme,
} from '../types/informe.types';

export interface ArchivoDescargado {
  blob: Blob;
  nombre: string;
}

/** `attachment; filename="informe-auditoria-x-2026-03.pdf"` → el nombre; si no viene, uno genérico. */
export function nombreDeDescarga(
  contentDisposition: unknown,
  porDefecto: string,
): string {
  if (typeof contentDisposition !== 'string') return porDefecto;
  return /filename="?([^";]+)"?/i.exec(contentDisposition)?.[1] ?? porDefecto;
}

/** Con `responseType: 'blob'` el cuerpo de un error también llega como blob: se lo vuelve a leer para mostrar su mensaje. */
async function reabrirErrorDeBlob(error: unknown): Promise<never> {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      error.response.data = JSON.parse(await error.response.data.text());
    } catch {
      // no era JSON: queda el error de red genérico
    }
  }
  throw error;
}

const RUTAS: Record<FormatoInforme, { ruta: string; porDefecto: string }> = {
  pdf: { ruta: 'informe/pdf', porDefecto: 'informe-auditoria.pdf' },
  excel: { ruta: 'informe/excel', porDefecto: 'anexo-informe.xlsx' },
};

/**
 * Descarga el informe de la auditoría cerrada (PDF oficial o anexo en Excel). Exige ADMIN o el AUDITOR asignado; 409 si
 * la auditoría no está cerrada. Cada PDF que se pide queda registrado en el servidor para poder verificarlo después.
 * Se baja con axios como blob y no con un enlace porque hace falta el header Authorization.
 */
export async function descargarInforme(
  cuentaMensualId: number,
  formato: FormatoInforme,
): Promise<ArchivoDescargado> {
  const { ruta, porDefecto } = RUTAS[formato];
  try {
    const respuesta = await api.get<Blob>(
      `/auditoria/cuentas-mensuales/${cuentaMensualId}/${ruta}`,
      { responseType: 'blob' },
    );
    return {
      blob: respuesta.data,
      nombre: nombreDeDescarga(
        respuesta.headers['content-disposition'],
        porDefecto,
      ),
    };
  } catch (error) {
    return reabrirErrorDeBlob(error);
  }
}

/**
 * Sube un PDF para comprobar si es uno de los informes que emitió SIADA, tal cual salió. Lo pueden usar el auditor, el
 * administrador y el juez de trámite.
 */
export async function verificarInforme(
  archivo: File,
): Promise<VerificacionInforme> {
  const cuerpo = new FormData();
  cuerpo.append('archivo', archivo);
  const { data } = await api.post<VerificacionInforme>(
    '/auditoria/informes/verificar',
    cuerpo,
  );
  return data;
}
