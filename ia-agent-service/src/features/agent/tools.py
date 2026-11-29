import json
import logging
import time
from dataclasses import dataclass
from typing import Any, Literal

from langchain_core.runnables import RunnableConfig
from langchain_core.tools import BaseTool, tool
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from core.config import settings
from core.database import get_db_session
from features.agent.grafico import ErrorGrafico, armar_grafico, resumen_para_el_modelo
from features.agent.sql_guard import validar_consulta

logger: logging.Logger = logging.getLogger(__name__)

MAX_CARACTERES_RESULTADO: int = 20_000
NOMBRE_HERRAMIENTA_GRAFICO: str = "generar_grafico"


def _mensaje_db(exc: DBAPIError) -> str:
    detalle = " ".join(str(exc.orig if exc.orig is not None else exc).split())
    # Sin el SQL ni los parámetros que agrega SQLAlchemy: solo lo que dijo Postgres.
    detalle = detalle.split(">: ", 1)[-1]
    if "statement timeout" in detalle:
        return f"La consulta superó el tiempo máximo de {settings.SQL_TIMEOUT_SEGUNDOS}s: simplificala"
    return detalle[:300]


def _armar_resultado(
    columnas: list[str], filas: list[list[Any]], truncado: bool
) -> tuple[str, dict[str, Any]]:
    """Lo que ve el modelo: el JSON y esos mismos datos ya reparseados.

    `default=str` deja Decimal, date y datetime como texto sin perder precisión. Si el tope de
    caracteres recorta filas, el resultado informa `truncado` y la cantidad refleja lo que vio el modelo.
    """
    while True:
        contenido = json.dumps(
            {"columnas": columnas, "filas": filas, "truncado": truncado},
            default=str,
            ensure_ascii=False,
        )
        if len(contenido) <= MAX_CARACTERES_RESULTADO or not filas:
            return contenido, json.loads(contenido)
        filas, truncado = filas[: len(filas) // 2], True


def _ms(inicio: float | None) -> int | None:
    return None if inicio is None else round((time.perf_counter() - inicio) * 1000)


def _artefacto(
    estado: str,
    *,
    cantidad_registros: int | None = None,
    duracion_ms: int | None,
    parcial: bool = False,
    grafico: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Lo único que la herramienta le deja a la traza: estado, cantidad y tiempo. Nunca SQL, datos ni errores.

    No viaja al modelo; lo recoge el nodo `ejecutar_tools`, que arma el paso en lenguaje natural. El gráfico
    (herramienta `generar_grafico`) es lo único con datos, y sale como campo aparte, no dentro del paso.
    """
    artefacto: dict[str, Any] = {
        "estado": estado,
        "cantidad_registros": cantidad_registros,
        "duracion_ms": duracion_ms,
        "parcial": parcial,
    }
    if grafico is not None:
        artefacto["grafico"] = grafico
    return artefacto


@dataclass(frozen=True)
class _Consulta:
    columnas: list[str]
    filas: list[list[Any]]
    truncado: bool
    duracion_ms: int | None


class _ConsultaFallida(Exception):
    """La consulta no se pudo correr; `mensaje` es lo que verá el modelo para corregirla."""

    def __init__(self, mensaje: str, duracion_ms: int | None) -> None:
        super().__init__(mensaje)
        self.mensaje = mensaje
        self.duracion_ms = duracion_ms


def _organismo_de(config: RunnableConfig) -> int:
    organismo_id = (config.get("configurable") or {}).get("organismo_id")
    if not isinstance(organismo_id, int):
        # No debería ocurrir: el grafo no vincula la herramienta sin organismo.
        raise RuntimeError("La herramienta SQL se invocó sin organismo_id")
    return organismo_id


async def _correr_consulta(query: str, organismo_id: int) -> _Consulta:
    """Valida y ejecuta un SELECT con las tres defensas (guard, rol de solo lectura y RLS por organismo).

    Lo comparten la consulta y el gráfico: el gráfico no tiene otro camino a la base. Lanza `_ConsultaFallida`.
    """
    sql = query.strip()
    inicio_db: float | None = None  # solo corre si hubo consulta contra la base
    try:
        sql = validar_consulta(query)
        inicio_db = time.perf_counter()
        async with get_db_session(organismo_id) as session:
            # Los ":" se escapan para que un literal como '12:30' no se lea como parámetro.
            resultado = await session.execute(text(sql.replace(":", "\\:")))
            columnas = list(resultado.keys())
            filas = [list(fila) for fila in resultado.fetchall()]
    except ValueError as exc:
        logger.info("SQL rechazado organismo=%s motivo=%s", organismo_id, exc)
        raise _ConsultaFallida(f"ERROR: {exc}", _ms(inicio_db)) from exc
    except DBAPIError as exc:
        if exc.connection_invalidated:
            raise
        mensaje = _mensaje_db(exc)
        logger.info("SQL fallido organismo=%s motivo=%s sql=%s", organismo_id, mensaje, sql)
        raise _ConsultaFallida(f"ERROR: {mensaje}", _ms(inicio_db)) from exc

    duracion_ms = _ms(inicio_db)
    truncado = len(filas) > settings.SQL_MAX_FILAS
    # Solo en el log del servidor (operación): el SQL no sale nunca por la API ni a la bitácora.
    logger.info(
        "SQL ejecutado organismo=%s filas=%s ms=%s sql=%s",
        organismo_id,
        min(len(filas), settings.SQL_MAX_FILAS),
        duracion_ms,
        sql,
    )
    return _Consulta(columnas, filas[: settings.SQL_MAX_FILAS], truncado, duracion_ms)


@tool(response_format="content_and_artifact")
async def ejecutar_consulta_sql(
    motivo: str, query: str, config: RunnableConfig
) -> tuple[str, dict[str, Any]]:
    """Ejecuta una consulta SELECT de PostgreSQL sobre las rendiciones del organismo del auditor.

    Usala para obtener cifras y datos exactos (saldos, depósitos, retiros, estados, observaciones).
    Solo se permite una sentencia SELECT sobre las tablas del esquema; no admite WITH ni comentarios.
    Devuelve JSON con `columnas`, `filas` y `truncado` (true si hubo más filas de las devueltas),
    o un texto que empieza con "ERROR:" si la consulta falló: en ese caso corregila y reintentá.

    Args:
        motivo: frase corta (hasta 150 caracteres), en lenguaje natural y para un auditor contable, que diga qué información buscás y para qué. Sin tablas, columnas, SQL ni símbolos. El auditor la ve como tu razonamiento.
        query: la consulta SELECT en SQL compatible con PostgreSQL.
    """
    # `motivo` no se usa acá: lo toma `ejecutar_tools` de los argumentos de la llamada para armar el paso.
    organismo_id = _organismo_de(config)
    try:
        consulta = await _correr_consulta(query, organismo_id)
    except _ConsultaFallida as exc:
        return exc.mensaje, _artefacto("error", duracion_ms=exc.duracion_ms)

    contenido, datos = _armar_resultado(consulta.columnas, consulta.filas, consulta.truncado)
    cantidad = len(datos["filas"])
    return contenido, _artefacto(
        "completado" if cantidad else "sin_resultados",
        cantidad_registros=cantidad,
        duracion_ms=consulta.duracion_ms,
        parcial=bool(datos["truncado"]),
    )


@tool(response_format="content_and_artifact")
async def generar_grafico(
    tipo: Literal["barras", "torta", "linea"],
    titulo: str,
    motivo: str,
    query: str,
    columna_etiqueta: str,
    columnas_valor: list[str],
    nombres_series: list[str],
    config: RunnableConfig,
) -> tuple[str, dict[str, Any]]:
    """Arma un gráfico para el auditor con el resultado de una consulta SELECT. Usala SOLO si el auditor pidió un gráfico.

    La consulta se ejecuta igual que en ejecutar_consulta_sql y el gráfico se arma con las filas que devuelve:
    no escribas cifras vos. Devuelve un resumen con las cifras reales, o un texto que empieza con "ERROR:" si
    el pedido es inválido: en ese caso corregilo y reintentá.

    Args:
        tipo: barras (comparar valores o varias series por categoría), linea (evolución en el tiempo) o torta (partes de un total, una sola serie y sin negativos).
        titulo: título corto del gráfico, en lenguaje natural (hasta 100 caracteres). Sin tablas, columnas ni símbolos.
        motivo: frase corta (hasta 150 caracteres) que diga qué gráfico armás y para qué, en lenguaje natural. Sin tablas, columnas, SQL ni símbolos.
        query: SELECT de PostgreSQL que devuelve UNA fila por categoría, con la columna de etiqueta y las numéricas, ordenadas (por fecha en las evoluciones) y agrupadas para no superar 50 filas.
        columna_etiqueta: nombre exacto (o alias) de la columna del SELECT que da las categorías (mes, regla, estado).
        columnas_valor: de 1 a 3 nombres de columnas numéricas del SELECT; cada una es una serie.
        nombres_series: un nombre legible por serie, en el mismo orden que columnas_valor, en palabras de negocio (por ejemplo «Egresos»). Sin guiones bajos ni símbolos.
    """
    # `motivo` lo toma `ejecutar_tools` de los argumentos de la llamada, igual que en la otra herramienta.
    organismo_id = _organismo_de(config)
    try:
        consulta = await _correr_consulta(query, organismo_id)
    except _ConsultaFallida as exc:
        return exc.mensaje, _artefacto("error", duracion_ms=exc.duracion_ms)

    if not consulta.filas:
        return (
            "La consulta no devolvió filas, así que no hay gráfico. Decile al auditor que no hay datos.",
            _artefacto("sin_resultados", cantidad_registros=0, duracion_ms=consulta.duracion_ms),
        )
    try:
        grafico = armar_grafico(
            tipo=tipo,
            titulo=titulo,
            columnas=consulta.columnas,
            filas=consulta.filas,
            columna_etiqueta=columna_etiqueta,
            columnas_valor=columnas_valor,
            nombres_series=nombres_series,
            parcial=consulta.truncado,
        )
    except ErrorGrafico as exc:
        logger.info("Gráfico rechazado organismo=%s motivo=%s", organismo_id, exc)
        return f"ERROR: {exc}", _artefacto("error", duracion_ms=consulta.duracion_ms)

    return resumen_para_el_modelo(grafico), _artefacto(
        "completado",
        cantidad_registros=len(grafico.categorias),
        duracion_ms=consulta.duracion_ms,
        parcial=consulta.truncado,
        grafico=grafico.model_dump(),
    )


auditor_tools: list[BaseTool] = [ejecutar_consulta_sql, generar_grafico]
