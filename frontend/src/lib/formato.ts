const importe = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const entero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

const compacto = new Intl.NumberFormat('es-AR', {
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** `$ 1.234,56`: el importe exacto, para tablas y tooltips. */
export function formatearImporte(valor: number): string {
  return importe.format(valor);
}

/** `1.234`: cantidades enteras (hallazgos, rendiciones). */
export function formatearEntero(valor: number): string {
  return entero.format(valor);
}

/** `12,9 mil` / `4,2 M`: ticks de ejes y tarjetas, donde el espacio es poco. */
export function formatearCompacto(valor: number): string {
  return compacto.format(valor);
}

const numero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

/** `1.234,5`: una cifra sin saber si son pesos o cantidades (los gráficos del agente). */
export function formatearNumero(valor: number): string {
  return numero.format(valor);
}
