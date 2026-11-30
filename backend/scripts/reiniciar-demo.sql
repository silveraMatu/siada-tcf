-- Reinicia la rendición que se audita en vivo en la demostración: «Dirección de Parques y Turismo (demo)», mayo 2026.
-- Borra su ejecución de auditoría (las observaciones caen en cascada) y la deja otra vez «lista para auditar», así se puede
-- repetir la demo sin reconstruir la base. El perfil del organismo vuelve a su estado de antes, porque se calcula de las
-- auditorías cerradas. Solo toca esa rendición: la bitácora y los informes ya emitidos se conservan (son de solo inserción).
--
-- Requiere los datos de `npm run seed:panel`. Idempotente.
--
-- Uso (desde backend/, con las variables POSTGRES_* del .env):
--   docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" < scripts/reiniciar-demo.sql

BEGIN;

DELETE FROM ejecuciones_auditoria WHERE cuenta_mensual_id IN (
  SELECT cm.id FROM cuentas_mensuales cm
  JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
  JOIN organismos o ON o.id = ca.organismo_id
  WHERE o.nombre LIKE 'Dirección de Parques%' AND ca.ejercicio_fiscal = 2026 AND cm.mes = 5);

UPDATE cuentas_mensuales SET estado = 'LISTO_PARA_AUDITAR' WHERE id IN (
  SELECT cm.id FROM cuentas_mensuales cm
  JOIN cuentas_anuales ca ON ca.id = cm.cuenta_anual_id
  JOIN organismos o ON o.id = ca.organismo_id
  WHERE o.nombre LIKE 'Dirección de Parques%' AND ca.ejercicio_fiscal = 2026 AND cm.mes = 5);

COMMIT;
