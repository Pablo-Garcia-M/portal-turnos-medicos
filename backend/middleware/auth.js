const jwt = require('jsonwebtoken');

/* =========================================================================
   AUTENTICACION  (quien sos?)
   Valida el JWT que manda el cliente y "cuelga" el usuario en req.usuario.
   Si el token falta o es invalido -> 401.
   ========================================================================= */
function verificarToken(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'No autenticado' });

  try {
    // El payload trae lo minimo: quien es (ids) y que rol tiene.
    // Como esta FIRMADO con JWT_SECRET, el cliente no lo puede falsificar.
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    // req.usuario = { usuarioId, rol, pacienteId, profesionalId, iat, exp }
    next();
  } catch {
    return res.status(401).json({ error: 'Token invalido o expirado' });
  }
}

/* =========================================================================
   AUTORIZACION por rol  (RBAC)
   Uso: verificarRol('profesional')  o  verificarRol('paciente', 'admin')
   Si el rol no esta permitido -> 403.
   ========================================================================= */
function verificarRol(...rolesPermitidos) {
  return (req, res, next) => {
    if (!req.usuario || !rolesPermitidos.includes(req.usuario.rol))
      return res.status(403).json({ error: 'No tenes permiso para esta accion' });
    next();
  };
}

module.exports = { verificarToken, verificarRol };
