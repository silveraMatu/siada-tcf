import { formatearMonto, periodo } from './formato-informe.js';
import type { InformeAuditoria } from './informe-auditoria.domain.js';

//Los textos del informe están escritos de antemano: lo único que cambia de un informe a otro son las cantidades
//y los importes. Nada se redacta con un modelo. Subir VERSION_PLANTILLA al cambiar cualquier texto o la estructura.
export const VERSION_PLANTILLA = '1';

const plural = (n: number, uno: string, varios: string) =>
  n === 1 ? uno : varios;

export function tituloResultado(informe: InformeAuditoria): string {
  return informe.estadoFinal === 'AUDITADA'
    ? 'Auditoría cerrada sin observaciones confirmadas'
    : 'Auditoría cerrada con observaciones confirmadas';
}

//los párrafos del resumen ejecutivo
export function resumenEjecutivo(informe: InformeAuditoria): string[] {
  const { confirmadas, descartadas, diferenciaConfirmadas } = informe.resumen;
  const rendicion = `la rendición de ${informe.organismo.nombre} correspondiente a ${periodo(informe.mes, informe.ejercicioFiscal)}`;

  const alcance = `Se auditó ${rendicion} con la versión ${informe.versionReglas} de las reglas de validación de SIADA. Cada observación que detectaron las reglas fue revisada por el auditor, que la confirmó o la descartó.`;

  const resultado =
    confirmadas === 0
      ? `El auditor no confirmó ninguna observación${
          descartadas === 0
            ? ': las reglas no detectaron diferencias.'
            : ` y descartó ${descartadas} ${plural(descartadas, 'observación detectada', 'observaciones detectadas')} por las razones que se detallan más adelante.`
        }`
      : `El auditor confirmó ${confirmadas} ${plural(confirmadas, 'observación', 'observaciones')}, que suman ${formatearMonto(diferenciaConfirmadas)} en diferencias, y descartó ${descartadas}.`;

  const aclaracion =
    confirmadas === 0
      ? null
      : 'El importe es la suma de las diferencias de las observaciones confirmadas; no descuenta los casos en que varias reglas señalan un mismo error de fondo.';

  return [alcance, resultado, ...(aclaracion ? [aclaracion] : [])];
}

export const TEXTO_SIN_CONFIRMADAS =
  'No hay observaciones confirmadas en esta auditoría.';
export const TEXTO_SIN_DESCARTADAS =
  'No hay observaciones descartadas en esta auditoría.';

export function leyendaVerificacion(numero: number): string {
  return `Informe N.º ${numero}, emitido por SIADA. Para comprobar que este documento no fue alterado, súbalo en la sección «Verificar informe» de SIADA.`;
}

export const AVISO_ANEXO =
  'Anexo de datos del informe. No es un documento oficial: el informe verificable es el PDF.';
