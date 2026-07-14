const router = require('express').Router();
const { verificarToken, verificarRol } = require('../middleware/auth');
const { crearHistoria } = require('../controllers/historiaController');

router.post('/', verificarToken, verificarRol('profesional'), crearHistoria);   // solo profesional

module.exports = router;
