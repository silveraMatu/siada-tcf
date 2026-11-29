import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

interface SeccionPanelProps {
  titulo: string;
  descripcion?: string;
  children: ReactNode;
  className?: string;
}

/** Un bloque del tablero: título, una línea que explica qué se mide y el contenido. */
export function SeccionPanel({
  titulo,
  descripcion,
  children,
  className,
}: SeccionPanelProps) {
  return (
    <section
      aria-label={titulo}
      className={cn('min-w-0 space-y-4 rounded-xl border bg-card p-5 shadow-sm', className)}
    >
      <header className="space-y-1">
        <h2 className="text-base font-semibold tracking-tight">{titulo}</h2>
        {descripcion && (
          <p className="text-sm text-muted-foreground">{descripcion}</p>
        )}
      </header>
      {children}
    </section>
  );
}

/** Lo que se muestra en un bloque sin datos: una frase, no un gráfico vacío. */
export function SinDatos({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-md border border-dashed bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
