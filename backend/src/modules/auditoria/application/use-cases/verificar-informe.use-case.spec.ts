import { BadRequestException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { ContextoActividadNulo } from '../../../registro-actividad/application/services/contexto-actividad-nulo.js';
import {
  RegistroInformesPort,
  type EmisionInforme,
} from '../ports/out/registro-informes.port.js';
import { VerificarInformeUseCase } from './verificar-informe.use-case.js';

class RegistroEnMemoria extends RegistroInformesPort {
  readonly emisiones = new Map<string, EmisionInforme>();
  reservarNumero(): Promise<number> {
    return Promise.resolve(this.emisiones.size + 1);
  }
  registrar(emision: EmisionInforme): Promise<void> {
    this.emisiones.set(emision.hashSha256, emision);
    return Promise.resolve();
  }
  buscarPorHash(hashSha256: string): Promise<EmisionInforme | null> {
    return Promise.resolve(this.emisiones.get(hashSha256) ?? null);
  }
}

const pdf = (contenido: string) => Buffer.from(`%PDF-1.3\n${contenido}`);
const huella = (b: Buffer) => createHash('sha256').update(b).digest('hex');

describe('VerificarInformeUseCase', () => {
  let registro: RegistroEnMemoria;
  let casoDeUso: VerificarInformeUseCase;

  beforeEach(() => {
    registro = new RegistroEnMemoria();
    casoDeUso = new VerificarInformeUseCase(
      registro,
      new ContextoActividadNulo(),
    );
  });

  const emitir = async (archivo: Buffer) =>
    registro.registrar({
      id: 5,
      hashSha256: huella(archivo),
      cuentaMensualId: 7,
      organismoNombre: 'Pirané',
      ejercicioFiscal: 2026,
      mes: 3,
      estadoFinal: 'AUDITADA',
      emitidoPorId: 3,
      emitidoPorNombre: 'Ana Auditora',
      emitidoEn: new Date('2026-11-23T20:00:00Z'),
      versionPlantilla: '1',
      tamanoBytes: archivo.length,
    });

  it('un PDF emitido por SIADA es original y trae los datos de la emisión', async () => {
    const archivo = pdf('total: 1000');
    await emitir(archivo);

    const resultado = await casoDeUso.execute(archivo);

    expect(resultado).toMatchObject({
      original: true,
      emision: { id: 5, organismoNombre: 'Pirané', mes: 3 },
    });
  });

  it('cambiar un solo monto del PDF lo deja sin coincidir', async () => {
    await emitir(pdf('total: 1000'));

    expect(await casoDeUso.execute(pdf('total: 9000'))).toEqual({
      original: false,
    });
  });

  it('un PDF que nunca se emitió no coincide', async () => {
    expect(await casoDeUso.execute(pdf('cualquier cosa'))).toEqual({
      original: false,
    });
  });

  it('rechaza lo que no es un PDF', async () => {
    await expect(casoDeUso.execute(Buffer.from('hola'))).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
