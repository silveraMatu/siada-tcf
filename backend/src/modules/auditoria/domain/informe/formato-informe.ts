export const MESES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const moneda = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
});

//«$ 1.234,56»; el espacio que mete Intl es no separable y la tipografía del PDF no lo necesita
export function formatearMonto(valor: number): string {
  return moneda.format(valor).replace(/ /g, ' ');
}

//una fecha de libro («2026-03-15») como dd/mm/aaaa, sin pasar por Date para no correrla por la zona horaria
export function formatearFechaLibro(fecha: string | null): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? '');
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : (fecha ?? '—');
}

const momento = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/Argentina/Buenos_Aires',
});

//un instante, en la hora de Argentina: «23/11/2026 17:00»
export function formatearMomento(fecha: Date | null): string {
  return fecha ? momento.format(fecha).replace(',', '') : '—';
}

export function nombreCompleto(
  persona: { nombre: string; apellido: string } | null,
): string {
  return persona ? `${persona.nombre} ${persona.apellido}` : '—';
}

export function periodo(mes: number, ejercicioFiscal: number): string {
  return `${MESES[mes - 1] ?? `Mes ${mes}`} ${ejercicioFiscal}`;
}

//Las columnas `fecha_creacion` de los libros son `timestamp` sin zona: la base guarda la hora UTC y el driver la lee como
//si fuera la hora del servidor. Para que el instante sea el correcto se toman esos componentes como UTC; si el servidor
//ya está en UTC no cambia nada. Las columnas `timestamptz` (presentación, ejecución, cierre) no lo necesitan.
export function desdeHoraDeBase(fecha: Date | null | undefined): Date | null {
  if (!fecha) return null;
  return new Date(
    Date.UTC(
      fecha.getFullYear(),
      fecha.getMonth(),
      fecha.getDate(),
      fecha.getHours(),
      fecha.getMinutes(),
      fecha.getSeconds(),
      fecha.getMilliseconds(),
    ),
  );
}
