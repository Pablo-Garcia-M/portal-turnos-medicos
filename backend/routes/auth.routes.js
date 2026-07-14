const router = require('express').Router();
const { body } = require('express-validator');
const { register, login, me } = require('../controllers/authController');
const { verificarToken } = require('../middleware/auth');

// Validacion de entrada (express-validator) -> evita basura y ayuda contra inyecciones.
router.post('/register',
  body('email').isEmail().withMessage('Email invalido'),
  body('password').isLength({ min: 6 }).withMessage('Minimo 6 caracteres'),
  body('nombre').notEmpty(),
  body('dni').notEmpty(),
  register
);

router.post('/login',
  body('email').isEmail(),
  body('password').notEmpty(),
  login
);

router.get('/me', verificarToken, me);

module.exports = router;
