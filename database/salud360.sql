SET client_encoding = 'UTF8';
SET client_min_messages = warning;

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;
SET search_path = public;

-- ---------------------------------------------------------------------
-- 1. Seguridad: roles y usuarios
-- ---------------------------------------------------------------------
CREATE TABLE rol (
    id_rol       SERIAL PRIMARY KEY,
    nombre       VARCHAR(100) NOT NULL UNIQUE,          -- Admin | Medico | Recepcionista
    descripcion  VARCHAR(100),
    estado       BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE persona (
    id_persona  SERIAL PRIMARY KEY,
    cedula      VARCHAR(10)  NOT NULL UNIQUE,
    nombres     VARCHAR(200) NOT NULL,
    apellidos   VARCHAR(200) NOT NULL,
    correo      VARCHAR(100) UNIQUE,                    -- se usa para iniciar sesión
    telefono    VARCHAR(50),
    direccion   VARCHAR(200),
    estado      BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE usuarios (
    id_usuarios  SERIAL PRIMARY KEY,
    usuario      VARCHAR(100) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,                 -- hash bcrypt, nunca texto plano
    descripcion  VARCHAR(200),
    id_persona   INTEGER NOT NULL UNIQUE
                 REFERENCES persona(id_persona) ON UPDATE CASCADE ON DELETE RESTRICT,
    estado       BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE rol_usuario (
    id_rol_usuario  SERIAL PRIMARY KEY,
    id_rol          INTEGER NOT NULL REFERENCES rol(id_rol) ON UPDATE CASCADE ON DELETE RESTRICT,
    id_usuarios     INTEGER NOT NULL REFERENCES usuarios(id_usuarios) ON UPDATE CASCADE ON DELETE CASCADE,
    estado          BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT uq_rol_usuario UNIQUE (id_rol, id_usuarios)
);

-- ---------------------------------------------------------------------
-- 2. Catálogos
-- ---------------------------------------------------------------------
CREATE TABLE especialidad (
    id_especialidad  SERIAL PRIMARY KEY,
    nombre           VARCHAR(200) NOT NULL UNIQUE,
    descripcion      VARCHAR(200),
    estado           BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE diagnostico (
    id_diagnostico  SERIAL PRIMARY KEY,
    codigo          VARCHAR(20) UNIQUE,                 -- código CIE-10
    nombre          VARCHAR(150) NOT NULL,
    detalle         TEXT
);

-- ---------------------------------------------------------------------
-- 3. Actores del sistema
-- ---------------------------------------------------------------------
CREATE TABLE paciente (
    id_paciente       SERIAL PRIMARY KEY,
    id_persona        INTEGER NOT NULL UNIQUE REFERENCES persona(id_persona) ON DELETE CASCADE,
    sexo              CHAR(1) CHECK (sexo IN ('M', 'F')),
    fecha_nacimiento  DATE NOT NULL,
    estado            BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE medico (
    id_medico        SERIAL PRIMARY KEY,
    id_persona       INTEGER NOT NULL UNIQUE
                     REFERENCES persona(id_persona) ON UPDATE CASCADE ON DELETE RESTRICT,
    numero_licencia  VARCHAR(100) NOT NULL UNIQUE,
    estado           BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE recepcionista (
    id_recepcionista  SERIAL PRIMARY KEY,
    id_persona        INTEGER NOT NULL UNIQUE
                      REFERENCES persona(id_persona) ON UPDATE CASCADE ON DELETE RESTRICT,
    estado            BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE medico_especialidad (
    id_medico_especialidad  SERIAL PRIMARY KEY,
    id_medico        INTEGER NOT NULL REFERENCES medico(id_medico) ON UPDATE CASCADE ON DELETE CASCADE,
    id_especialidad  INTEGER NOT NULL REFERENCES especialidad(id_especialidad) ON UPDATE CASCADE ON DELETE RESTRICT,
    estado           BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT uq_medico_especialidad UNIQUE (id_medico, id_especialidad)
);

CREATE TABLE horario_medico (
    id_horario     SERIAL PRIMARY KEY,
    id_medico      INTEGER NOT NULL REFERENCES medico(id_medico) ON DELETE CASCADE,
    dia_semana     INTEGER NOT NULL CHECK (dia_semana BETWEEN 1 AND 7),   -- 1 = lunes (ISODOW)
    hora_inicio    TIME NOT NULL,
    hora_fin       TIME NOT NULL,
    duracion_cita  INTEGER NOT NULL DEFAULT 20 CHECK (duracion_cita > 0),
    activo         BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT chk_horario_orden CHECK (hora_inicio < hora_fin)
);

-- ---------------------------------------------------------------------
-- 4. Citas e historial clínico
-- ---------------------------------------------------------------------
CREATE TABLE cita_medica (
    id_cita          SERIAL PRIMARY KEY,
    id_medico        INTEGER NOT NULL REFERENCES medico(id_medico) ON DELETE RESTRICT,
    id_paciente      INTEGER NOT NULL REFERENCES paciente(id_paciente) ON DELETE RESTRICT,
    id_especialidad  INTEGER REFERENCES especialidad(id_especialidad) ON DELETE SET NULL,
    fecha            DATE NOT NULL,
    hora_inicio      TIME NOT NULL,
    hora_fin         TIME NOT NULL,
    motivo           TEXT,
    estado           VARCHAR(20) NOT NULL DEFAULT 'Agendada',
    observaciones    TEXT,
    creado_en        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_cita_orden  CHECK (hora_inicio < hora_fin),
    CONSTRAINT chk_cita_estado CHECK (estado IN ('Agendada', 'Finalizada', 'Cancelada', 'No asistió'))  -- 'No asistió': SC-003
);

CREATE TABLE historial_paciente (
    id_historial             SERIAL PRIMARY KEY,
    id_paciente              INTEGER NOT NULL REFERENCES paciente(id_paciente) ON DELETE RESTRICT,
    id_medico                INTEGER NOT NULL REFERENCES medico(id_medico) ON DELETE RESTRICT,
    id_especialidad          INTEGER REFERENCES especialidad(id_especialidad) ON DELETE SET NULL,
    id_cita                  INTEGER REFERENCES cita_medica(id_cita) ON DELETE SET NULL,
    fecha_registro           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estatura                 NUMERIC(5,2) CONSTRAINT chk_estatura_metros CHECK (estatura > 0 AND estatura < 3),  -- metros
    peso                     NUMERIC(5,2) CHECK (peso > 0),                         -- kilogramos
    imc                      NUMERIC(6,2) GENERATED ALWAYS AS (peso / (estatura * estatura)) STORED,
    tipo_sangre              VARCHAR(5),
    presion_arterial         VARCHAR(20),
    frecuencia_cardiaca      INTEGER,
    temperatura              NUMERIC(4,1),
    saturacion_o2            INTEGER CHECK (saturacion_o2 BETWEEN 0 AND 100),
    motivo_consulta          TEXT,
    alergias                 TEXT,
    antecedentes_personales  TEXT,
    antecedentes_familiares  TEXT,
    medicamentos_actuales    TEXT,
    examen_fisico            TEXT,
    plan_tratamiento         TEXT,
    detalles                 TEXT
);

CREATE TABLE historial_paciente_diagnostico (
    id_historial    INTEGER NOT NULL REFERENCES historial_paciente(id_historial) ON DELETE CASCADE,
    id_diagnostico  INTEGER NOT NULL REFERENCES diagnostico(id_diagnostico) ON DELETE RESTRICT,
    PRIMARY KEY (id_historial, id_diagnostico)
);

-- Índices de apoyo a las consultas y triggers
CREATE INDEX idx_cita_medico_fecha   ON cita_medica (id_medico, fecha);
CREATE INDEX idx_cita_paciente_fecha ON cita_medica (id_paciente, fecha);
CREATE INDEX idx_cita_especialidad   ON cita_medica (id_especialidad);
CREATE INDEX idx_horario_medico_dia  ON horario_medico (id_medico, dia_semana);
CREATE INDEX idx_historial_paciente  ON historial_paciente (id_paciente);

-- ---------------------------------------------------------------------
-- 5. Datos iniciales (se cargan antes de crear los triggers, igual que
--    hace pg_dump, para conservar las citas históricas de ejemplo)
-- ---------------------------------------------------------------------
INSERT INTO rol (id_rol, nombre, descripcion) VALUES
 (1, 'Admin',         'Administrador total'),
 (2, 'Medico',        'Médico tratante'),
 (3, 'Recepcionista', 'Atención al cliente');

INSERT INTO persona (id_persona, cedula, nombres, apellidos, correo, telefono, direccion) VALUES
 (1,  '0701111111', 'Admin',          'Sistema Central', 'admin@salud360.com',  '0990000001', 'Matriz Clínica'),
 (2,  '0702222222', 'Laura Elena',    'Gómez Paz',       'lgomez@salud360.com', '0990000002', 'Centro'),
 (3,  '0703333333', 'Roberto Carlos', 'Vera Solis',      'rvera@salud360.com',  '0990000003', 'Norte'),
 (4,  '0704444444', 'Diana Patricia', 'Mora León',       'dmora@salud360.com',  '0990000004', 'Sur'),
 (5,  '0705555555', 'Marta Alicia',   'Ruiz Silva',      'mruiz@salud360.com',  '0990000005', 'Centro'),
 (6,  '0706666666', 'Julio Cesar',    'Ponce Rios',      'jponce@salud360.com', '0990000006', 'Oeste'),
 (7,  '0707777777', 'Ana Maria',      'Torres Lima',     'atorres@gmail.com',   '0981111111', 'Barrio Sur'),
 (8,  '0708888888', 'Luis Miguel',    'Cedeño Velez',    'lcedeno@gmail.com',   '0982222222', 'Barrio Norte'),
 (9,  '0709999999', 'Carla Sofia',    'Reyes Pino',      'creyes@gmail.com',    '0983333333', 'Centro Histórico'),
 (10, '0710101010', 'Jorge Luis',     'Borges Pato',     'jborges@gmail.com',   '0984444444', 'Alborada'),
 (11, '0711111111', 'Maria Fernanda', 'Salas Cruz',      'msalas@gmail.com',    '0985555555', 'Sauces'),
 (12, '0712121212', 'Pedro Antonio',  'Castro Miel',     'pcastro@gmail.com',   '0986666666', 'Urdesa'),
 (13, '0713131313', 'Lucia Ines',     'Rojas Soto',      'lrojas@gmail.com',    '0987777777', 'Los Ceibos'),
 (14, '0714141414', 'Mario Alberto',  'Luna Sol',        'mluna@gmail.com',     '0988888888', 'Samanes'),
 (15, '0715151515', 'Elena Beatriz',  'Cruz Mar',        'ecruz@gmail.com',     '0989999999', 'Guasmo');

-- Contraseñas de DEMOSTRACIÓN (hash bcrypt). Cámbielas con
-- `node backend/scripts/cambiar-password.js <correo> <nueva>`.
INSERT INTO usuarios (id_usuarios, usuario, password, descripcion, id_persona) VALUES
 (1, 'admin_central', '$2b$10$bufw.5bMyUvSJ7pU9wflfepiOwR84E2vOLzWopu0jStthB3Y.Vz0q', 'Cuenta admin',     1),
 (2, 'doc_lgomez',    '$2b$10$bufw.5bMyUvSJ7pU9wflfepiOwR84E2vOLzWopu0jStthB3Y.Vz0q', 'Cuenta médica',    2),
 (3, 'doc_rvera',     '$2b$10$bufw.5bMyUvSJ7pU9wflfepiOwR84E2vOLzWopu0jStthB3Y.Vz0q', 'Cuenta médica',    3),
 (4, 'doc_dmora',     '$2b$10$bufw.5bMyUvSJ7pU9wflfepiOwR84E2vOLzWopu0jStthB3Y.Vz0q', 'Cuenta médica',    4),
 (5, 'rec_mruiz',     '$2b$10$bufw.5bMyUvSJ7pU9wflfepiOwR84E2vOLzWopu0jStthB3Y.Vz0q', 'Cuenta recepción', 5),
 (6, 'rec_jponce',    '$2b$10$bufw.5bMyUvSJ7pU9wflfepiOwR84E2vOLzWopu0jStthB3Y.Vz0q', 'Cuenta recepción', 6);

INSERT INTO rol_usuario (id_rol, id_usuarios) VALUES
 (1, 1), (2, 2), (2, 3), (2, 4), (3, 5), (3, 6);

INSERT INTO especialidad (id_especialidad, nombre, descripcion) VALUES
 (1, 'Medicina General', 'Atención médica primaria'),
 (2, 'Pediatría',        'Atención integral de niños'),
 (3, 'Cardiología',      'Enfermedades del corazón'),
 (4, 'Reumatología',     'Enfermedades articulares'),
 (5, 'Ginecología',      'Sistema reproductor femenino');

INSERT INTO diagnostico (id_diagnostico, codigo, nombre, detalle) VALUES
 (1, 'I10X', 'Hipertensión esencial',    'Presión arterial elevada'),
 (2, 'E119', 'Diabetes mellitus tipo 2', 'Sin complicaciones'),
 (3, 'J00X', 'Rinofaringitis aguda',     'Resfriado común'),
 (4, 'M059', 'Artritis reumatoide',      'Artritis seropositiva'),
 (5, 'E669', 'Obesidad',                 'Obesidad no especificada');

INSERT INTO medico (id_medico, id_persona, numero_licencia) VALUES
 (1, 2, 'MED-001-MSP'),
 (2, 3, 'MED-002-MSP'),
 (3, 4, 'MED-003-MSP');

INSERT INTO recepcionista (id_recepcionista, id_persona) VALUES (1, 5), (2, 6);

INSERT INTO medico_especialidad (id_medico, id_especialidad) VALUES
 (1, 1), (1, 2), (2, 3), (3, 4);

INSERT INTO paciente (id_paciente, id_persona, sexo, fecha_nacimiento) VALUES
 (1, 7,  'F', '1985-05-20'),
 (2, 8,  'M', '1990-11-15'),
 (3, 9,  'F', '2001-02-10'),
 (4, 10, 'M', '1975-08-30'),
 (5, 11, 'F', '1995-12-05'),
 (6, 12, 'M', '2010-04-18'),
 (7, 13, 'F', '1988-09-22'),
 (8, 14, 'M', '1960-01-14'),
 (9, 15, 'F', '1992-07-07');

-- Jornadas de lunes a sábado para que cualquier cita de prueba sea válida
INSERT INTO horario_medico (id_medico, dia_semana, hora_inicio, hora_fin, duracion_cita)
SELECT 1, d, TIME '08:00', TIME '12:00', 30 FROM generate_series(1, 6) AS d
UNION ALL
SELECT 1, d, TIME '14:00', TIME '18:00', 30 FROM generate_series(1, 5) AS d
UNION ALL
SELECT 2, d, TIME '09:00', TIME '13:00', 20 FROM generate_series(1, 6) AS d
UNION ALL
SELECT 3, d, TIME '10:00', TIME '16:00', 45 FROM generate_series(1, 6) AS d;

-- Citas históricas (del volcado original) + citas para hoy y mañana
INSERT INTO cita_medica (id_cita, id_medico, id_paciente, id_especialidad, fecha, hora_inicio, hora_fin, motivo, estado, creado_en) VALUES
 (1, 1, 1, 1, '2026-07-01', '08:00', '08:30', 'Chequeo general', 'Finalizada', '2026-07-01 07:54:27'),
 (2, 1, 6, 2, '2026-07-01', '08:30', '09:00', 'Fiebre',          'Finalizada', '2026-07-01 07:54:27'),
 (3, 2, 8, 3, '2026-07-01', '09:00', '09:20', 'Palpitaciones',   'Cancelada',  '2026-07-01 07:54:27'),
 (4, 3, 4, 4, '2026-07-02', '10:00', '10:45', 'Dolor articular', 'Cancelada',  '2026-07-01 07:54:27');

INSERT INTO cita_medica (id_cita, id_medico, id_paciente, id_especialidad, fecha, hora_inicio, hora_fin, motivo) VALUES
 (5, 1, 2, 1, CURRENT_DATE,     '09:00', '09:30', 'Control de presión'),
 (6, 2, 8, 3, CURRENT_DATE,     '10:00', '10:20', 'Control cardiológico'),
 (7, 3, 4, 4, CURRENT_DATE + 1, '11:00', '11:45', 'Seguimiento artritis'),
 (8, 1, 5, 1, CURRENT_DATE + 1, '08:00', '08:30', 'Chequeo general');

INSERT INTO historial_paciente (id_historial, id_paciente, id_medico, id_especialidad, id_cita, estatura, peso,
       tipo_sangre, presion_arterial, frecuencia_cardiaca, temperatura, saturacion_o2,
       motivo_consulta, examen_fisico, plan_tratamiento, fecha_registro) VALUES
 (1, 1, 1, 1, 1, 1.65, 65.50, 'O+', '120/80', 75, 36.5, 98, 'Chequeo', 'Bien',       'Dieta',       '2026-07-01 08:30'),
 (2, 6, 1, 2, 2, 1.20, 25.00, 'A+', '100/60', 90, 38.5, 96, 'Fiebre',  'Congestión', 'Paracetamol', '2026-07-01 09:00');

INSERT INTO historial_paciente_diagnostico (id_historial, id_diagnostico) VALUES (1, 1), (2, 3);

-- Sincronizar secuencias con los IDs explícitos
DO $$
DECLARE r RECORD; m BIGINT;
BEGIN
  FOR r IN SELECT table_name, column_name FROM information_schema.columns
           WHERE table_schema = 'public' AND column_default LIKE 'nextval(%'
  LOOP
    EXECUTE format('SELECT COALESCE(MAX(%I), 0) FROM %I', r.column_name, r.table_name) INTO m;
    PERFORM setval(pg_get_serial_sequence(r.table_name, r.column_name), GREATEST(m, 1), m > 0);
  END LOOP;
END $$;

-- ---------------------------------------------------------------------
-- 6. Funciones y triggers de reglas de negocio
-- ---------------------------------------------------------------------

-- Cédula: exactamente 10 dígitos
CREATE FUNCTION fn_validar_cedula() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.cedula !~ '^[0-9]{10}$' THEN
        RAISE EXCEPTION 'La cédula debe tener exactamente 10 dígitos numéricos.';
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_valida_cedula BEFORE INSERT OR UPDATE OF cedula ON persona
    FOR EACH ROW EXECUTE FUNCTION fn_validar_cedula();

-- Fecha de nacimiento no futura
CREATE FUNCTION fn_validar_fecha_nacimiento() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.fecha_nacimiento > CURRENT_DATE THEN
        RAISE EXCEPTION 'La fecha de nacimiento (%) no puede ser mayor a la fecha actual.', NEW.fecha_nacimiento;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_valida_fecha_nacimiento BEFORE INSERT OR UPDATE OF fecha_nacimiento ON paciente
    FOR EACH ROW EXECUTE FUNCTION fn_validar_fecha_nacimiento();

-- No dar de baja a un médico con citas futuras agendadas
CREATE FUNCTION fn_check_baja_medico() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.estado = false AND OLD.estado = true THEN
        IF EXISTS (SELECT 1 FROM cita_medica
                   WHERE id_medico = NEW.id_medico AND estado = 'Agendada' AND fecha >= CURRENT_DATE) THEN
            RAISE EXCEPTION 'El médico tiene citas agendadas pendientes. Reasígnelas o cancélelas antes de desactivarlo.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_baja_medico BEFORE UPDATE OF estado ON medico
    FOR EACH ROW EXECUTE FUNCTION fn_check_baja_medico();

-- No dar de baja a un paciente con citas futuras agendadas
CREATE FUNCTION fn_check_baja_paciente() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.estado = false AND OLD.estado = true THEN
        IF EXISTS (SELECT 1 FROM cita_medica
                   WHERE id_paciente = NEW.id_paciente AND estado = 'Agendada' AND fecha >= CURRENT_DATE) THEN
            RAISE EXCEPTION 'El paciente tiene citas agendadas pendientes.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER trg_baja_paciente BEFORE UPDATE OF estado ON paciente
    FOR EACH ROW EXECUTE FUNCTION fn_check_baja_paciente();

-- Validación integral de una cita. Solo se ejecuta cuando la cita queda
-- 'Agendada' y cambia algo que afecte la agenda (en el original, finalizar o
-- cancelar una cita fallaba si el horario del médico había cambiado).
CREATE FUNCTION fn_debe_validar_cita(p_new cita_medica, p_old cita_medica, p_op TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql AS $$
BEGIN
    IF p_new.estado <> 'Agendada' THEN
        RETURN false;
    END IF;
    IF p_op = 'INSERT' THEN
        RETURN true;
    END IF;
    RETURN p_old.estado IS DISTINCT FROM p_new.estado
        OR p_old.fecha IS DISTINCT FROM p_new.fecha
        OR p_old.hora_inicio IS DISTINCT FROM p_new.hora_inicio
        OR p_old.hora_fin IS DISTINCT FROM p_new.hora_fin
        OR p_old.id_medico IS DISTINCT FROM p_new.id_medico
        OR p_old.id_paciente IS DISTINCT FROM p_new.id_paciente
        OR p_old.id_especialidad IS DISTINCT FROM p_new.id_especialidad;
END;
$$;

-- RQ_40: la cita debe caer dentro de la jornada del médico
CREATE FUNCTION fn_validar_horario_medico_cita() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT fn_debe_validar_cita(NEW, OLD, TG_OP) THEN
        RETURN NEW;
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM horario_medico
        WHERE id_medico = NEW.id_medico
          AND dia_semana = EXTRACT(ISODOW FROM NEW.fecha)
          AND activo = true
          AND NEW.hora_inicio >= hora_inicio
          AND NEW.hora_fin <= hora_fin
    ) THEN
        RAISE EXCEPTION 'Operación denegada (RQ_40): El horario solicitado (% a %) no se encuentra dentro de la jornada laboral configurada para este médico en el día correspondiente.',
            NEW.hora_inicio, NEW.hora_fin;
    END IF;
    RETURN NEW;
END;
$$;

-- Médico activo y adscrito a la especialidad de la cita
CREATE FUNCTION fn_validar_especialidad_medico() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT fn_debe_validar_cita(NEW, OLD, TG_OP) THEN
        RETURN NEW;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM medico WHERE id_medico = NEW.id_medico AND estado = true) THEN
        RAISE EXCEPTION 'El médico seleccionado se encuentra inactivo.';
    END IF;
    IF NEW.id_especialidad IS NOT NULL AND NOT EXISTS (
        SELECT 1 FROM medico_especialidad
        WHERE id_medico = NEW.id_medico AND id_especialidad = NEW.id_especialidad AND estado = true
    ) THEN
        RAISE EXCEPTION 'Incoherencia de Datos: El médico seleccionado no está adscrito a la especialidad médica requerida para esta cita.';
    END IF;
    RETURN NEW;
END;
$$;

-- Un médico no puede tener dos citas que se crucen
CREATE FUNCTION fn_validar_choque_citas() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT fn_debe_validar_cita(NEW, OLD, TG_OP) THEN
        RETURN NEW;
    END IF;
    IF EXISTS (
        SELECT 1 FROM cita_medica
        WHERE id_medico = NEW.id_medico
          AND fecha = NEW.fecha
          AND estado = 'Agendada'
          AND id_cita <> COALESCE(NEW.id_cita, -1)
          AND NEW.hora_inicio < hora_fin
          AND NEW.hora_fin > hora_inicio
    ) THEN
        RAISE EXCEPTION 'Conflicto de Agenda: el médico ya tiene una cita en ese bloque horario.';
    END IF;
    RETURN NEW;
END;
$$;

-- Un paciente no puede tener dos citas que se crucen
CREATE FUNCTION fn_validar_solapamiento_paciente() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NOT fn_debe_validar_cita(NEW, OLD, TG_OP) THEN
        RETURN NEW;
    END IF;
    IF EXISTS (
        SELECT 1 FROM cita_medica
        WHERE id_paciente = NEW.id_paciente
          AND fecha = NEW.fecha
          AND estado = 'Agendada'
          AND id_cita <> COALESCE(NEW.id_cita, -1)
          AND NEW.hora_inicio < hora_fin
          AND NEW.hora_fin > hora_inicio
    ) THEN
        RAISE EXCEPTION 'Conflicto de Agenda: el paciente ya tiene otra cita médica en este mismo bloque horario.';
    END IF;
    RETURN NEW;
END;
$$;

-- Los triggers se ejecutan en orden alfabético
CREATE TRIGGER trg_cita_1_especialidad BEFORE INSERT OR UPDATE ON cita_medica
    FOR EACH ROW EXECUTE FUNCTION fn_validar_especialidad_medico();
CREATE TRIGGER trg_cita_2_horario BEFORE INSERT OR UPDATE ON cita_medica
    FOR EACH ROW EXECUTE FUNCTION fn_validar_horario_medico_cita();
CREATE TRIGGER trg_cita_3_choque_medico BEFORE INSERT OR UPDATE ON cita_medica
    FOR EACH ROW EXECUTE FUNCTION fn_validar_choque_citas();
CREATE TRIGGER trg_cita_4_choque_paciente BEFORE INSERT OR UPDATE ON cita_medica
    FOR EACH ROW EXECUTE FUNCTION fn_validar_solapamiento_paciente();
