import { Rubro } from '../modules/organismos/domain/enums/rubro.enum.js';
import {
  EJERCICIO_SEED,
  armarRendicion,
  pesos,
  totalEgresos,
  totalIngresos,
  type ErroresSeed,
  type MovimientoSeed,
  type RendicionSeed,
} from './seed-datos.js';

//datos de demostración del panel del juez: varios organismos con auditorías en todos los estados, reincidencias y alertas.
//Puro (sin Nest ni base) para probarlo con el motor de auditoría: cada rendición sale del mismo armado que el seed
//común, así que las reglas dan VERIFICADO salvo los errores que se siembran

//estado en el que queda cada mes después de sembrar
export type EstadoPanel =
  | 'BORRADOR' //libros cargados, sin presentar
  | 'PRESENTADA' //lista para auditar
  | 'EN_AUDITORIA' //el auditor ya la ejecutó y todavía no revisó nada
  | 'CERRADA'; //auditoría revisada y cerrada

export interface MesPanel {
  mes: number;
  estado: EstadoPanel;
  //cuántos días atrás se presentó (las fechas se corren para que el panel muestre plazos y alertas variados)
  presentadaHaceDias?: number;
  //días que tardó el auditor en cerrar, desde la presentación (solo CERRADA)
  diasHastaCierre?: number;
  errores?: ErroresSeed;
  //reglas que el auditor descarta; el resto de los hallazgos los confirma
  descartar?: string[];
  rendicion: RendicionSeed;
}

export interface OrganismoPanel {
  nombre: string;
  rubro: Rubro;
  //posición en `AUDITORES_PANEL`; null deja al organismo sin auditor (dispara una alerta)
  auditor: number | null;
  responsable: { nombre: string; apellido: string; dni: string; email: string };
  meses: MesPanel[];
}

export const AUDITORES_PANEL = [
  {
    nombre: 'Marta',
    apellido: 'Ledesma',
    dni: '5000011',
    email: 'demo.auditora1@siada.dev',
  },
  {
    nombre: 'Gustavo',
    apellido: 'Ramos',
    dni: '5000012',
    email: 'demo.auditor2@siada.dev',
  },
  {
    nombre: 'Paula',
    apellido: 'Ferreyra',
    dni: '5000013',
    email: 'demo.auditora3@siada.dev',
  },
] as const;

//qué regla marca cada error sembrado (cada uno dispara una sola)
export const REGLA_POR_ERROR: Record<keyof ErroresSeed, string> = {
  bancoSaldo: 'V3',
  cajaSaldo: 'V1',
  chequeRaci: 'P1',
  fechaRaciMesAnterior: 'F1',
  sumaMensualRai: 'V7',
};

export const MOTIVO_DESCARTE_PANEL =
  'El responsable aclaró el error de carga y presentó el respaldo.';

export const reglasEsperadas = (errores: ErroresSeed = {}): string[] =>
  Object.keys(errores).map((e) => REGLA_POR_ERROR[e as keyof ErroresSeed]);

//cuánto varía cada mes del ejercicio respecto del típico, por separado para lo que entra y lo que sale: así el gasto y el
//ingreso no son dos líneas paralelas y los gráficos tienen una evolución que contar
const VARIACION_EGRESOS = [1.0, 0.92, 1.12, 1.25, 0.96, 1.05];
const VARIACION_INGRESOS = [1.0, 1.03, 0.97, 1.06, 1.0, 1.1];

//los movimientos de un mes típico, a la escala del organismo y con la variación del mes: tres depósitos y tres egresos
//pagados con cheque
function movimientosDelMes(
  escalaOrganismo: number,
  proveedor: string,
  mes: number,
): MovimientoSeed[] {
  const escala = escalaOrganismo * (VARIACION_INGRESOS[mes - 1] ?? 1);
  const escalaEgresos = escalaOrganismo * (VARIACION_EGRESOS[mes - 1] ?? 1);
  return [
    {
      libro: 0,
      dia: 3,
      concepto: 'Coparticipación provincial',
      deposito: pesos(900_000 * escala),
    },
    {
      libro: 0,
      dia: 7,
      concepto: 'Sueldos del mes',
      retiro: pesos(610_000 * escalaEgresos),
    },
    {
      libro: 0,
      dia: 11,
      concepto: 'Tasa de servicios',
      deposito: pesos(128_700 * escala),
      cajaDebe: pesos(5_400),
    },
    {
      libro: 0,
      dia: 16,
      concepto: proveedor,
      retiro: pesos(214_999.99 * escalaEgresos),
      cajaHaber: pesos(3_100),
    },
    {
      libro: 0,
      dia: 20,
      concepto: 'Servicios contratados',
      retiro: pesos(118_000 * escalaEgresos),
    },
    {
      libro: 0,
      dia: 27,
      concepto: 'Otros ingresos',
      deposito: pesos(22_350 * escala),
    },
  ];
}

