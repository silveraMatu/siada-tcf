"""Arma un gráfico a partir de las filas que devolvió la base.

Todo es puro (sin LLM ni base). El modelo solo elige el tipo, la consulta y qué columnas graficar: las
cifras salen de las filas, nunca de lo que él escriba. Los textos que sí escribe (título y nombres de las
series) se sanean igual que el motivo de un paso.
"""

import math
from datetime import date, datetime
from decimal import Decimal
from typing import Any

from features.agent.models import (
    MAX_CATEGORIAS_GRAFICO,
    MAX_LARGO_CATEGORIA,
    MAX_LARGO_SERIE,
    MAX_LARGO_TITULO,
    MAX_PORCIONES_TORTA,
    MAX_SERIES_GRAFICO,
    Grafico,
    SerieGrafico,
    TipoGrafico,
)
from features.agent.traza import sanear_texto

TIPOS_GRAFICO: tuple[str, ...] = ("barras", "torta", "linea")
TITULO_POR_DEFECTO: str = "Gráfico del organismo"
CATEGORIA_SIN_DATO: str = "Sin dato"


class ErrorGrafico(ValueError):
    """El gráfico pedido no se puede armar; el mensaje le llega al modelo para que corrija el pedido."""


def _indice_columna(columnas: list[str], nombre: str) -> int:
    """Posición de una columna del resultado, sin distinguir mayúsculas."""
    buscada = nombre.strip().lower()
    for i, columna in enumerate(columnas):
        if columna.lower() == buscada:
            return i
    raise ErrorGrafico(
        f"La columna '{nombre}' no está en el resultado de la consulta (columnas: {', '.join(columnas)})"
    )


def _categoria(valor: Any) -> str:
    if valor is None:
        return CATEGORIA_SIN_DATO
    texto = valor.isoformat() if isinstance(valor, (date, datetime)) else str(valor)
    texto = " ".join(texto.split())
    if not texto:
        return CATEGORIA_SIN_DATO
    if len(texto) > MAX_LARGO_CATEGORIA:
        texto = texto[: MAX_LARGO_CATEGORIA - 1].rstrip() + "…"
    return texto


def _numero(valor: Any, columna: str) -> float:
    """Un valor de la base como número; `NULL` cuenta como 0 (una suma sin filas)."""
    if valor is None:
        return 0.0
    if isinstance(valor, bool) or not isinstance(valor, (int, float, Decimal)):
        raise ErrorGrafico(f"La columna '{columna}' no es numérica: graficá una suma, un conteo o un promedio")
    numero = float(valor)
    if not math.isfinite(numero):
        raise ErrorGrafico(f"La columna '{columna}' tiene valores que no son números")
    return round(numero, 2)


def armar_grafico(
    *,
    tipo: str,
    titulo: object,
    columnas: list[str],
    filas: list[list[Any]],
    columna_etiqueta: str,
    columnas_valor: list[str],
    nombres_series: list[str],
    parcial: bool = False,
) -> Grafico:
    """El gráfico con sus categorías y series. `id` queda vacío: lo completa quien conoce la llamada.

    Lanza `ErrorGrafico` si el pedido es inconsistente (tipo, columnas, valores). Sin filas no hay gráfico:
    quien llama debe tratarlo como «sin resultados» antes de llegar acá.
    """
    if tipo not in TIPOS_GRAFICO:
        raise ErrorGrafico(f"El tipo '{tipo}' no existe: usá barras, torta o linea")
    if not 1 <= len(columnas_valor) <= MAX_SERIES_GRAFICO:
        raise ErrorGrafico(f"Un gráfico lleva entre 1 y {MAX_SERIES_GRAFICO} series")
    if len(nombres_series) != len(columnas_valor):
        raise ErrorGrafico("Hace falta un nombre legible por cada columna de valores (nombres_series)")
    if tipo == "torta" and len(columnas_valor) != 1:
        raise ErrorGrafico("Una torta lleva una sola serie")
    if not filas:
        raise ErrorGrafico("La consulta no devolvió filas")
    if len(filas) > MAX_CATEGORIAS_GRAFICO:
        raise ErrorGrafico(f"Hay más de {MAX_CATEGORIAS_GRAFICO} categorías: agrupá los datos (por mes, por regla)")

    indice_etiqueta = _indice_columna(columnas, columna_etiqueta)
    indices_valor = [_indice_columna(columnas, c) for c in columnas_valor]

    categorias = [_categoria(fila[indice_etiqueta]) for fila in filas]
    series = [
        SerieGrafico(
            nombre=sanear_texto(nombre, f"Serie {n + 1}", MAX_LARGO_SERIE),
            valores=[_numero(fila[i], columnas_valor[n]) for fila in filas],
        )
        for n, (nombre, i) in enumerate(zip(nombres_series, indices_valor, strict=True))
    ]

    if tipo == "torta":
        valores = series[0].valores
        if any(v < 0 for v in valores):
            raise ErrorGrafico("Una torta no admite valores negativos: usá barras")
        if len(valores) > MAX_PORCIONES_TORTA:
            raise ErrorGrafico(f"Una torta admite hasta {MAX_PORCIONES_TORTA} porciones: usá barras")

    tipo_valido: TipoGrafico = tipo  # type: ignore[assignment]  # ya validado arriba
    return Grafico(
        id="",
        tipo=tipo_valido,
        titulo=sanear_texto(titulo, TITULO_POR_DEFECTO, MAX_LARGO_TITULO),
        categorias=categorias,
        series=series,
        parcial=parcial,
    )


def resumen_para_el_modelo(grafico: Grafico) -> str:
    """Lo único que vuelve al modelo del gráfico: las cifras reales, para que las comente sin inventarlas."""
    lineas = [
        f"Gráfico de {grafico.tipo} armado y ya visible para el auditor: «{grafico.titulo}», "
        f"{len(grafico.categorias)} categorías."
    ]
    for serie in grafico.series:
        pares = ", ".join(f"{c}={v:g}" for c, v in zip(grafico.categorias, serie.valores, strict=True))
        lineas.append(f"{serie.nombre}: {pares}")
    if grafico.parcial:
        lineas.append("Hubo más filas que las graficadas: aclará que se muestran solo las primeras.")
    lineas.append("No repitas la tabla: comentá lo más importante usando solo estas cifras.")
    return "\n".join(lineas)
