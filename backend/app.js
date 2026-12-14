// =====================================================================
//  Salud360 - API REST (Express 5 + PostgreSQL)
//  Esquema de base de datos: database/salud360.sql
// =====================================================================
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const express = require('express');
const cors = require('cors');
const pool = require('./db');
const { transaccion } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------
// Autenticación JWT (Issue #2)
// Todas las rutas /api exigen un token válido, excepto el login y health.
// ---------------------------------------------------------------------
const RUTAS_PUBLICAS = ['/auth/login', '/health'];

/** Verifica el encabezado "Authorization: Bearer <token>" y guarda los datos del usuario en req.usuario. */
function verificarToken(req, res, next) {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    if (tipo !== 'Bearer' || !token) {
        return res.status(401).json({ error: 'Token de acceso requerido' });
    }
    try {
        req.usuario = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        return res.status(401).json({ error: 'Sesión expirada o token inválido' });
    }
}

app.use('/api', (req, res, next) =>
    RUTAS_PUBLICAS.includes(req.path) ? next() : verificarToken(req, res, next));

// ---------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------

/** Convierte '' / undefined en null (los formularios envían cadenas vacías). */
const nulo = (valor) => (valor === '' || valor === undefined ? null : valor);

/** Traduce errores de PostgreSQL a respuestas HTTP comprensibles. */
function responderError(res, error, contexto) {
    console.error(`${contexto}:`, error.message);
    switch (error.code) {
        case 'P0001': // RAISE EXCEPTION de un trigger
            return res.status(400).json({ error: error.message });
        case '23505': { // unique_violation
            const campo = (error.detail || '').match(/\((.*?)\)=/);
            return res.status(409).json({
                error: `Ya existe un registro con el mismo valor${campo ? ` en "${campo[1]}"` : ''}.`
            });
        }
        case '23503': // foreign_key_violation
            return res.status(409).json({ error: 'El registro está relacionado con otros datos y no puede modificarse.' });
        case '23514': // check_violation
        case '23502': // not_null_violation
        case '22P02': // invalid_text_representation
        case '22007': // invalid_datetime_format
        case '22008': // datetime_field_overflow
        case '22003': // numeric_value_out_of_range
            return res.status(400).json({ error: `Datos inválidos: ${error.message}` });
        default:
            if (error.status) return res.status(error.status).json({ error: error.message });
            return res.status(500).json({ error: 'Error interno del servidor' });
    }
}

/** Error con código HTTP para lanzar dentro de transacciones. */
function errorHttp(status, mensaje) {
    const e = new Error(mensaje);
    e.status = status;
    return e;
}

/** Crea usuario + rol para una persona (médicos y recepcionistas). */
async function crearCuenta(client, { idPersona, correo, contrasena, rol, descripcion }) {
    if (!contrasena || contrasena.length < 6) {
        throw errorHttp(400, 'La contraseña debe tener al menos 6 caracteres.');
    }
    const hash = await bcrypt.hash(contrasena, 10);
    const usuario = await client.query(
        `INSERT INTO usuarios (usuario, password, descripcion, id_persona)
         VALUES ($1, $2, $3, $4) RETURNING id_usuarios`,
        [correo, hash, descripcion, idPersona]
    );
    const idUsuario = usuario.rows[0].id_usuarios;
    await client.query(
        `INSERT INTO rol_usuario (id_rol, id_usuarios)
         SELECT id_rol, $1 FROM rol WHERE nombre = $2`,
        [idUsuario, rol]
    );
    return idUsuario;
}

/** Activa/desactiva persona y su cuenta de acceso. */
async function actualizarEstadoCuenta(client, idPersona, estado) {
    await client.query('UPDATE persona SET estado = $1 WHERE id_persona = $2', [estado, idPersona]);
    await client.query('UPDATE usuarios SET estado = $1 WHERE id_persona = $2', [estado, idPersona]);
}

// =====================================================================
// AUTENTICACIÓN
// =====================================================================
app.post('/api/auth/login', async (req, res) => {
    const { correo, contrasena } = req.body || {};
    if (!correo || !contrasena) {
        return res.status(400).json({ error: 'Correo y contraseña son obligatorios' });
    }
    try {
        // Se permite ingresar con el correo de la persona o con el nombre de usuario
        const result = await pool.query(`
            SELECT u.id_usuarios, u.password, p.correo, r.nombre AS rol
            FROM usuarios u
            INNER JOIN persona p      ON p.id_persona = u.id_persona
            INNER JOIN rol_usuario ru ON ru.id_usuarios = u.id_usuarios AND ru.estado = true
            INNER JOIN rol r          ON r.id_rol = ru.id_rol AND r.estado = true
            WHERE (LOWER(p.correo) = LOWER($1) OR u.usuario = $1)
              AND u.estado = true AND p.estado = true
            LIMIT 1`, [correo]);

        if (result.rows.length === 0) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }
        const usuario = result.rows[0];
        const passwordValida = await bcrypt.compare(contrasena, usuario.password);
        if (!passwordValida) {
            return res.status(401).json({ error: 'Credenciales incorrectas' });
        }

        const token = jwt.sign(
            { id_usuario: usuario.id_usuarios, rol: usuario.rol },
            process.env.JWT_SECRET,
            { expiresIn: '2h' }
        );

        res.json({
            mensaje: 'Login exitoso',
            token,
            usuario: {
                id_usuario: usuario.id_usuarios,
                correo_electronico: usuario.correo,
                rol_usuario: usuario.rol
            }
        });
    } catch (error) {
        responderError(res, error, 'Error en el login');
    }
});

