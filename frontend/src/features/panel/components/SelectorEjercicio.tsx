import { Button } from '@/components/ui/button';

interface SelectorEjercicioProps {
  ejercicios: readonly number[];
  elegido: number | null;
  onElegir: (ejercicio: number) => void;
}

/** Los mismos botones de ejercicio fiscal de la pantalla del auditor: se muestra siempre, aun con uno solo. */
export function SelectorEjercicio({
  ejercicios,
  elegido,
  onElegir,
}: SelectorEjercicioProps) {
  if (ejercicios.length === 0) return null;
  return (
    <div
      role="group"
      aria-label="Ejercicio fiscal"
      className="flex flex-wrap items-center gap-2"
    >
      <span className="text-sm text-muted-foreground">Ejercicio fiscal</span>
      {ejercicios.map((ejercicio) => (
        <Button
          key={ejercicio}
          type="button"
          size="sm"
          variant={ejercicio === elegido ? 'default' : 'outline'}
          aria-pressed={ejercicio === elegido}
          onClick={() => onElegir(ejercicio)}
        >
          {ejercicio}
        </Button>
      ))}
    </div>
  );
}
