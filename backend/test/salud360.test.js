const test = require('node:test');
const assert = require('node:assert/strict');

test('Validación de cálculo de IMC para módulo clínico Salud360', () => {
  const pesoKg = 70;
  const alturaM = 1.75;
  const imc = Number((pesoKg / (alturaM * alturaM)).toFixed(2));
  assert.equal(imc, 22.86);
});

test('Validación de estructura de cita médica', () => {
  const cita = {
    pacienteId: 101,
    medicoId: 12,
    fecha: '2026-12-15',
    estado: 'PROGRAMADA'
  };
  assert.ok(cita.pacienteId > 0);
  assert.equal(cita.estado, 'PROGRAMADA');
});

test('Validación de formato de código diagnóstico CIE-10', () => {
  const regexCie10 = /^[A-Z][0-9]{2}(\.[0-9A-Z]{1,4})?$/;
  assert.equal(regexCie10.test('J00'), true);
  assert.equal(regexCie10.test('E11.9'), true);
  assert.equal(regexCie10.test('1234'), false);
});