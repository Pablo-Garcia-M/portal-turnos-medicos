const router = require('express').Router();
const { verificarToken } = require('../middleware/auth');
const { listarProfesionales } = require('../controllers/directorioController');

router.get('/', verificarToken, listarProfesionales);   // cualquier usuario logueado

module.exports = router;