// =====================================================================
// PACIENTES
// =====================================================================
const SELECT_PACIENTE = `
    SELECT pac.id_paciente, per.id_persona, per.cedula, per.nombres, per.apellidos,
           per.telefono, per.correo, per.direccion, pac.estado, pac.sexo,
           TO_CHAR(pac.fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento
    FROM paciente pac
    INNER JOIN persona per ON pac.id_persona = per.id_persona`;

app.get('/api/pacientes', async (req, res) => {
    try {
        const result = await pool.query(`${SELECT_PACIENTE} ORDER BY per.apellidos, per.nombres`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al listar pacientes');
    }
});

app.get('/api/pacientes/cedula/:cedula', async (req, res) => {
    try {
        const result = await pool.query(`${SELECT_PACIENTE} WHERE per.cedula = $1`, [req.params.cedula]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Paciente no encontrado' });
        res.json(result.rows[0]);
    } catch (error) {
        responderError(res, error, 'Error al buscar paciente por cédula');
    }
});

app.get('/api/pacientes/:id', async (req, res) => {
    try {
        const result = await pool.query(`${SELECT_PACIENTE} WHERE pac.id_paciente = $1`, [req.params.id]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Paciente no encontrado' });
        res.json(result.rows[0]);
    } catch (error) {
        responderError(res, error, 'Error al obtener el paciente');
    }
});

app.post('/api/pacientes', async (req, res) => {
    const { cedula, nombres, apellidos, telefono, correo, direccion, fecha_nacimiento, sexo } = req.body;
    try {
        const idPaciente = await transaccion(async (client) => {
            const persona = await client.query(
                `INSERT INTO persona (cedula, nombres, apellidos, telefono, correo, direccion)
                 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_persona`,
                [cedula, nombres, apellidos, nulo(telefono), nulo(correo), nulo(direccion)]
            );
            const paciente = await client.query(
                `INSERT INTO paciente (id_persona, fecha_nacimiento, sexo)
                 VALUES ($1, $2, $3) RETURNING id_paciente`,
                [persona.rows[0].id_persona, nulo(fecha_nacimiento), nulo(sexo)]
            );
            return paciente.rows[0].id_paciente;
        });
        res.status(201).json({ message: 'Paciente registrado exitosamente', id_paciente: idPaciente });
    } catch (error) {
        responderError(res, error, 'Error al registrar paciente');
    }
});

app.put('/api/pacientes/:id', async (req, res) => {
    const { id } = req.params;
    const { cedula, nombres, apellidos, telefono, correo, direccion, fecha_nacimiento, sexo, estado } = req.body;
    try {
        await transaccion(async (client) => {
            const idRes = await client.query('SELECT id_persona FROM paciente WHERE id_paciente = $1', [id]);
            if (idRes.rows.length === 0) throw errorHttp(404, 'Paciente no encontrado');
            const idPersona = idRes.rows[0].id_persona;

            await client.query(
                `UPDATE persona SET cedula = $1, nombres = $2, apellidos = $3, telefono = $4,
                        correo = COALESCE($5, correo), direccion = $6
                 WHERE id_persona = $7`,
                [cedula, nombres, apellidos, nulo(telefono), nulo(correo), nulo(direccion), idPersona]
            );
            await client.query(
                `UPDATE paciente SET fecha_nacimiento = $1, sexo = $2, estado = COALESCE($3, estado)
                 WHERE id_paciente = $4`,
                [nulo(fecha_nacimiento), nulo(sexo), estado ?? null, id]
            );
        });
        res.json({ message: 'Paciente actualizado exitosamente' });
    } catch (error) {
        responderError(res, error, 'Error al actualizar paciente');
    }
});

// Borrado lógico (el trigger impide desactivar si tiene citas pendientes)
app.patch('/api/pacientes/:id/desactivar', async (req, res) => {
    try {
        const result = await pool.query(
            'UPDATE paciente SET estado = false WHERE id_paciente = $1 RETURNING id_paciente', [req.params.id]);
        if (result.rowCount === 0) return res.status(404).json({ error: 'Paciente no encontrado' });
        res.json({ message: 'Paciente desactivado del sistema' });
    } catch (error) {
        responderError(res, error, 'Error al desactivar paciente');
    }
});

// =====================================================================
// ESPECIALIDADES Y DIAGNÓSTICOS (CIE-10)
// =====================================================================
app.get('/api/especialidades', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM especialidad ORDER BY nombre');
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al listar especialidades');
    }
});

app.post('/api/especialidades', async (req, res) => {
    const { nombre, descripcion, estado } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO especialidad (nombre, descripcion, estado) VALUES ($1, $2, $3) RETURNING *`,
            [nombre, nulo(descripcion), estado ?? true]
        );
        res.status(201).json({ message: 'Especialidad creada exitosamente', especialidad: result.rows[0] });
    } catch (error) {
        responderError(res, error, 'Error al crear especialidad');
    }
});

app.put('/api/especialidades/:id', async (req, res) => {
    const { nombre, descripcion, estado } = req.body;
    try {
        const result = await pool.query(
            `UPDATE especialidad SET nombre = $1, descripcion = $2, estado = COALESCE($3, estado)
             WHERE id_especialidad = $4 RETURNING *`,
            [nombre, nulo(descripcion), estado ?? null, req.params.id]
        );
        if (result.rowCount === 0) return res.status(404).json({ error: 'La especialidad no existe' });
        res.json({ message: 'Especialidad actualizada correctamente', especialidad: result.rows[0] });
    } catch (error) {
        responderError(res, error, 'Error al actualizar especialidad');
    }
});

app.patch('/api/especialidades/:id/desactivar', async (req, res) => {
    try {
        const result = await pool.query(
            'UPDATE especialidad SET estado = false WHERE id_especialidad = $1 RETURNING id_especialidad',
            [req.params.id]
        );
        if (result.rowCount === 0) return res.status(404).json({ error: 'La especialidad no existe' });
        res.json({ message: 'Especialidad desactivada del sistema' });
    } catch (error) {
        responderError(res, error, 'Error al desactivar especialidad');
    }
});

app.get('/api/diagnosticos', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM diagnostico ORDER BY codigo');
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al listar diagnósticos');
    }
});

// =====================================================================
// MÉDICOS
// =====================================================================
app.get('/api/medicos', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT m.id_medico, m.numero_licencia, p.cedula, p.nombres, p.apellidos,
                   p.telefono, m.estado, p.correo AS correo_electronico,
                   string_agg(e.nombre, ', ' ORDER BY e.nombre) AS especialidades,
                   string_agg(e.id_especialidad::text, ',' ORDER BY e.nombre) AS id_especialidades
            FROM medico m
            INNER JOIN persona p ON m.id_persona = p.id_persona
            LEFT JOIN medico_especialidad me ON m.id_medico = me.id_medico AND me.estado = true
            LEFT JOIN especialidad e ON me.id_especialidad = e.id_especialidad
            GROUP BY m.id_medico, p.id_persona
            ORDER BY p.apellidos, p.nombres`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al listar médicos');
    }
});

