const router = require('express').Router();
const { verificarToken, verificarRol } = require('../middleware/auth');
const { misEstudios, solicitarEstudio } = require('../controllers/estudioController');

router.get('/mios', verificarToken, verificarRol('paciente'),    misEstudios);     // paciente ve los suyos
router.post('/',    verificarToken, verificarRol('profesional'), solicitarEstudio);// solo profesional

module.exports = router;
