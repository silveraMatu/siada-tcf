//una emisión del informe en PDF: se guarda su huella y quién lo emitió, no el archivo
export interface EmisionInforme {
  id: number;
  hashSha256: string;
  cuentaMensualId: number;
  organismoNombre: string;
  ejercicioFiscal: number;
  mes: number;
  estadoFinal: string;
  emitidoPorId: number;
  emitidoPorNombre: string;
  emitidoEn: Date;
  versionPlantilla: string;
  tamanoBytes: number;
}

export abstract class RegistroInformesPort {
  //el N.º con el que saldrá impreso el informe, antes de armarlo (el PDF no puede llevar su propio hash)
  abstract reservarNumero(): Promise<number>;

  abstract registrar(emision: EmisionInforme): Promise<void>;

  abstract buscarPorHash(hashSha256: string): Promise<EmisionInforme | null>;
}