interface MesDefinido {
  mes: number;
  estado: EstadoPanel;
  presentadaHaceDias?: number;
  diasHastaCierre?: number;
  errores?: ErroresSeed;
  descartar?: string[];
}

interface OrganismoDefinido {
  nombre: string;
  rubro: Rubro;
  auditor: number | null;
  responsable: OrganismoPanel['responsable'];
  escala: number;
  proveedor: string;
  saldoInicial: number;
  cajaInicial: number;
  meses: MesDefinido[];
}

const caja = (movimientos: MovimientoSeed[]): number =>
  movimientos.reduce(
    (suma, m) => suma + (m.cajaDebe ?? 0) - (m.cajaHaber ?? 0),
    0,
  );

//encadena los meses del ejercicio: el saldo con el que abre cada uno es el que dejó el anterior, y el RACI y el RAI abren
//con lo acumulado hasta ahí
function armarOrganismo(definicion: OrganismoDefinido): OrganismoPanel {
  let saldo = definicion.saldoInicial;
  let cajaSaldo = definicion.cajaInicial;
  let egresos = 0;
  let ingresos = 0;

  const meses = definicion.meses.map((mes): MesPanel => {
    const movimientos = movimientosDelMes(
      definicion.escala,
      definicion.proveedor,
      mes.mes,
    );
    const rendicion = armarRendicion({
      ejercicio: EJERCICIO_SEED,
      mes: mes.mes,
      saldosIniciales: [saldo],
      cajaInicial: cajaSaldo,
      movimientos,
      egresosPrevios: egresos,
      ingresosPrevios: ingresos,
      errores: mes.errores,
    });
    saldo += totalIngresos(movimientos) - totalEgresos(movimientos);
    cajaSaldo += caja(movimientos);
    egresos += totalEgresos(movimientos);
    ingresos += totalIngresos(movimientos);
    return { ...mes, rendicion };
  });

  return {
    nombre: definicion.nombre,
    rubro: definicion.rubro,
    auditor: definicion.auditor,
    responsable: definicion.responsable,
    meses,
  };
}

