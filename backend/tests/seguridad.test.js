/*
  Pruebas automatizadas de la API — se corren con: npm test

  No usa ninguna libreria de testing: solo Node (fetch viene incluido desde v18).
  El script levanta el servidor, corre las pruebas y lo apaga solo.

  Que prueba:
    A) Flujo real del paciente (login -> sacar turno -> ver turnos/estudios)
    B) Flujo real del profesional (agenda -> historia clinica -> pedir estudio)
    C) SEGURIDAD: autenticacion, RBAC y control de pertenencia (anti-IDOR)
*/

const { spawn, execSync } = require('child_process');
const path = require('path');

const API = 'http://localhost:3000';
const raiz = path.join(__dirname, '..');
let ok = 0, fallos = 0;

// ---------- helpers ----------
async function req(method, ruta, { token, body } = {}) {
  const opciones = { method, headers: {} };
  if (body !== undefined) {
    opciones.headers['Content-Type'] = 'application/json';
    opciones.body = JSON.stringify(body);
  }
  if (token) opciones.headers['Authorization'] = 'Bearer ' + token;
  try {
    const res = await fetch(API + ruta, opciones);
    const texto = await res.text();
    let datos = {};
    try { datos = JSON.parse(texto); } catch { datos = { _texto: texto }; }
    return { status: res.status, datos };
  } catch (e) {
    return { status: 0, datos: { error: e.message } };
  }
}

function check(desc, obtenido, esperado) {
  const igual = JSON.stringify(obtenido) === JSON.stringify(esperado);
  if (igual) { ok++; console.log(`  [OK ] ${desc.padEnd(48)} -> ${JSON.stringify(obtenido)}`); }
  else { fallos++; console.log(`  [!! ] ${desc.padEnd(48)} -> ${JSON.stringify(obtenido)}  (esperaba ${JSON.stringify(esperado)})`); }
}

const titulo = (t) => console.log('\n' + '='.repeat(66) + `\n ${t}\n` + '='.repeat(66));
const login = async (email, password = '1234') =>
  (await req('POST', '/api/auth/login', { body: { email, password } })).datos.token;

