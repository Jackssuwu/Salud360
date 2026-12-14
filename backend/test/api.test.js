// Pruebas de integración de la API.
// Requieren una base de datos cargada con database/salud360.sql y las
// variables del archivo .env (o del entorno). Ejecutar: npm test
// Variable obligatoria: TEST_PASSWORD (contraseña de las cuentas de prueba,
// se define en .env o como secreto en GitHub Actions; nunca en el código).
require('dotenv').config();
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-pruebas';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../app');
const pool = require('../db');

let servidor;
let base;
let token = '';  // token JWT del administrador, se obtiene en before()
const PASSWORD = process.env.TEST_PASSWORD;

async function api(metodo, ruta, cuerpo) {
    const r = await fetch(base + ruta, {
        method: metodo,
        headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
    let datos = null;
    try { datos = await r.json(); } catch { /* respuesta vacía */ }
    return { status: r.status, datos };
}

/** Próximo día hábil (lunes a viernes) a partir de mañana, en formato YYYY-MM-DD. */
function proximoDiaHabil(diasExtra = 0) {
    const d = new Date();
    d.setDate(d.getDate() + 7 + diasExtra);
    while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
}

before(async () => {
    if (!PASSWORD) {
        throw new Error('Defina TEST_PASSWORD en backend/.env con la contraseña de las cuentas de prueba.');
    }
    servidor = app.listen(0);
    base = `http://127.0.0.1:${servidor.address().port}`;

    // La API está protegida con JWT: se inicia sesión como administrador
    const login = await api('POST', '/api/auth/login', { correo: 'admin@salud360.com', contrasena: PASSWORD });
    assert.equal(login.status, 200, 'No se pudo iniciar sesión como administrador');
    token = login.datos.token;
});

after(async () => {
    servidor.close();
    await pool.end();
});

test('health: la API se conecta a la base de datos', async () => {
    const r = await api('GET', '/api/health');
    assert.equal(r.status, 200);
});

test('login correcto por correo devuelve token y rol', async () => {
    const r = await api('POST', '/api/auth/login', { correo: 'admin@salud360.com', contrasena: PASSWORD });
    assert.equal(r.status, 200);
    assert.ok(r.datos.token);
    assert.equal(r.datos.usuario.rol_usuario, 'Admin');
});

test('login de médico y recepcionista devuelve el rol esperado por el frontend', async () => {
    const m = await api('POST', '/api/auth/login', { correo: 'lgomez@salud360.com', contrasena: PASSWORD });
    assert.equal(m.datos.usuario.rol_usuario, 'Medico');
    const r = await api('POST', '/api/auth/login', { correo: 'mruiz@salud360.com', contrasena: PASSWORD });
    assert.equal(r.datos.usuario.rol_usuario, 'Recepcionista');
});

test('sin token la API responde 401', async () => {
    const r = await fetch(base + '/api/pacientes');
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error, 'Token de acceso requerido');
});

test('con un token inválido o alterado la API responde 401', async () => {
    const r = await fetch(base + '/api/pacientes', { headers: { Authorization: 'Bearer token-falso' } });
    assert.equal(r.status, 401);
    assert.equal((await r.json()).error, 'Sesión expirada o token inválido');
});

test('login y health siguen siendo públicos', async () => {
    const h = await fetch(base + '/api/health');
    assert.equal(h.status, 200);
    const l = await fetch(base + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ correo: 'admin@salud360.com', contrasena: 'incorrecta' }),
    });
    assert.equal(l.status, 401); // credenciales incorrectas, no "token requerido"
    assert.equal((await l.json()).error, 'Credenciales incorrectas');
});

test('login con contraseña incorrecta responde 401', async () => {
    const r = await api('POST', '/api/auth/login', { correo: 'admin@salud360.com', contrasena: 'incorrecta' });
    assert.equal(r.status, 401);
});

test('catálogos: especialidades y diagnósticos', async () => {
    const e = await api('GET', '/api/especialidades');
    assert.equal(e.status, 200);
    assert.ok(e.datos[0].nombre);
    const d = await api('GET', '/api/diagnosticos');
    assert.ok(d.datos[0].codigo);
});

