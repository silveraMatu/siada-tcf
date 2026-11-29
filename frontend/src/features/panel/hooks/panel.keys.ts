export const panelKeys = {
  all: ['panel'] as const,
  juez: (ejercicioFiscal?: number) =>
    ['panel', 'juez', ejercicioFiscal ?? 'reciente'] as const,
  organismo: (organismoId: number, ejercicioFiscal?: number) =>
    ['panel', 'organismo', organismoId, ejercicioFiscal ?? 'reciente'] as const,
};
