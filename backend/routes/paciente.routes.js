const router = require('express').Router();
const { verificarToken, verificarRol } = require('../middleware/auth');
const { listarPacientes } = require('../controllers/directorioController');
const { estudiosDePaciente } = require('../controllers/estudioController');
const { historiasDePaciente } = require('../controllers/historiaController');

// TODO este archivo es SOLO para profesionales.
router.get('/',              verificarToken, verificarRol('profesional'), listarPacientes);
router.get('/:id/estudios',  verificarToken, verificarRol('profesional'), estudiosDePaciente);
router.get('/:id/historias', verificarToken, verificarRol('profesional'), historiasDePaciente);

module.exports = router;
