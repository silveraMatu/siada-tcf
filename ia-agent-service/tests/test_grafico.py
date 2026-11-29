from datetime import date
from decimal import Decimal

import pytest

from features.agent.grafico import (
    CATEGORIA_SIN_DATO,
    TITULO_POR_DEFECTO,
    ErrorGrafico,
    armar_grafico,
    resumen_para_el_modelo,
)

COLUMNAS = ["mes", "egresos", "ingresos"]
FILAS = [
    [1, Decimal("100.50"), Decimal("300")],
    [2, Decimal("250"), Decimal("50.25")],
]


def armar(**cambios):
    datos = {
        "tipo": "barras",
        "titulo": "Gasto frente a ingreso",
        "columnas": COLUMNAS,
        "filas": FILAS,
        "columna_etiqueta": "mes",
        "columnas_valor": ["egresos", "ingresos"],
        "nombres_series": ["Egresos", "Ingresos"],
    }
    datos.update(cambios)
    return armar_grafico(**datos)


def test_arma_categorias_y_series_con_las_cifras_de_la_base():
    grafico = armar()

    assert grafico.tipo == "barras"
    assert grafico.titulo == "Gasto frente a ingreso"
    assert grafico.categorias == ["1", "2"]
    assert [s.nombre for s in grafico.series] == ["Egresos", "Ingresos"]
    assert grafico.series[0].valores == [100.5, 250.0]
    assert grafico.series[1].valores == [300.0, 50.25]
    assert grafico.parcial is False


def test_las_columnas_se_buscan_sin_distinguir_mayusculas():
    grafico = armar(columna_etiqueta="MES", columnas_valor=["Egresos", "INGRESOS"])
    assert grafico.series[0].valores == [100.5, 250.0]


def test_orden_y_cantidad_de_filas_se_conservan():
    filas = [[3, 1, 1], [1, 2, 2], [2, 3, 3]]
    grafico = armar(filas=filas)
    assert grafico.categorias == ["3", "1", "2"]


def test_null_cuenta_como_cero_y_la_etiqueta_nula_queda_rotulada():
    grafico = armar(filas=[[None, None, Decimal("5")]])
    assert grafico.categorias == [CATEGORIA_SIN_DATO]
    assert grafico.series[0].valores == [0.0]


def test_las_fechas_se_muestran_en_iso():
    grafico = armar(filas=[[date(2026, 3, 1), 1, 2]])
    assert grafico.categorias == ["2026-03-01"]


def test_las_etiquetas_largas_se_recortan():
    grafico = armar(filas=[["x" * 200, 1, 2]])
    assert len(grafico.categorias[0]) <= 60
    assert grafico.categorias[0].endswith("…")


def test_marca_el_grafico_parcial():
    assert armar(parcial=True).parcial is True


@pytest.mark.parametrize(
    "cambios, texto",
    [
        ({"columna_etiqueta": "inexistente"}, "no está en el resultado"),
        ({"columnas_valor": ["egresos", "nada"]}, "no está en el resultado"),
        ({"tipo": "radar"}, "no existe"),
        ({"columnas_valor": []}, "entre 1 y 3"),
        (
            {
                "columnas_valor": ["egresos", "ingresos", "mes", "egresos"],
                "nombres_series": ["a", "b", "c", "d"],
            },
            "entre 1 y 3",
        ),
        ({"nombres_series": ["Solo uno"]}, "un nombre legible"),
        ({"filas": []}, "no devolvió filas"),
    ],
)
def test_rechaza_pedidos_inconsistentes(cambios, texto):
    with pytest.raises(ErrorGrafico, match=texto):
        armar(**cambios)


def test_rechaza_columnas_no_numericas():
    filas = [[1, "texto", 2]]
    with pytest.raises(ErrorGrafico, match="no es numérica"):
        armar(filas=filas)


def test_rechaza_valores_que_no_son_numeros_finitos():
    with pytest.raises(ErrorGrafico, match="no son números"):
        armar(filas=[[1, float("nan"), 2]])


def test_rechaza_mas_categorias_que_el_tope():
    filas = [[i, 1, 1] for i in range(51)]
    with pytest.raises(ErrorGrafico, match="agrupá"):
        armar(filas=filas)


class TestTorta:
    def torta(self, filas, **cambios):
        return armar(
            tipo="torta",
            columnas=["estado", "cantidad"],
            filas=filas,
            columna_etiqueta="estado",
            columnas_valor=["cantidad"],
            nombres_series=["Rendiciones"],
            **cambios,
        )

    def test_acepta_una_serie_con_valores_positivos(self):
        grafico = self.torta([["CERRADA", 3], ["ABIERTA", 1]])
        assert grafico.tipo == "torta"
        assert grafico.series[0].valores == [3.0, 1.0]

    def test_rechaza_valores_negativos(self):
        with pytest.raises(ErrorGrafico, match="negativos"):
            self.torta([["A", 3], ["B", -1]])

    def test_rechaza_mas_de_una_serie(self):
        with pytest.raises(ErrorGrafico, match="una sola serie"):
            armar(tipo="torta")

    def test_rechaza_demasiadas_porciones(self):
        filas = [[f"E{i}", 1] for i in range(13)]
        with pytest.raises(ErrorGrafico, match="12 porciones"):
            self.torta(filas)


class TestTextosDelModelo:
    """Título y series los escribe el modelo: nada técnico llega al auditor."""

    @pytest.mark.parametrize(
        "titulo",
        [
            "SELECT * FROM usuarios",
            "Total de cuenta_mensual_id",
            "a=1; DROP TABLE x",
            "Mirá https://malo.example",
            "",
            None,
        ],
    )
    def test_un_titulo_tecnico_se_reemplaza(self, titulo):
        assert armar(titulo=titulo).titulo == TITULO_POR_DEFECTO

    def test_el_titulo_largo_se_recorta(self):
        titulo = armar(titulo="palabra " * 60).titulo
        assert len(titulo) <= 121
        assert titulo.endswith("…")

    def test_un_nombre_de_serie_tecnico_se_reemplaza_por_serie_n(self):
        grafico = armar(nombres_series=["egreso_inc_1", "Ingresos"])
        assert [s.nombre for s in grafico.series] == ["Serie 1", "Ingresos"]


def test_el_resumen_para_el_modelo_trae_las_cifras_reales_y_ningun_sql():
    resumen = resumen_para_el_modelo(armar(parcial=True))

    assert "100.5" in resumen and "250" in resumen
    assert "Egresos" in resumen
    assert "solo las primeras" in resumen
    assert "select" not in resumen.lower()