app.get('/api/medicos/especialidad/:id', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT m.id_medico, per.nombres, per.apellidos
            FROM medico m
            INNER JOIN persona per ON m.id_persona = per.id_persona
            INNER JOIN medico_especialidad me ON m.id_medico = me.id_medico
            WHERE me.id_especialidad = $1 AND me.estado = true AND m.estado = true
            ORDER BY per.apellidos`, [req.params.id]);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener médicos por especialidad');
    }
});

app.get('/api/medicos/:id/horarios', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT dia_semana, TO_CHAR(hora_inicio, 'HH24:MI') AS hora_inicio,
                   TO_CHAR(hora_fin, 'HH24:MI') AS hora_fin, duracion_cita AS duracion
            FROM horario_medico
            WHERE id_medico = $1 AND activo = true
            ORDER BY dia_semana, hora_inicio`, [req.params.id]);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener horarios');
    }
});

async function guardarEspecialidades(client, idMedico, especialidades) {
    if (!Array.isArray(especialidades)) return;
    await client.query('DELETE FROM medico_especialidad WHERE id_medico = $1', [idMedico]);
    for (const idEsp of new Set(especialidades.map(Number))) {
        await client.query(
            'INSERT INTO medico_especialidad (id_medico, id_especialidad) VALUES ($1, $2)', [idMedico, idEsp]);
    }
}