test('listados principales responden 200', async () => {
    for (const ruta of ['/api/pacientes', '/api/medicos', '/api/recepcionistas', '/api/citas',
        '/api/citas/hoy', '/api/historiales', '/api/dashboard/estadisticas',
        '/api/dashboard/actividad-reciente', '/api/medicos/1/horarios', '/api/medico/perfil/2',
        '/api/recepcionista/perfil/5', '/api/medico/citas/2']) {
        const r = await api('GET', ruta);
        assert.equal(r.status, 200, `${ruta} respondió ${r.status}: ${JSON.stringify(r.datos)}`);
    }
});

test('flujo completo: paciente -> cita -> conflicto -> historial -> eliminar', async () => {
    const cedula = String(Date.now()).slice(-10);
    const p = await api('POST', '/api/pacientes', {
        cedula, nombres: 'Prueba', apellidos: 'Automática', telefono: '0990000000',
        direccion: 'Machala', fecha_nacimiento: '2000-01-01', sexo: 'M'
    });
    assert.equal(p.status, 201, JSON.stringify(p.datos));
    const idPaciente = p.datos.id_paciente;

    const fecha = proximoDiaHabil();
    const cita = { id_paciente: idPaciente, id_medico: 1, id_especialidad: 1, fecha,
        hora_inicio: '10:00', hora_fin: '10:30', motivo: 'Prueba' };
    const c = await api('POST', '/api/citas', cita);
    assert.equal(c.status, 201, JSON.stringify(c.datos));

    const choque = await api('POST', '/api/citas', { ...cita, hora_inicio: '10:15', hora_fin: '10:45' });
    assert.equal(choque.status, 400);
    assert.match(choque.datos.error, /Conflicto de Agenda/);

    const fuera = await api('POST', '/api/citas', { ...cita, hora_inicio: '20:00', hora_fin: '20:30' });
    assert.equal(fuera.status, 400);

    // No se puede desactivar al paciente con una cita pendiente
    const baja = await api('PATCH', `/api/pacientes/${idPaciente}/desactivar`);
    assert.equal(baja.status, 400);

    const h = await api('POST', '/api/historial', {
        id_paciente: idPaciente, id_medico: 1, id_especialidad: 1, id_cita: c.datos.id_cita,
        estatura: '1.70', peso: '70', tipo_sangre: 'O+', motivo: 'Control', diagnosticos: [1, 3]
    });
    assert.equal(h.status, 201, JSON.stringify(h.datos));
    assert.equal(Number(h.datos.imc_calculado), 24.22);

    const citas = await api('GET', '/api/citas');
    assert.equal(citas.datos.find((x) => x.id_cita === c.datos.id_cita).estado, 'Finalizada');

    const lista = await api('GET', '/api/historiales');
    const creado = lista.datos.find((x) => x.id === h.datos.id_historial);
    assert.deepEqual(creado.diagnosticos_ids, [1, 3]);

    const del = await api('DELETE', `/api/historiales/${h.datos.id_historial}`);
    assert.equal(del.status, 200);

    const ok = await api('PATCH', `/api/pacientes/${idPaciente}/desactivar`);
    assert.equal(ok.status, 200);
});

test('cédula duplicada responde 409 y cédula inválida 400', async () => {
    const base = { nombres: 'X', apellidos: 'Y', fecha_nacimiento: '2000-01-01', sexo: 'F' };
    const dup = await api('POST', '/api/pacientes', { ...base, cedula: '0707777777' });
    assert.equal(dup.status, 409);
    const inv = await api('POST', '/api/pacientes', { ...base, cedula: '12AB' });
    assert.equal(inv.status, 400);
});