// ---------- run ----------
(async () => {
  // Base limpia con datos de ejemplo
  execSync('node seed.js', { cwd: raiz, stdio: 'ignore' });

  const servidor = spawn('node', ['server.js'], { cwd: raiz, stdio: 'ignore', detached: true });
  const apagar = () => { try { process.kill(-servidor.pid); } catch {} };

  // Esperar a que la API responda
  let vivo = false;
  for (let i = 0; i < 40; i++) {
    const { status } = await req('GET', '/api/health');
    if (status === 200) { vivo = true; break; }
    await new Promise(r => setTimeout(r, 500));
  }
  if (!vivo) { console.error('El servidor no levantó.'); apagar(); process.exit(1); }

  const pac = await login('paciente@demo.com');
  const med = await login('medico@demo.com');

  titulo('A) FLUJO DEL PACIENTE');
  const me = await req('GET', '/api/auth/me', { token: pac });
  check('GET /auth/me', me.status, 200);
  check('  devuelve el nombre', me.datos.nombre, 'Juan Paciente');

  const profs = await req('GET', '/api/profesionales', { token: pac });
  check('GET /profesionales', profs.status, 200);
  check('  hay profesionales cargados', profs.datos.length > 0, true);

  const disp1 = await req('GET', '/api/turnos/disponibilidad?profesionalId=2&fecha=2026-09-01', { token: pac });
  check('GET /turnos/disponibilidad', disp1.status, 200);
  check('  sin turnos todavia', disp1.datos.ocupados, []);

  const nuevo = await req('POST', '/api/turnos', { token: pac, body: { profesionalId: 2, fecha: '2026-09-01', hora: '10:30' } });
  check('POST /turnos (sacar turno)', nuevo.status, 201);

  const disp2 = await req('GET', '/api/turnos/disponibilidad?profesionalId=2&fecha=2026-09-01', { token: pac });
  check('  el horario queda ocupado', disp2.datos.ocupados, ['10:30']);
  check('POST /turnos duplicado -> 409', (await req('POST', '/api/turnos', { token: pac, body: { profesionalId: 2, fecha: '2026-09-01', hora: '10:30' } })).status, 409);

  const mios = await req('GET', '/api/turnos/mios', { token: pac });
  check('GET /turnos/mios', mios.status, 200);
  check('  todos los turnos son mios', mios.datos.every(t => t.pacienteId === 1), true);

  titulo('B) FLUJO DEL PROFESIONAL (y cruce con el paciente)');
  const agenda = await req('GET', '/api/turnos/mios', { token: med });
  check('GET /turnos/mios (agenda)', agenda.status, 200);
  check('  ve el turno recien sacado', agenda.datos.some(t => t.id === nuevo.datos.id), true);

  check('GET /pacientes', (await req('GET', '/api/pacientes', { token: med })).status, 200);
  check('POST /historias (cargar HC)', (await req('POST', '/api/historias', { token: med, body: { pacienteId: 1, texto: 'Control anual OK.' } })).status, 201);
  const hist = await req('GET', '/api/pacientes/1/historias', { token: med });
  check('  la HC quedo guardada', hist.datos.some(h => h.texto === 'Control anual OK.'), true);

  check('POST /estudios (el medico lo solicita)', (await req('POST', '/api/estudios', { token: med, body: { pacienteId: 1, tipo: 'Analisis de bioquimica', detalle: 'Hemograma completo' } })).status, 201);
  const est = await req('GET', '/api/estudios/mios', { token: pac });
  check('  EL PACIENTE LO VE en sus estudios', est.datos.some(e => e.detalle === 'Hemograma completo'), true);

  titulo('C) SEGURIDAD');
  console.log(' -- Autenticacion (quien sos) --');
  check('sin token', (await req('GET', '/api/turnos/mios')).status, 401);
  check('token adulterado', (await req('GET', '/api/turnos/mios', { token: 'a.b.c' })).status, 401);
  check('login con clave incorrecta', (await req('POST', '/api/auth/login', { body: { email: 'paciente@demo.com', password: 'mal' } })).status, 401);

  console.log(' -- RBAC (un paciente no puede actuar como profesional) --');
  check('PACIENTE -> GET /pacientes', (await req('GET', '/api/pacientes', { token: pac })).status, 403);
  check('PACIENTE -> GET /pacientes/1/historias', (await req('GET', '/api/pacientes/1/historias', { token: pac })).status, 403);
  check('PACIENTE -> POST /historias', (await req('POST', '/api/historias', { token: pac, body: { pacienteId: 1, texto: 'x' } })).status, 403);
  check('PACIENTE -> POST /estudios', (await req('POST', '/api/estudios', { token: pac, body: { pacienteId: 1, tipo: 'x' } })).status, 403);
  check('PROFESIONAL -> POST /turnos', (await req('POST', '/api/turnos', { token: med, body: { profesionalId: 1, fecha: '2026-09-02', hora: '09:00' } })).status, 403);

  console.log(' -- Pertenencia / IDOR (no ver ni tocar datos de otro) --');
  const idor = await req('POST', '/api/turnos', { token: pac, body: { pacienteId: 999, profesionalId: 3, fecha: '2026-09-05', hora: '12:00' } });
  check('mando pacienteId:999 -> guarda el mio (1)', idor.datos.pacienteId, 1);

  await req('POST', '/api/auth/register', { body: { email: 'ana@demo.com', password: '123456', nombre: 'Ana Test', dni: '99887766' } });
  const ana = await login('ana@demo.com', '123456');
  check('el registro publico crea PACIENTE', (await req('GET', '/api/auth/me', { token: ana })).datos.rol, 'paciente');
  check('otro paciente NO cancela mi turno', (await req('DELETE', `/api/turnos/${nuevo.datos.id}`, { token: ana })).status, 403);
  check('yo SI cancelo mi turno', (await req('DELETE', `/api/turnos/${nuevo.datos.id}`, { token: pac })).status, 200);

  console.log(' -- Validacion de entrada --');
  check('email invalido', (await req('POST', '/api/auth/register', { body: { email: 'nomail', password: '123456', nombre: 'X', dni: '1' } })).status, 400);
  check('password muy corta', (await req('POST', '/api/auth/register', { body: { email: 'x@y.com', password: '12', nombre: 'X', dni: '2' } })).status, 400);
  check('email duplicado', (await req('POST', '/api/auth/register', { body: { email: 'ana@demo.com', password: '123456', nombre: 'X', dni: '3' } })).status, 409);

  console.log('\n' + '='.repeat(66));
  console.log(` RESULTADO: ${ok} OK / ${fallos} fallos`);
  console.log('='.repeat(66));

  apagar();
  process.exit(fallos ? 1 : 0);
})();
