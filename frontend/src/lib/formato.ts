const importe = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const entero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

const unDecimal = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });

/** `$ 1.234,56`: el importe exacto, para tablas y tooltips. */
export function formatearImporte(valor: number): string {
  return importe.format(valor);
}

/** `1.234`: cantidades enteras (hallazgos, rendiciones). */
export function formatearEntero(valor: number): string {
  return entero.format(valor);
}

/**
 * `12,9 mil` / `4,2 M`: ticks de ejes y tarjetas, donde el espacio es poco. Se arma a mano porque `notation: 'compact'`
 * escribe distinto según el navegador («K», «k», «mil»).
 */
export function formatearCompacto(valor: number): string {
  const absoluto = Math.abs(valor);
  if (absoluto >= 1_000_000) return `${unDecimal.format(valor / 1_000_000)} M`;
  if (absoluto >= 1_000) return `${unDecimal.format(valor / 1_000)} mil`;
  return unDecimal.format(valor);
}

const numero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });

/** `1.234,5`: una cifra sin saber si son pesos o cantidades (los gráficos del agente). */
export function formatearNumero(valor: number): string {
  return numero.format(valor);
}
