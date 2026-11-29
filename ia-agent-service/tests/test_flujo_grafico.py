import asyncio
import json
from decimal import Decimal

from langchain_core.messages import AIMessage

from features.agent import agent as modulo_agent
from features.agent import tools as modulo_tools
from features.agent.models import ConsultaAuditorInput
from features.agent.service import ChatAuditorService

SQL = "SELECT cm.mes AS mes, SUM(t.egreso_inc_1) AS egresos FROM cuentas_mensuales cm GROUP BY cm.mes"


class ModeloFalso:
    """Un modelo que contesta lo que se le indica: primero pide herramientas, después responde."""

    def __init__(self, *respuestas: AIMessage) -> None:
        self._respuestas = iter(respuestas)

    def bind_tools(self, _herramientas):
        return self

    async def ainvoke(self, _mensajes):
        return next(self._respuestas)


def pedir_grafico(**cambios) -> AIMessage:
    argumentos = {
        "tipo": "barras",
        "titulo": "Egresos por mes",
        "motivo": "Egresos de cada mes del libro de ingresos y egresos",
        "query": SQL,
        "columna_etiqueta": "mes",
        "columnas_valor": ["egresos"],
        "nombres_series": ["Egresos"],
        **cambios,
    }
    return AIMessage(
        content="",
        tool_calls=[{"name": "generar_grafico", "args": argumentos, "id": "call_1", "type": "tool_call"}],
    )


def consulta_falsa(filas, truncado=False):
    async def correr(_query, _organismo_id):
        return modulo_tools._Consulta(["mes", "egresos"], filas, truncado, 7)

    return correr


def correr_flujo(monkeypatch, modelo, consulta):
    monkeypatch.setattr(modulo_agent, "get_llm", lambda: modelo)
    monkeypatch.setattr(modulo_tools, "_correr_consulta", consulta)
    entrada = ConsultaAuditorInput(pregunta="Mostrame los egresos por mes", organismo_id=1)

    async def juntar():
        return [e async for e in ChatAuditorService().consultar_en_vivo(entrada)]

    return asyncio.run(juntar())


def test_el_grafico_llega_despues_de_su_paso_y_antes_de_la_respuesta(monkeypatch):
    eventos = correr_flujo(
        monkeypatch,
        ModeloFalso(pedir_grafico(), AIMessage(content="Los egresos de febrero fueron los mayores.")),
        consulta_falsa([[1, Decimal("100.5")], [2, Decimal("250")]]),
    )

    nombres = [e["evento"] for e in eventos]
    assert nombres == ["pensando", "paso", "paso", "grafico", "pensando", "respuesta"]

    en_curso, terminado = eventos[1]["datos"], eventos[2]["datos"]
    assert en_curso["id"] == terminado["id"] == "call_1"
    assert (en_curso["estado"], terminado["estado"]) == ("en_curso", "completado")
    assert terminado["resultado"] == "Armé el gráfico con 2 datos"

    grafico = eventos[3]["datos"]
    assert grafico["id"] == "call_1"  # el mismo id que el paso
    assert grafico["tipo"] == "barras"
    assert grafico["categorias"] == ["1", "2"]
    assert grafico["series"] == [{"nombre": "Egresos", "valores": [100.5, 250.0]}]


def test_el_sql_y_los_nombres_de_tablas_no_salen_en_ningun_evento(monkeypatch):
    eventos = correr_flujo(
        monkeypatch,
        ModeloFalso(pedir_grafico(), AIMessage(content="Listo.")),
        consulta_falsa([[1, Decimal("1")]]),
    )

    todo = json.dumps(eventos, ensure_ascii=False).lower()
    for prohibido in ("select", "cuentas_mensuales", "egreso_inc_1", "sum("):
        assert prohibido not in todo


def test_un_pedido_invalido_le_llega_al_modelo_y_no_arma_grafico(monkeypatch):
    eventos = correr_flujo(
        monkeypatch,
        ModeloFalso(
            pedir_grafico(columnas_valor=["no_existe"]),
            AIMessage(content="No pude armar el gráfico."),
        ),
        consulta_falsa([[1, Decimal("1")]]),
    )

    assert "grafico" not in [e["evento"] for e in eventos]
    paso_final = [e["datos"] for e in eventos if e["evento"] == "paso"][-1]
    assert paso_final["estado"] == "error"
    assert paso_final["resultado"] == "No pude completar este paso"


def test_sin_filas_no_hay_grafico_y_el_paso_queda_sin_resultados(monkeypatch):
    eventos = correr_flujo(
        monkeypatch,
        ModeloFalso(pedir_grafico(), AIMessage(content="No hay datos para graficar.")),
        consulta_falsa([]),
    )

    assert "grafico" not in [e["evento"] for e in eventos]
    paso_final = [e["datos"] for e in eventos if e["evento"] == "paso"][-1]
    assert paso_final["estado"] == "sin_resultados"
    assert paso_final["resultado"] == "No encontré datos para el gráfico"


def test_consultar_junta_los_graficos_en_la_salida(monkeypatch):
    modelo = ModeloFalso(pedir_grafico(), AIMessage(content="Listo."))
    monkeypatch.setattr(modulo_agent, "get_llm", lambda: modelo)
    monkeypatch.setattr(modulo_tools, "_correr_consulta", consulta_falsa([[1, Decimal("5")]]))
    entrada = ConsultaAuditorInput(pregunta="Egresos por mes", organismo_id=1)

    salida = asyncio.run(ChatAuditorService().consultar(entrada))

    assert salida.respuesta == "Listo."
    assert len(salida.graficos) == 1
    assert salida.graficos[0].series[0].valores == [5.0]
    assert len(salida.pasos) == 1


def test_una_consulta_comun_no_produce_graficos(monkeypatch):
    consulta = AIMessage(
        content="",
        tool_calls=[
            {
                "name": "ejecutar_consulta_sql",
                "args": {"motivo": "Egresos del mes", "query": SQL},
                "id": "call_9",
                "type": "tool_call",
            }
        ],
    )
    modelo = ModeloFalso(consulta, AIMessage(content="Los egresos fueron 100."))
    monkeypatch.setattr(modulo_agent, "get_llm", lambda: modelo)
    monkeypatch.setattr(modulo_tools, "_correr_consulta", consulta_falsa([[1, Decimal("100")]]))
    entrada = ConsultaAuditorInput(pregunta="Cuánto egresó", organismo_id=1)

    salida = asyncio.run(ChatAuditorService().consultar(entrada))

    assert salida.graficos == []
    assert salida.pasos[0].resultado == "Encontré 1 registro"