app.post('/api/medicos', async (req, res) => {
    const { cedula, nombres, apellidos, telefono, correo_electronico, contrasena,
            numero_licencia, especialidades, estado } = req.body;
    try {
        const idMedico = await transaccion(async (client) => {
            const persona = await client.query(
                `INSERT INTO persona (cedula, nombres, apellidos, telefono, correo, estado)
                 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_persona`,
                [cedula, nombres, apellidos, nulo(telefono), correo_electronico, estado ?? true]
            );
            const idPersona = persona.rows[0].id_persona;
            await crearCuenta(client, {
                idPersona, correo: correo_electronico, contrasena, rol: 'Medico', descripcion: 'Cuenta médica'
            });
            const medico = await client.query(
                `INSERT INTO medico (id_persona, numero_licencia, estado) VALUES ($1, $2, $3) RETURNING id_medico`,
                [idPersona, numero_licencia, estado ?? true]
            );
            const id = medico.rows[0].id_medico;
            await guardarEspecialidades(client, id, especialidades);
            return id;
        });
        res.status(201).json({ message: 'Médico registrado exitosamente', id_medico: idMedico });
    } catch (error) {
        responderError(res, error, 'Error al registrar médico');
    }
});

app.put('/api/medicos/:id', async (req, res) => {
    const { id } = req.params;
    const { nombres, apellidos, telefono, correo_electronico, numero_licencia, especialidades, estado } = req.body;
    try {
        await transaccion(async (client) => {
            const r = await client.query('SELECT id_persona FROM medico WHERE id_medico = $1', [id]);
            if (r.rows.length === 0) throw errorHttp(404, 'El médico no existe');
            const idPersona = r.rows[0].id_persona;

            await client.query(
                `UPDATE persona SET nombres = $1, apellidos = $2, telefono = $3, correo = $4
                 WHERE id_persona = $5`,
                [nombres, apellidos, nulo(telefono), correo_electronico, idPersona]
            );
            await client.query(
                `UPDATE medico SET numero_licencia = $1, estado = COALESCE($2, estado) WHERE id_medico = $3`,
                [numero_licencia, estado ?? null, id]
            );
            if (estado !== undefined) await actualizarEstadoCuenta(client, idPersona, estado);
            await guardarEspecialidades(client, id, especialidades);
        });
        res.json({ message: 'Datos del médico actualizados correctamente' });
    } catch (error) {
        responderError(res, error, 'Error al actualizar médico');
    }
});

// Borrado lógico: el trigger trg_baja_medico impide desactivar si tiene citas pendientes
app.patch('/api/medicos/:id/desactivar', async (req, res) => {
    try {
        await transaccion(async (client) => {
            const r = await client.query(
                'UPDATE medico SET estado = false WHERE id_medico = $1 RETURNING id_persona', [req.params.id]);
            if (r.rowCount === 0) throw errorHttp(404, 'El médico no existe');
            await actualizarEstadoCuenta(client, r.rows[0].id_persona, false);
        });
        res.json({ message: 'Médico desactivado del sistema' });
    } catch (error) {
        responderError(res, error, 'Error al desactivar médico');
    }
});

app.post('/api/medicos/:id/horarios', async (req, res) => {
    const { id } = req.params;
    const horarios = Array.isArray(req.body.horarios) ? req.body.horarios : [];

    // Validación de solapamiento entre bloques del mismo día
    for (const a of horarios) {
        if (!a.hora_inicio || !a.hora_fin || a.hora_inicio >= a.hora_fin) {
            return res.status(400).json({ error: 'Cada bloque debe tener una hora de inicio menor a la de fin.' });
        }
    }
    for (let i = 0; i < horarios.length; i++) {
        for (let j = i + 1; j < horarios.length; j++) {
            const a = horarios[i], b = horarios[j];
            if (Number(a.dia_semana) === Number(b.dia_semana) && a.hora_inicio < b.hora_fin && a.hora_fin > b.hora_inicio) {
                return res.status(400).json({
                    error: `Conflicto de horario detectado en el día ${a.dia_semana}. Los bloques no pueden superponerse.`
                });
            }
        }
    }

    try {
        await transaccion(async (client) => {
            await client.query('DELETE FROM horario_medico WHERE id_medico = $1', [id]);
            for (const b of horarios) {
                await client.query(
                    `INSERT INTO horario_medico (id_medico, dia_semana, hora_inicio, hora_fin, duracion_cita)
                     VALUES ($1, $2, $3, $4, COALESCE($5, 20))`,
                    [id, b.dia_semana, b.hora_inicio, b.hora_fin, nulo(b.duracion)]
                );
            }
        });
        res.json({ message: 'Horarios actualizados correctamente' });
    } catch (error) {
        responderError(res, error, 'Error al guardar horarios');
    }
});