//cinco organismos de rubros distintos, pensados para que cada gráfico del panel tenga algo que mostrar:
// - Parques: una regla (V3) que se repite tres meses → reincidencia, y otra (F1) que el auditor descarta las tres veces →
//   «se descarta seguido»; el mayor importe en discrepancia y la rendición con hallazgos que se audita en vivo
// - Obras: cheques y saldos de caja mal cargados, y una auditoría que sigue en curso
// - Hospital: casi todo en orden, con un solo hallazgo
// - Escuela: meses limpios y un hallazgo descartado
// - Comunicación: sin auditor y con rendiciones esperando hace semanas (dispara las alertas)
export function organismosDelPanel(): OrganismoPanel[] {
  return [
    armarOrganismo({
      nombre: 'Dirección de Parques y Turismo (demo)',
      rubro: Rubro.TURISMO,
      auditor: 0,
      responsable: {
        nombre: 'Elena',
        apellido: 'Parques',
        dni: '5000021',
        email: 'demo.responsable1@siada.dev',
      },
      escala: 1.4,
      proveedor: 'Mantenimiento de senderos',
      saldoInicial: pesos(2_300_000),
      cajaInicial: pesos(60_000),
      meses: [
        {
          mes: 1,
          estado: 'CERRADA',
          presentadaHaceDias: 120,
          diasHastaCierre: 6,
          errores: {
            bancoSaldo: { libro: 0, indice: 3, diferencia: pesos(8_000) },
          },
        },
        {
          mes: 2,
          estado: 'CERRADA',
          presentadaHaceDias: 95,
          diasHastaCierre: 4,
          errores: {
            bancoSaldo: { libro: 0, indice: 3, diferencia: pesos(12_500) },
            fechaRaciMesAnterior: 1,
          },
          descartar: ['F1'],
        },
        {
          mes: 3,
          estado: 'CERRADA',
          presentadaHaceDias: 70,
          diasHastaCierre: 9,
          errores: {
            bancoSaldo: { libro: 0, indice: 4, diferencia: pesos(15_000) },
            cajaSaldo: { indice: 4, diferencia: pesos(2_500) },
            fechaRaciMesAnterior: 1,
          },
          descartar: ['F1'],
        },
        {
          mes: 4,
          estado: 'CERRADA',
          presentadaHaceDias: 45,
          diasHastaCierre: 3,
          errores: { fechaRaciMesAnterior: 1 },
          descartar: ['F1'],
        },
        //la que se audita en vivo en la demostración: vuelve a fallar V3 (reincidencia) y suma un cheque que no está
        //en el banco
        {
          mes: 5,
          estado: 'PRESENTADA',
          presentadaHaceDias: 12,
          errores: {
            bancoSaldo: { libro: 0, indice: 3, diferencia: pesos(9_000) },
            chequeRaci: 1,
          },
        },
        { mes: 6, estado: 'BORRADOR' },
      ],
    }),
    armarOrganismo({
      nombre: 'Secretaría de Obras y Servicios (demo)',
      rubro: Rubro.PLANIFICACION_OBRAS_SERVICIOS,
      auditor: 1,
      responsable: {
        nombre: 'Raúl',
        apellido: 'Obras',
        dni: '5000022',
        email: 'demo.responsable2@siada.dev',
      },
      escala: 2.2,
      proveedor: 'Provisión de áridos y cemento',
      saldoInicial: pesos(4_100_000),
      cajaInicial: pesos(80_000),
      meses: [
        {
          mes: 1,
          estado: 'CERRADA',
          presentadaHaceDias: 118,
          diasHastaCierre: 8,
          errores: {
            chequeRaci: 1,
            cajaSaldo: { indice: 4, diferencia: pesos(-4_000) },
          },
        },
        {
          mes: 2,
          estado: 'CERRADA',
          presentadaHaceDias: 92,
          diasHastaCierre: 5,
          errores: {
            chequeRaci: 0,
            cajaSaldo: { indice: 4, diferencia: pesos(6_500) },
          },
        },
        {
          mes: 3,
          estado: 'CERRADA',
          presentadaHaceDias: 66,
          diasHastaCierre: 7,
          errores: {
            cajaSaldo: { indice: 4, diferencia: pesos(-1_800) },
            sumaMensualRai: { diferencia: pesos(900) },
          },
        },
        {
          mes: 4,
          estado: 'EN_AUDITORIA',
          presentadaHaceDias: 30,
          errores: {
            bancoSaldo: { libro: 0, indice: 3, diferencia: pesos(5_000) },
          },
        },
        {
          mes: 5,
          estado: 'PRESENTADA',
          presentadaHaceDias: 3,
          errores: { cajaSaldo: { indice: 4, diferencia: pesos(2_200) } },
        },
      ],
    }),
    armarOrganismo({
      nombre: 'Hospital Zonal Norte (demo)',
      rubro: Rubro.DESARROLLO_HUMANO,
      auditor: 2,
      responsable: {
        nombre: 'Silvia',
        apellido: 'Hospital',
        dni: '5000023',
        email: 'demo.responsable3@siada.dev',
      },
      escala: 1.8,
      proveedor: 'Insumos médicos',
      saldoInicial: pesos(3_200_000),
      cajaInicial: pesos(70_000),
      meses: [
        {
          mes: 1,
          estado: 'CERRADA',
          presentadaHaceDias: 115,
          diasHastaCierre: 3,
        },
        {
          mes: 2,
          estado: 'CERRADA',
          presentadaHaceDias: 90,
          diasHastaCierre: 2,
        },
        {
          mes: 3,
          estado: 'CERRADA',
          presentadaHaceDias: 60,
          diasHastaCierre: 4,
          errores: { sumaMensualRai: { diferencia: pesos(3_200) } },
        },
        { mes: 4, estado: 'PRESENTADA', presentadaHaceDias: 5 },
      ],
    }),
    armarOrganismo({
      nombre: 'Escuela Técnica N.° 3 (demo)',
      rubro: Rubro.CULTURA_EDUCACION,
      auditor: 0,
      responsable: {
        nombre: 'Mario',
        apellido: 'Escuela',
        dni: '5000024',
        email: 'demo.responsable4@siada.dev',
      },
      escala: 0.8,
      proveedor: 'Equipamiento de talleres',
      saldoInicial: pesos(900_000),
      cajaInicial: pesos(30_000),
      meses: [
        {
          mes: 1,
          estado: 'CERRADA',
          presentadaHaceDias: 110,
          diasHastaCierre: 5,
        },
        {
          mes: 2,
          estado: 'CERRADA',
          presentadaHaceDias: 85,
          diasHastaCierre: 6,
          errores: { fechaRaciMesAnterior: 0 },
          descartar: ['F1'],
        },
        { mes: 3, estado: 'BORRADOR' },
      ],
    }),
    armarOrganismo({
      nombre: 'Dirección de Comunicación Social (demo)',
      rubro: Rubro.COMUNICACION_SOCIAL,
      auditor: null,
      responsable: {
        nombre: 'Lucía',
        apellido: 'Prensa',
        dni: '5000025',
        email: 'demo.responsable5@siada.dev',
      },
      escala: 0.6,
      proveedor: 'Pauta publicitaria',
      saldoInicial: pesos(600_000),
      cajaInicial: pesos(20_000),
      meses: [
        { mes: 1, estado: 'PRESENTADA', presentadaHaceDias: 25 },
        { mes: 2, estado: 'PRESENTADA', presentadaHaceDias: 9 },
        { mes: 3, estado: 'BORRADOR' },
      ],
    }),
  ];
}
