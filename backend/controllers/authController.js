const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const { Usuario, Paciente, Profesional } = require('../models');

// Arma el JWT. Solo metemos adentro lo imprescindible (ids + rol).
function firmarToken(usuario) {
  return jwt.sign(
    {
      usuarioId: usuario.id,
      rol: usuario.rol,
      pacienteId: usuario.pacienteId,
      profesionalId: usuario.profesionalId,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES || '2h' }
  );
}

/*
  POST /api/auth/register
  Registro publico -> SOLO crea PACIENTES.
  Los profesionales los da de alta un admin (no querés que cualquiera
  se registre solo como "medico"; eso seria una escalada de privilegios).
*/
async function register(req, res) {
  const errores = validationResult(req);
  if (!errores.isEmpty()) return res.status(400).json({ errores: errores.array() });

  const { email, password, nombre, dni, nacimiento } = req.body;

  const existe = await Usuario.findOne({ where: { email } });
  if (existe) return res.status(409).json({ error: 'Ese email ya esta registrado' });

  // NUNCA guardamos la contrasena en texto plano: guardamos su hash.
  const passwordHash = await bcrypt.hash(password, 10);

  const paciente = await Paciente.create({ nombre, dni, nacimiento });
  const usuario = await Usuario.create({
    email, passwordHash, rol: 'paciente', pacienteId: paciente.id,
  });

  return res.status(201).json({ token: firmarToken(usuario), rol: usuario.rol });
}

/*
  POST /api/auth/login
  Valida email + contrasena y devuelve un JWT.
*/
async function login(req, res) {
  const errores = validationResult(req);
  if (!errores.isEmpty()) return res.status(400).json({ errores: errores.array() });

  const { email, password } = req.body;
  const usuario = await Usuario.findOne({ where: { email } });

  // Mensaje generico a proposito: no revelamos si el email existe o no
  // (evita que un atacante descubra que cuentas son validas).
  const passwordOk = usuario && await bcrypt.compare(password, usuario.passwordHash);
  if (!passwordOk) return res.status(401).json({ error: 'Credenciales invalidas' });

  return res.json({ token: firmarToken(usuario), rol: usuario.rol });
}

/*
  GET /api/auth/me
  Devuelve quien es el usuario logueado. Los ids y el rol NO se leen del cliente:
  salen del token ya verificado (req.usuario). El front lo usa para saber que
  vista mostrar y para saludar por nombre.
*/
async function me(req, res) {
  const { usuarioId, rol, pacienteId, profesionalId } = req.usuario;

  let nombre = null;
  let tipo = null;

  if (rol === 'paciente' && pacienteId) {
    const p = await Paciente.findByPk(pacienteId);
    nombre = p ? p.nombre : null;
  } else if (rol === 'profesional' && profesionalId) {
    const p = await Profesional.findByPk(profesionalId);
    if (p) { nombre = p.nombre; tipo = p.tipo; }
  }

  res.json({ usuarioId, rol, pacienteId, profesionalId, nombre, tipo });
}

module.exports = { register, login, me };
