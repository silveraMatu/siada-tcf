import { CheckCircle2, ShieldAlert, Upload } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';

import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MESES } from '@/features/cuentas/constants';
import { useVerificarInforme } from '../hooks/useVerificarInforme';

const formatoMomento = new Intl.DateTimeFormat('es-AR', {
  dateStyle: 'long',
  timeStyle: 'short',
});

/**
 * Comprueba si un PDF es exactamente uno de los informes que emitió SIADA. Cambiar un monto, o volver a guardar el
 * archivo con otro programa, hace que ya no coincida. Lo usan el auditor, el administrador y el juez de trámite.
 */
export function VerificarInformePage() {
  const [archivo, setArchivo] = useState<File | null>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const verificar = useVerificarInforme();

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (archivo) verificar.mutate(archivo);
  }

  const resultado = verificar.data;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Verificar informe"
        description="Suba el PDF de un informe de auditoría para comprobar que es original, tal como lo emitió SIADA."
      />

      <form
        onSubmit={enviar}
        className="max-w-xl space-y-4 rounded-xl border bg-card p-5"
      >
        <div className="space-y-2">
          <Label htmlFor="archivo-informe">Informe en PDF</Label>
          <Input
            id="archivo-informe"
            ref={entrada}
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              setArchivo(e.target.files?.[0] ?? null);
              verificar.reset();
            }}
          />
        </div>
        <Button type="submit" disabled={!archivo || verificar.isPending}>
          <Upload />
          {verificar.isPending ? 'Verificando…' : 'Verificar'}
        </Button>
      </form>

      {resultado?.original && resultado.informe && (
        <section
          role="status"
          aria-labelledby="resultado-titulo"
          className="max-w-xl space-y-3 rounded-xl border border-success-border bg-success-subtle p-5"
        >
          <h2
            id="resultado-titulo"
            className="flex items-center gap-2 text-lg font-semibold text-success"
          >
            <CheckCircle2 className="size-5" aria-hidden />
            El informe es original
          </h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="text-muted-foreground">Informe N.º</dt>
            <dd>{resultado.informe.numero}</dd>
            <dt className="text-muted-foreground">Organismo</dt>
            <dd>{resultado.informe.organismo}</dd>
            <dt className="text-muted-foreground">Período</dt>
            <dd>
              {MESES[resultado.informe.mes - 1]}{' '}
              {resultado.informe.ejercicioFiscal}
            </dd>
            <dt className="text-muted-foreground">Emitido por</dt>
            <dd>{resultado.informe.emitidoPor}</dd>
            <dt className="text-muted-foreground">Emitido el</dt>
            <dd>
              {formatoMomento.format(new Date(resultado.informe.emitidoEn))}
            </dd>
          </dl>
        </section>
      )}

      {resultado && !resultado.original && (
        <section
          role="alert"
          aria-labelledby="resultado-titulo"
          className="max-w-xl space-y-2 rounded-xl border border-danger-border bg-danger-subtle p-5"
        >
          <h2
            id="resultado-titulo"
            className="flex items-center gap-2 text-lg font-semibold text-danger"
          >
            <ShieldAlert className="size-5" aria-hidden />
            No coincide con ningún informe emitido
          </h2>
          <p className="text-sm">
            Este archivo no es un informe tal como lo emitió SIADA. Puede ser
            otro documento, haber sido modificado (por ejemplo, un monto) o
            haberse vuelto a guardar con otro programa. Pida un informe nuevo al
            auditor.
          </p>
        </section>
      )}
    </div>
  );
}