// Perfil del médico a partir del id de usuario
app.get('/api/medico/perfil/:id_usuario', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT m.id_medico, p.nombres, p.apellidos, p.correo AS correo_electronico
            FROM usuarios u
            INNER JOIN persona p ON p.id_persona = u.id_persona
            INNER JOIN medico m  ON m.id_persona = u.id_persona
            WHERE u.id_usuarios = $1`, [req.params.id_usuario]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Médico no encontrado' });
        res.json(result.rows[0]);
    } catch (error) {
        responderError(res, error, 'Error al obtener perfil del médico');
    }
});

// =====================================================================
// CITAS MÉDICAS
// =====================================================================
const SELECT_CITA = `
    SELECT c.id_cita, c.id_cita AS id,
           TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha,
           TO_CHAR(c.hora_inicio, 'HH24:MI') AS hora_inicio,
           TO_CHAR(c.hora_fin, 'HH24:MI') AS hora_fin,
           c.estado, c.motivo, c.observaciones,
           c.id_paciente, c.id_medico, c.id_especialidad,
           p_pac.nombres || ' ' || p_pac.apellidos AS paciente,
           p_pac.cedula AS cedula_paciente,
           p_med.nombres || ' ' || p_med.apellidos AS medico,
           e.nombre AS especialidad
    FROM cita_medica c
    INNER JOIN paciente pac ON c.id_paciente = pac.id_paciente
    INNER JOIN persona p_pac ON pac.id_persona = p_pac.id_persona
    INNER JOIN medico med ON c.id_medico = med.id_medico
    INNER JOIN persona p_med ON med.id_persona = p_med.id_persona
    LEFT JOIN especialidad e ON c.id_especialidad = e.id_especialidad`;

// Todas las citas (vista de recepción)
app.get('/api/citas', async (req, res) => {
    try {
        const result = await pool.query(`${SELECT_CITA} ORDER BY c.fecha DESC, c.hora_inicio ASC`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener todas las citas');
    }
});

// Citas del día
app.get('/api/citas/hoy', async (req, res) => {
    try {
        const result = await pool.query(`${SELECT_CITA} WHERE c.fecha = CURRENT_DATE ORDER BY c.hora_inicio`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener las citas de hoy');
    }
});

// Citas de un médico (id de usuario). ?todas=true incluye finalizadas y canceladas
app.get('/api/medico/citas/:idUsuario', async (req, res) => {
    try {
        const soloAgendadas = req.query.todas !== 'true';
        const result = await pool.query(`
            ${SELECT_CITA}
            INNER JOIN usuarios u ON u.id_persona = med.id_persona
            WHERE u.id_usuarios = $1 ${soloAgendadas ? "AND c.estado = 'Agendada'" : ''}
            ORDER BY c.fecha, c.hora_inicio`, [req.params.idUsuario]);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener citas del médico');
    }
});

// Compatibilidad: listado general para el panel del médico
app.get('/api/medico/citas', async (req, res) => {
    try {
        const result = await pool.query(`${SELECT_CITA} ORDER BY c.fecha DESC, c.hora_inicio`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener las citas médicas');
    }
});

app.post('/api/citas', async (req, res) => {
    const { id_paciente, id_medico, id_especialidad, fecha, hora_inicio, hora_fin, motivo, observaciones } = req.body;
    try {
        const result = await pool.query(
            `INSERT INTO cita_medica (id_paciente, id_medico, id_especialidad, fecha, hora_inicio, hora_fin, motivo, observaciones)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id_cita`,
            [nulo(id_paciente), nulo(id_medico), nulo(id_especialidad), nulo(fecha),
             nulo(hora_inicio), nulo(hora_fin), nulo(motivo), nulo(observaciones)]
        );
        res.status(201).json({ message: 'Cita agendada exitosamente', id_cita: result.rows[0].id_cita });
    } catch (error) {
        responderError(res, error, 'Error al agendar cita');
    }
});

// Reprogramar (fecha u horario)
app.put('/api/citas/:id', async (req, res) => {
    const { fecha, hora_inicio, hora_fin } = req.body;
    try {
        const result = await pool.query(
            `UPDATE cita_medica SET fecha = $1, hora_inicio = $2, hora_fin = $3
             WHERE id_cita = $4 AND estado = 'Agendada'
             RETURNING id_cita, fecha, hora_inicio, hora_fin`,
            [nulo(fecha), nulo(hora_inicio), nulo(hora_fin), req.params.id]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Cita no encontrada o ya no está agendada' });
        }
        res.json({ message: 'Cita actualizada exitosamente', cita: result.rows[0] });
    } catch (error) {
        responderError(res, error, 'Error al actualizar la cita');
    }
});

async function cambiarEstadoCita(req, res, nuevoEstado, mensaje) {
    try {
        const result = await pool.query(
            `UPDATE cita_medica SET estado = $1 WHERE id_cita = $2 AND estado = 'Agendada' RETURNING id_cita`,
            [nuevoEstado, req.params.id]
        );
        if (result.rowCount === 0) {
            return res.status(404).json({ error: 'Cita no encontrada o ya no está agendada' });
        }
        res.json({ message: mensaje });
    } catch (error) {
        responderError(res, error, 'Error al cambiar estado de la cita');
    }
}

app.patch('/api/citas/:id/atender', (req, res) =>
    cambiarEstadoCita(req, res, 'Finalizada', 'Cita marcada como finalizada'));
app.patch('/api/citas/:id/cancelar', (req, res) =>
    cambiarEstadoCita(req, res, 'Cancelada', 'Cita cancelada exitosamente'));

// SC-003: registrar que el paciente no se presentó.
// Solo se permite cuando la cita está 'Agendada' y su hora de fin ya pasó.
app.patch('/api/citas/:id/inasistencia', async (req, res) => {
    try {
        const result = await pool.query(
            `UPDATE cita_medica SET estado = 'No asistió'
             WHERE id_cita = $1 AND estado = 'Agendada'
               AND (fecha + hora_fin) <= LOCALTIMESTAMP
             RETURNING id_cita`, [req.params.id]);
        if (result.rowCount === 1) {
            return res.json({ message: 'Inasistencia registrada' });
        }
        // No se actualizó: se distingue entre cita inexistente/cerrada y cita que aún no termina
        const cita = await pool.query(
            `SELECT estado FROM cita_medica WHERE id_cita = $1`, [req.params.id]);
        if (cita.rowCount === 1 && cita.rows[0].estado === 'Agendada') {
            return res.status(409).json({ error: 'La cita aún no termina; no se puede registrar la inasistencia' });
        }
        res.status(404).json({ error: 'Cita no encontrada o ya no está agendada' });
    } catch (error) {
        responderError(res, error, 'Error al registrar la inasistencia');
    }
});

// =====================================================================
// HISTORIAL MÉDICO
// =====================================================================
// Mapeo de nombres de la API (usados por el frontend) a columnas de la BD
function valoresHistorial(b) {
    return [
        nulo(b.id_paciente), nulo(b.id_medico), nulo(b.id_especialidad),
        nulo(b.estatura), nulo(b.peso), nulo(b.tipo_sangre), nulo(b.presion_arterial),
        nulo(b.frec_cardiaca), nulo(b.temperatura), nulo(b.saturacion),
        nulo(b.motivo), nulo(b.antecedentes), nulo(b.observaciones), nulo(b.plan_tratamiento)
    ];
}

async function guardarDiagnosticos(client, idHistorial, diagnosticos) {
    await client.query('DELETE FROM historial_paciente_diagnostico WHERE id_historial = $1', [idHistorial]);
    const ids = new Set((diagnosticos || []).filter((d) => d !== null && d !== undefined).map(Number));
    for (const idDiag of ids) {
        await client.query(
            'INSERT INTO historial_paciente_diagnostico (id_historial, id_diagnostico) VALUES ($1, $2)',
            [idHistorial, idDiag]
        );
    }
}

app.get('/api/historiales', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT h.id_historial AS id, h.id_paciente, h.id_medico, h.id_especialidad, h.id_cita,
                   TO_CHAR(h.fecha_registro, 'YYYY-MM-DD HH24:MI') AS fecha_registro,
                   p.cedula, p.nombres || ' ' || p.apellidos AS paciente,
                   m.nombres || ' ' || m.apellidos AS medico,
                   e.nombre AS especialidad,
                   h.estatura, h.peso, h.imc, h.tipo_sangre, h.presion_arterial,
                   h.frecuencia_cardiaca AS frec_cardiaca, h.temperatura, h.saturacion_o2 AS saturacion,
                   h.motivo_consulta AS motivo, h.antecedentes_personales AS antecedentes,
                   h.detalles AS observaciones, h.plan_tratamiento,
                   COALESCE(ARRAY_AGG(d.codigo ORDER BY d.codigo) FILTER (WHERE d.codigo IS NOT NULL),
                            ARRAY[]::VARCHAR[]) AS diagnosticos,
                   COALESCE(ARRAY_AGG(d.id_diagnostico ORDER BY d.codigo) FILTER (WHERE d.id_diagnostico IS NOT NULL),
                            ARRAY[]::INTEGER[]) AS diagnosticos_ids
            FROM historial_paciente h
            LEFT JOIN paciente pac ON h.id_paciente = pac.id_paciente
            LEFT JOIN persona p ON pac.id_persona = p.id_persona
            LEFT JOIN medico med ON h.id_medico = med.id_medico
            LEFT JOIN persona m ON med.id_persona = m.id_persona
            LEFT JOIN especialidad e ON h.id_especialidad = e.id_especialidad
            LEFT JOIN historial_paciente_diagnostico hd ON h.id_historial = hd.id_historial
            LEFT JOIN diagnostico d ON hd.id_diagnostico = d.id_diagnostico
            GROUP BY h.id_historial, p.id_persona, m.id_persona, e.id_especialidad
            ORDER BY h.id_historial DESC`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al obtener historiales');
    }
});

