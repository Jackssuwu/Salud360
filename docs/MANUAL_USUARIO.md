# Manual de usuario – Salud360

Guía para usar el sistema según el rol con el que se inicia sesión. Para instalarlo, ver [INSTALACION.md](INSTALACION.md).

## 1. Iniciar sesión

1. Abrir `http://localhost:4200` en el navegador.
2. Escribir el correo (o nombre de usuario) y la contraseña.
3. Presionar **Iniciar Sesión**. El sistema muestra el menú que corresponde al rol del usuario.

Si los datos son incorrectos aparece el mensaje *Credenciales incorrectas. Verifique e intente nuevamente.* Las cuentas desactivadas no pueden ingresar.

> Las contraseñas de demostración se comparten solo dentro del equipo. No las muestre en capturas ni en el video.

## 2. Administrador

| Pantalla | Ruta | Qué permite hacer |
|---|---|---|
| Inicio | `/admin/inicio` | Ver el número de pacientes activos, citas de hoy y especialidades, y las últimas citas creadas |
| Especialidades | `/admin/especialidades` | Crear, editar y desactivar especialidades |
| Médicos | `/admin/medicos` | Registrar médicos con su cuenta de acceso, asignarles especialidades, definir su horario semanal y desactivarlos |
| Recepcionistas | `/admin/recepcionistas` | Registrar, editar y desactivar recepcionistas junto con su cuenta |

Consejos:
- Al definir el horario de un médico, los bloques de un mismo día no pueden superponerse.
- Un médico con citas futuras agendadas no se puede desactivar; primero hay que reprogramar o cancelar esas citas.

## 3. Recepcionista

| Pantalla | Ruta | Qué permite hacer |
|---|---|---|
| Agenda | `/recepcionista/agenda` | Ver la agenda general, filtrarla por médico, reprogramar y cancelar citas |
| Pacientes | `/recepcionista/pacientes` | Buscar pacientes, registrarlos, editar sus datos y agendarles citas |

Para agendar una cita:
1. En **Pacientes**, buscar o registrar al paciente.
2. Presionar el botón **Agendar Cita** de su fila y elegir la especialidad, el médico, la fecha y la hora.
3. Guardar. La cita aparece en la **Agenda**. Si el médico no atiende a esa hora o ya tiene otra cita, el sistema muestra el motivo y no guarda la cita.

## 4. Médico

| Pantalla | Ruta | Qué permite hacer |
|---|---|---|
| Agenda | `/medico/agenda` | Ver sus citas (agendadas, finalizadas y canceladas), marcarlas como atendidas o cancelarlas |
| Pacientes | `/medico/pacientes` | Consultar el listado de pacientes |
| Historial | `/medico/historial` | Registrar y editar el historial clínico de una consulta |

En el historial clínico se registran los signos vitales (estatura en metros, peso en kilogramos, presión arterial, frecuencia cardíaca, temperatura y saturación), el motivo de consulta, los antecedentes, el plan de tratamiento y uno o varios diagnósticos CIE-10. El **IMC se calcula automáticamente**.

## 5. Mensajes frecuentes

| Mensaje | Causa | Qué hacer |
|---|---|---|
| La cédula debe tener exactamente 10 dígitos numéricos | Cédula mal escrita | Corregir la cédula |
| Ya existe un registro con el mismo valor… | Cédula, correo o licencia repetidos | Verificar si la persona ya está registrada |
| Mensaje de choque u horario al agendar | El médico o el paciente ya tienen cita, o la hora está fuera de la jornada | Elegir otra hora o fecha |
| No se puede desactivar… citas futuras | Médico o paciente con citas pendientes | Reprogramar o cancelar esas citas primero |
| Error al conectar / sin respuesta | El backend no está encendido | Iniciar el backend (`npm start` en `backend/`) |
