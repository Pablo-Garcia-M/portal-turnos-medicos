const { HistoriaClinica, Profesional } = require('../models');

/*
  GET /api/pacientes/:id/historias   (SOLO profesional)
*/
async function historiasDePaciente(req, res) {
  const historias = await HistoriaClinica.findAll({
    where: { pacienteId: req.params.id },
    include: [Profesional],
    order: [['fecha', 'DESC']],
  });
  res.json(historias);
}

/*
  POST /api/historias   (SOLO profesional)
  Un paciente NUNCA debe poder escribir en una historia clinica.
  Eso lo garantiza verificarRol('profesional') en la ruta.
  El profesionalId sale del token.
*/
async function crearHistoria(req, res) {
  const { pacienteId, texto } = req.body;
  if (!pacienteId || !texto) return res.status(400).json({ error: 'Faltan datos' });

  const historia = await HistoriaClinica.create({
    pacienteId, texto,
    profesionalId: req.usuario.profesionalId,   // <-- del token
    fecha: new Date().toISOString().split('T')[0],
  });
  res.status(201).json(historia);
}

module.exports = { historiasDePaciente, crearHistoria };