app.post('/api/historial', async (req, res) => {
    const { id_cita, diagnosticos } = req.body;
    try {
        const nuevo = await transaccion(async (client) => {
            const r = await client.query(`
                INSERT INTO historial_paciente (
                    id_paciente, id_medico, id_especialidad, estatura, peso, tipo_sangre,
                    presion_arterial, frecuencia_cardiaca, temperatura, saturacion_o2,
                    motivo_consulta, antecedentes_personales, detalles, plan_tratamiento, id_cita)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
                RETURNING id_historial, imc`,
                [...valoresHistorial(req.body), nulo(id_cita)]
            );
            const h = r.rows[0];
            await guardarDiagnosticos(client, h.id_historial, diagnosticos);
            if (nulo(id_cita)) {
                await client.query(
                    `UPDATE cita_medica SET estado = 'Finalizada' WHERE id_cita = $1 AND estado = 'Agendada'`, [id_cita]);
            }
            return h;
        });
        res.status(201).json({
            message: 'Historial guardado exitosamente',
            id_historial: nuevo.id_historial,
            imc_calculado: nuevo.imc
        });
    } catch (error) {
        responderError(res, error, 'Error al guardar historial');
    }
});

app.put('/api/historial/:id', async (req, res) => {
    const { id } = req.params;
    try {
        await transaccion(async (client) => {
            const r = await client.query(`
                UPDATE historial_paciente SET
                    id_paciente = $1, id_medico = $2, id_especialidad = $3, estatura = $4, peso = $5,
                    tipo_sangre = $6, presion_arterial = $7, frecuencia_cardiaca = $8, temperatura = $9,
                    saturacion_o2 = $10, motivo_consulta = $11, antecedentes_personales = $12,
                    detalles = $13, plan_tratamiento = $14
                WHERE id_historial = $15
                RETURNING id_historial`,
                [...valoresHistorial(req.body), id]
            );
            if (r.rowCount === 0) throw errorHttp(404, 'Historial no encontrado');
            if (Array.isArray(req.body.diagnosticos)) {
                await guardarDiagnosticos(client, id, req.body.diagnosticos);
            }
        });
        res.json({ message: 'Historial actualizado exitosamente', id_historial: Number(id) });
    } catch (error) {
        responderError(res, error, 'Error al actualizar historial');
    }
});