test('crear médico con cuenta de acceso y luego iniciar sesión', async () => {
    const sufijo = String(Date.now()).slice(-6);
    const correo = `test${sufijo}@salud360.com`;
    const m = await api('POST', '/api/medicos', {
        cedula: `0790${sufijo}`, nombres: 'Doc', apellidos: 'Prueba', telefono: '0999999999',
        correo_electronico: correo, contrasena: 'clave123', numero_licencia: `MED-T-${sufijo}`, especialidades: [1, 3]
    });
    assert.equal(m.status, 201, JSON.stringify(m.datos));
    const login = await api('POST', '/api/auth/login', { correo, contrasena: 'clave123' });
    assert.equal(login.datos.usuario.rol_usuario, 'Medico');

    const des = await api('PATCH', `/api/medicos/${m.datos.id_medico}/desactivar`);
    assert.equal(des.status, 200);
    const sinAcceso = await api('POST', '/api/auth/login', { correo, contrasena: 'clave123' });
    assert.equal(sinAcceso.status, 401);
});

// ---------------------------------------------------------------------
// SC-003: registro de inasistencia (estado 'No asistió')
// ---------------------------------------------------------------------
async function pacienteDePrueba(sufijo) {
    const cedula = (String(Date.now()) + sufijo).slice(-10);
    const p = await api('POST', '/api/pacientes', {
        cedula, nombres: 'Inasistencia', apellidos: 'Prueba ' + sufijo, telefono: '0990000000',
        direccion: 'Machala', fecha_nacimiento: '1995-05-05', sexo: 'F'
    });
    assert.equal(p.status, 201, JSON.stringify(p.datos));
    return p.datos.id_paciente;
}

test('SC-003: una cita vencida se marca como No asistió y queda cerrada', async () => {
    const idPaciente = await pacienteDePrueba('1');
    // Lunes ya pasado, dentro de la jornada del médico 1 (lunes a sábado 08:00-12:00)
    const c = await api('POST', '/api/citas', { id_paciente: idPaciente, id_medico: 1, id_especialidad: 1,
        fecha: '2026-06-01', hora_inicio: '11:00', hora_fin: '11:30', motivo: 'Prueba SC-003' });
    assert.equal(c.status, 201, JSON.stringify(c.datos));

    const r = await api('PATCH', `/api/citas/${c.datos.id_cita}/inasistencia`);
    assert.equal(r.status, 200, JSON.stringify(r.datos));
    const citas = await api('GET', '/api/citas');
    assert.equal(citas.datos.find((x) => x.id_cita === c.datos.id_cita).estado, 'No asistió');

    // Estado final: ya no se puede atender, cancelar, reprogramar ni repetir
    for (const accion of ['atender', 'cancelar', 'inasistencia']) {
        const otra = await api('PATCH', `/api/citas/${c.datos.id_cita}/${accion}`);
        assert.equal(otra.status, 404, accion);
    }
    const repro = await api('PUT', `/api/citas/${c.datos.id_cita}`,
        { fecha: '2026-06-02', hora_inicio: '11:00', hora_fin: '11:30' });
    assert.equal(repro.status, 404);
});

test('SC-003: una cita que aún no termina responde 409 y sigue Agendada', async () => {
    const idPaciente = await pacienteDePrueba('2');
    const c = await api('POST', '/api/citas', { id_paciente: idPaciente, id_medico: 1, id_especialidad: 1,
        fecha: proximoDiaHabil(), hora_inicio: '11:30', hora_fin: '12:00', motivo: 'Prueba SC-003' });
    assert.equal(c.status, 201, JSON.stringify(c.datos));

    const r = await api('PATCH', `/api/citas/${c.datos.id_cita}/inasistencia`);
    assert.equal(r.status, 409);
    const citas = await api('GET', '/api/citas');
    assert.equal(citas.datos.find((x) => x.id_cita === c.datos.id_cita).estado, 'Agendada');
    await api('PATCH', `/api/citas/${c.datos.id_cita}/cancelar`); // limpieza
});

test('SC-003: inasistencia sobre una cita inexistente responde 404', async () => {
    const r = await api('PATCH', '/api/citas/999999/inasistencia');
    assert.equal(r.status, 404);
});
