from features.agent.traza import (
    paso_en_curso,
    paso_fallido,
    paso_publico,
    sanear_motivo,
    sanear_texto,
)

QUERY = "SELECT mes, COUNT(*) FROM cuentas_mensuales GROUP BY mes"


def test_sanear_motivo_sigue_igual_para_las_consultas():
    assert sanear_motivo("total de depósitos de febrero", []) == "Total de depósitos de febrero"
    assert sanear_motivo("SELECT x FROM y", ["el libro banco"]) == "Consultando el libro banco"


def test_sanear_texto_usa_el_alternativo_si_viene_algo_tecnico():
    assert sanear_texto("Gasto por mes", "Otro", 50) == "Gasto por mes"
    assert sanear_texto("columna_con_guion", "Otro", 50) == "Otro"
    assert sanear_texto(123, "Otro", 50) == "Otro"


def test_el_paso_de_un_grafico_se_describe_como_tal():
    paso = paso_en_curso("t1", {"motivo": "SELECT 1", "query": QUERY}, grafico=True)

    assert paso["descripcion"].startswith("Armando un gráfico con")
    assert paso["estado"] == "en_curso"
    assert paso["accion"] == "consulta_datos"


def test_el_resultado_de_un_grafico_habla_de_datos_no_de_registros():
    artefacto = {"estado": "completado", "cantidad_registros": 5, "duracion_ms": 10, "parcial": False}
    paso = paso_publico("t1", {"motivo": "Gasto por mes", "query": QUERY}, artefacto, grafico=True)
    assert paso["resultado"] == "Armé el gráfico con 5 datos"

    parcial = paso_publico("t1", {}, {**artefacto, "parcial": True}, grafico=True)
    assert parcial["resultado"] == "Armé el gráfico con los primeros 5 datos"

    vacio = paso_publico(
        "t1", {}, {"estado": "sin_resultados", "cantidad_registros": 0}, grafico=True
    )
    assert vacio["resultado"] == "No encontré datos para el gráfico"


def test_un_paso_de_consulta_conserva_su_texto():
    artefacto = {"estado": "completado", "cantidad_registros": 3}
    assert paso_publico("t1", {}, artefacto)["resultado"] == "Encontré 3 registros"


def test_un_grafico_fallido_no_deja_detalles():
    paso = paso_fallido("t1", {"query": QUERY}, grafico=True)
    assert paso["estado"] == "error"
    assert paso["resultado"] == "No pude completar este paso"