// Se aceptan ambas rutas (el frontend original usaba /api/historiales/:id)
async function eliminarHistorial(req, res) {
    try {
        const result = await pool.query(
            'DELETE FROM historial_paciente WHERE id_historial = $1 RETURNING id_historial', [req.params.id]);
        if (result.rowCount === 0) return res.status(404).json({ error: 'Historial no encontrado' });
        res.json({ message: 'Historial eliminado exitosamente', id_historial: Number(req.params.id) });
    } catch (error) {
        responderError(res, error, 'Error al eliminar historial');
    }
}
app.delete('/api/historial/:id', eliminarHistorial);
app.delete('/api/historiales/:id', eliminarHistorial);

// =====================================================================
// RECEPCIONISTAS
// =====================================================================
app.get('/api/recepcionistas', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT r.id_recepcionista AS id, p.cedula, p.nombres, p.apellidos,
                   p.correo, p.correo AS correo_electronico, p.telefono, r.estado
            FROM recepcionista r
            INNER JOIN persona p ON r.id_persona = p.id_persona
            ORDER BY p.apellidos, p.nombres`);
        res.json(result.rows);
    } catch (error) {
        responderError(res, error, 'Error al listar recepcionistas');
    }
});

app.post('/api/recepcionistas', async (req, res) => {
    const { cedula, nombres, apellidos, telefono, correo_electronico, correo, contrasena, estado } = req.body;
    const email = correo_electronico || correo;
    try {
        const id = await transaccion(async (client) => {
            const persona = await client.query(
                `INSERT INTO persona (cedula, nombres, apellidos, telefono, correo, estado)
                 VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_persona`,
                [cedula, nombres, apellidos, nulo(telefono), email, estado ?? true]
            );
            const idPersona = persona.rows[0].id_persona;
            await crearCuenta(client, {
                idPersona, correo: email, contrasena, rol: 'Recepcionista', descripcion: 'Cuenta recepción'
            });
            const r = await client.query(
                'INSERT INTO recepcionista (id_persona, estado) VALUES ($1, $2) RETURNING id_recepcionista',
                [idPersona, estado ?? true]
            );
            return r.rows[0].id_recepcionista;
        });
        res.status(201).json({ message: 'Recepcionista registrada exitosamente', id_recepcionista: id });
    } catch (error) {
        responderError(res, error, 'Error al registrar recepcionista');
    }
});

app.put('/api/recepcionistas/:id', async (req, res) => {
    const { nombres, apellidos, telefono, correo_electronico, correo, estado } = req.body;
    const email = correo_electronico || correo;
    try {
        await transaccion(async (client) => {
            const r = await client.query(
                'SELECT id_persona FROM recepcionista WHERE id_recepcionista = $1', [req.params.id]);
            if (r.rows.length === 0) throw errorHttp(404, 'La recepcionista no existe');
            const idPersona = r.rows[0].id_persona;
            await client.query(
                `UPDATE persona SET nombres = $1, apellidos = $2, telefono = $3, correo = COALESCE($4, correo)
                 WHERE id_persona = $5`,
                [nombres, apellidos, nulo(telefono), nulo(email), idPersona]
            );
            if (estado !== undefined) {
                await client.query('UPDATE recepcionista SET estado = $1 WHERE id_recepcionista = $2',
                    [estado, req.params.id]);
                await actualizarEstadoCuenta(client, idPersona, estado);
            }
        });
        res.json({ message: 'Datos actualizados correctamente' });
    } catch (error) {
        responderError(res, error, 'Error al actualizar recepcionista');
    }
});

app.patch('/api/recepcionistas/:id/desactivar', async (req, res) => {
    try {
        await transaccion(async (client) => {
            const r = await client.query(
                'UPDATE recepcionista SET estado = false WHERE id_recepcionista = $1 RETURNING id_persona',
                [req.params.id]);
            if (r.rowCount === 0) throw errorHttp(404, 'La recepcionista no existe');
            await actualizarEstadoCuenta(client, r.rows[0].id_persona, false);
        });
        res.json({ message: 'Recepcionista desactivada del sistema' });
    } catch (error) {
        responderError(res, error, 'Error al desactivar recepcionista');
    }
});

app.get('/api/recepcionista/perfil/:idUsuario', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT p.nombres, p.apellidos, p.cedula, p.telefono
            FROM usuarios u
            INNER JOIN persona p ON p.id_persona = u.id_persona
            INNER JOIN recepcionista r ON r.id_persona = u.id_persona
            WHERE u.id_usuarios = $1`, [req.params.idUsuario]);
        if (result.rows.length === 0) return res.status(404).json({ error: 'Recepcionista no encontrado' });
        res.json(result.rows[0]);
    } catch (error) {
        responderError(res, error, 'Error al obtener perfil de recepcionista');
    }
});

