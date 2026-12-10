// Uso: node scripts/cambiar-password.js <correo|usuario> <nueva_contraseña>
// Asigna una contraseña (hash bcrypt) a una cuenta existente.
require('dotenv').config();
const bcrypt = require('bcryptjs');
const pool = require('../db');

(async () => {
    const [cuenta, nueva] = process.argv.slice(2);
    if (!cuenta || !nueva || nueva.length < 6) {
        console.error('Uso: node scripts/cambiar-password.js <correo|usuario> <nueva_contraseña (mín. 6)>');
        process.exit(1);
    }
    const hash = await bcrypt.hash(nueva, 10);
    const r = await pool.query(
        `UPDATE usuarios u SET password = $1
         FROM persona p
         WHERE p.id_persona = u.id_persona AND (LOWER(p.correo) = LOWER($2) OR u.usuario = $2)
         RETURNING u.usuario`, [hash, cuenta]);
    console.log(r.rowCount ? `Contraseña actualizada para ${r.rows[0].usuario}` : 'Cuenta no encontrada');
    await pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
