/** «Turismo (Ministerio de Turismo)» → «Turismo»: el rubro sin el ministerio, para espacios chicos. */
export function rubroCorto(rubroEtiqueta: string): string {
  return rubroEtiqueta.split(' (')[0] ?? rubroEtiqueta;
}

export const plural = (n: number, uno: string, varios: string): string =>
  `${n} ${n === 1 ? uno : varios}`;
