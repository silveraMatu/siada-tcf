import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { useDescargarInforme } from '../hooks/useDescargarInforme';
import type { FormatoInforme } from '../types/informe.types';

interface BotonesInformeProps {
  cuentaMensualId: number;
  /** Para el nombre accesible de cada botón: «Informe PDF de Municipalidad, Marzo 2026». */
  descripcion: string;
  /** Qué formatos ofrece; el juez de trámite solo puede bajar el PDF (el anexo en Excel es del auditor). */
  formatos?: readonly FormatoInforme[];
}

const FORMATOS: {
  formato: FormatoInforme;
  etiqueta: string;
  icono: typeof FileText;
}[] = [
  { formato: 'pdf', etiqueta: 'Informe PDF', icono: FileText },
  { formato: 'excel', etiqueta: 'Anexo Excel', icono: FileSpreadsheet },
];

/**
 * Descarga del informe de una auditoría cerrada: el PDF oficial (verificable) y el anexo de datos en Excel. Solo se
 * muestra cuando la auditoría está cerrada; el servidor igual responde 409 si no lo está.
 */
export function BotonesInforme({
  cuentaMensualId,
  descripcion,
  formatos = ['pdf', 'excel'],
}: BotonesInformeProps) {
  const descargar = useDescargarInforme(cuentaMensualId);

  return (
    <div className="flex flex-wrap gap-2">
      {FORMATOS.filter(({ formato }) => formatos.includes(formato)).map(
        ({ formato, etiqueta, icono: Icono }) => {
        const bajando = descargar.isPending && descargar.variables === formato;
        return (
          <Button
            key={formato}
            type="button"
            variant="outline"
            size="sm"
            disabled={descargar.isPending}
            aria-label={`${etiqueta} de ${descripcion}`}
            onClick={() => descargar.mutate(formato)}
          >
            {bajando ? <Loader2 className="animate-spin" /> : <Icono />}
            {bajando ? 'Generando…' : etiqueta}
          </Button>
        );
        },
      )}
    </div>
  );
}
