const { Estudio, Profesional } = require('../models');

/*
  GET /api/estudios/mios   (paciente ve SUS estudios)
  Filtrado por el id del token -> anti-IDOR.
*/
async function misEstudios(req, res) {
  const estudios = await Estudio.findAll({
    where: { pacienteId: req.usuario.pacienteId },
    include: [Profesional],
    order: [['createdAt', 'DESC']],
  });
  res.json(estudios);
}

/*
  GET /api/pacientes/:id/estudios   (SOLO profesional)
  Un paciente que intente llamar esta ruta es frenado por verificarRol
  ANTES de llegar aca (recibe 403). Por eso el profesional si puede pasar
  un :id y esta bien: su rol lo habilita.
*/
async function estudiosDePaciente(req, res) {
  const estudios = await Estudio.findAll({
    where: { pacienteId: req.params.id },
    include: [Profesional],
  });
  res.json(estudios);
}

/*
  POST /api/estudios   (SOLO profesional) -> solicita un estudio a un paciente
  El "solicitadoPorId" sale del token (el profesional logueado).
*/
async function solicitarEstudio(req, res) {
  const { pacienteId, tipo, detalle } = req.body;
  if (!pacienteId || !tipo) return res.status(400).json({ error: 'Faltan datos' });

  const estudio = await Estudio.create({
    pacienteId, tipo, detalle,
    solicitadoPorId: req.usuario.profesionalId,   // <-- del token
    estado: 'Pendiente',
  });
  res.status(201).json(estudio);
}

module.exports = { misEstudios, estudiosDePaciente, solicitarEstudio };
