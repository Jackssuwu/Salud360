-- =====================================================================
-- Migración v2.0.0 -> v2.1.0  |  SC-003: estado «No asistió» en citas
-- Ejecutar una sola vez sobre una base creada con la versión v2.0.0.
-- No borra ni modifica datos: solo amplía los valores permitidos.
-- =====================================================================
BEGIN;

ALTER TABLE cita_medica DROP CONSTRAINT chk_cita_estado;
ALTER TABLE cita_medica ADD CONSTRAINT chk_cita_estado
    CHECK (estado IN ('Agendada', 'Finalizada', 'Cancelada', 'No asistió'));

COMMIT;

-- Reversión (volver a v2.0.0), solo si no existen citas 'No asistió':
-- BEGIN;
-- ALTER TABLE cita_medica DROP CONSTRAINT chk_cita_estado;
-- ALTER TABLE cita_medica ADD CONSTRAINT chk_cita_estado
--     CHECK (estado IN ('Agendada', 'Finalizada', 'Cancelada'));
-- COMMIT;
