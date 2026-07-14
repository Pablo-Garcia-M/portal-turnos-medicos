const { Profesional, Paciente } = require('../models');

/*
  GET /api/profesionales   (cualquier usuario LOGUEADO)
  Devuelve solo datos NO sensibles: el paciente los necesita para sacar turno.
*/
async function listarProfesionales(req, res) {
  const profs = await Profesional.findAll({
    attributes: ['id', 'nombre', 'tipo', 'especialidad'],
    order: [['nombre', 'ASC']],
  });
  res.json(profs);
}

/*
  GET /api/pacientes   (SOLO profesional) -> buscar / listar pacientes
  Un paciente no puede listar a los demas pacientes (recibe 403).
*/
async function listarPacientes(req, res) {
  const pacientes = await Paciente.findAll({ order: [['nombre', 'ASC']] });
  res.json(pacientes);
}

module.exports = { listarProfesionales, listarPacientes };
