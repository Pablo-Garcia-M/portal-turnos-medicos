const { Turno, Profesional, Paciente } = require('../models');

/*
  GET /api/turnos/mios
  Paciente -> sus turnos.  Profesional -> su agenda.
  SIEMPRE se filtra por el id que viene del TOKEN, nunca por uno de la URL.
  Eso es lo que evita el IDOR (que alguien vea turnos de otro cambiando un numero).
*/
async function misTurnos(req, res) {
  let where = {};
  if (req.usuario.rol === 'paciente')         where = { pacienteId: req.usuario.pacienteId };
  else if (req.usuario.rol === 'profesional') where = { profesionalId: req.usuario.profesionalId };

  const turnos = await Turno.findAll({
    where,
    include: [Profesional, Paciente],
    order: [['fecha', 'ASC'], ['hora', 'ASC']],
  });
  res.json(turnos);
}

/*
  POST /api/turnos   (solo paciente)
  El pacienteId se toma del TOKEN, NO del body. Asi, aunque el cliente
  mande "pacienteId: 999" para sacar un turno a nombre de otro, se ignora.
*/
async function crearTurno(req, res) {
  const { profesionalId, fecha, hora } = req.body;
  if (!profesionalId || !fecha || !hora)
    return res.status(400).json({ error: 'Faltan datos del turno' });

  // No permitir doble reserva del mismo horario para ese profesional.
  const ocupado = await Turno.findOne({
    where: { profesionalId, fecha, hora, estado: 'pendiente' },
  });
  if (ocupado) return res.status(409).json({ error: 'Ese horario ya esta ocupado' });

  const turno = await Turno.create({
    pacienteId: req.usuario.pacienteId,   // <-- del token, no del cliente
    profesionalId, fecha, hora, estado: 'pendiente',
  });
  res.status(201).json(turno);
}

/*
  DELETE /api/turnos/:id   (paciente cancela SU turno)
  Control de PERTENENCIA: el turno tiene que ser del paciente logueado.
*/
async function cancelarTurno(req, res) {
  const turno = await Turno.findByPk(req.params.id);
  if (!turno) return res.status(404).json({ error: 'Turno no encontrado' });

  if (turno.pacienteId !== req.usuario.pacienteId)
    return res.status(403).json({ error: 'No es tu turno' });

  await turno.destroy();
  res.json({ ok: true });
}

/*
  GET /api/turnos/disponibilidad?profesionalId=2&fecha=2026-08-01
  Devuelve SOLO las horas ya ocupadas de ese profesional en esa fecha.
  Cualquier usuario logueado puede consultarlo (el paciente lo necesita para
  sacar turno), pero NO expone datos de nadie: devuelve horas, no pacientes.
*/
async function disponibilidad(req, res) {
  const { profesionalId, fecha } = req.query;
  if (!profesionalId || !fecha)
    return res.status(400).json({ error: 'Faltan profesionalId y fecha' });

  const turnos = await Turno.findAll({
    where: { profesionalId, fecha, estado: 'pendiente' },
    attributes: ['hora'],
  });
  res.json({ ocupados: turnos.map(t => t.hora) });
}

module.exports = { misTurnos, crearTurno, cancelarTurno, disponibilidad };
