require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { sequelize } = require('./models');

const app = express();

/* =========================================================================
   HARDENING (endurecimiento base)
   ========================================================================= */
/*
  helmet() pone cabeceras HTTP seguras. Ajustamos la Content-Security-Policy
  para permitir los CDN de Bootstrap (si servis el front vos mismo).
  Si en el futuro servis el frontend aparte, podes dejar helmet() a secas.
*/
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      "script-src":  ["'self'", "https://cdn.jsdelivr.net"],
      "style-src":   ["'self'", "'unsafe-inline'", "https://cdn.jsdelivr.net"],
      "font-src":    ["'self'", "https://cdn.jsdelivr.net"],
      "connect-src": ["'self'"],
    },
  },
}));
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));   // en prod: tu dominio, NO "*"
app.use(express.json());                                      // parsea el body JSON

// Servimos el frontend para que todo levante con un solo comando (npm start).
// En produccion es comun servirlo aparte (Nginx / Vercel) pegandole a esta misma API.
app.use(express.static(path.join(__dirname, '..', 'frontend')));

// Limite general de requests (anti abuso)
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

// Limite ESTRICTO para login/registro -> frena fuerza bruta (OWASP A07)
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, max: 20 }));

/* =========================================================================
   RUTAS
   ========================================================================= */
app.use('/api/auth',          require('./routes/auth.routes'));
app.use('/api/turnos',        require('./routes/turno.routes'));
app.use('/api/estudios',      require('./routes/estudio.routes'));
app.use('/api/historias',     require('./routes/historia.routes'));
app.use('/api/pacientes',     require('./routes/paciente.routes'));
app.use('/api/profesionales', require('./routes/profesional.routes'));

// Healthcheck de la API (la raiz "/" ya la toma el frontend estatico)
app.get('/api/health', (req, res) => res.json({ ok: true, api: 'Clinica API' }));

/* =========================================================================
   MANEJO DE ERRORES CENTRAL
   No devolvemos el stack trace al cliente (no filtrar detalles internos).
   ========================================================================= */
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Error interno del servidor' });
});

const PORT = process.env.PORT || 3000;
sequelize.sync().then(() => {
  app.listen(PORT, () => console.log(`API escuchando en http://localhost:${PORT}`));
});
