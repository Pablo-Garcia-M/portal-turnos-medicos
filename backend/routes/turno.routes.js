const router = require('express').Router();
const { verificarToken, verificarRol } = require('../middleware/auth');
const { misTurnos, crearTurno, cancelarTurno, disponibilidad } = require('../controllers/turnoController');

// OJO con el orden: las rutas fijas van ANTES que las dinamicas (/:id),
// si no Express interpretaria "disponibilidad" como un :id.
router.get('/disponibilidad', verificarToken,                           disponibilidad); // logueado
router.get('/mios',           verificarToken,                           misTurnos);      // paciente o profesional
router.post('/',              verificarToken, verificarRol('paciente'), crearTurno);     // solo paciente
router.delete('/:id',         verificarToken, verificarRol('paciente'), cancelarTurno);  // solo paciente (y dueno)

module.exports = router;
