/** `Gasto frente a ingreso` → `grafico-gasto-frente-a-ingreso.png`. */
export function nombreDeImagen(titulo: string): string {
  const base = titulo
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  return `grafico-${base || 'asistente'}.png`;
}