// =====================================================================
// DASHBOARD
// =====================================================================
app.get('/api/dashboard/estadisticas', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT (SELECT COUNT(*) FROM paciente WHERE estado = true)                 AS pacientes,
                   (SELECT COUNT(*) FROM cita_medica WHERE fecha = CURRENT_DATE
                                                       AND estado NOT IN ('Cancelada', 'No asistió')) AS citas_hoy,
                   (SELECT COUNT(*) FROM especialidad WHERE estado = true)             AS especialidades`);
        const fila = result.rows[0];
        res.json({
            pacientesAtendidos: Number(fila.pacientes),
            citasHoy: Number(fila.citas_hoy),
            especialidades: Number(fila.especialidades)
        });
    } catch (error) {
        responderError(res, error, 'Error al obtener estadísticas del dashboard');
    }
});

app.get('/api/dashboard/actividad-reciente', async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT 'Nueva cita programada para el paciente ' || p.nombres || ' ' || p.apellidos AS descripcion,
                   c.creado_en AS fecha_creacion
            FROM cita_medica c
            INNER JOIN paciente pac ON c.id_paciente = pac.id_paciente
            INNER JOIN persona p ON pac.id_persona = p.id_persona
            WHERE c.creado_en IS NOT NULL
            ORDER BY c.creado_en DESC
            LIMIT 5`);
        const actividad = result.rows.map((row) => {
            const f = new Date(row.fecha_creacion);
            return {
                descripcion: row.descripcion,
                tiempo: `${f.toLocaleTimeString('es-EC', { hour: '2-digit', minute: '2-digit' })} - ${f.toLocaleDateString('es-EC')}`
            };
        });
        if (actividad.length === 0) {
            actividad.push({ descripcion: 'Sistema operativo y conectado a la base de datos', tiempo: 'En línea' });
        }
        res.json(actividad);
    } catch (error) {
        responderError(res, error, 'Error al obtener la actividad reciente');
    }
});

// Salud del servicio (útil para comprobar la conexión a la BD)
app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');
        res.json({ estado: 'ok', baseDeDatos: 'conectada' });
    } catch (error) {
        res.status(503).json({ estado: 'error', baseDeDatos: 'sin conexión' });
    }
});

module.exports = app;
