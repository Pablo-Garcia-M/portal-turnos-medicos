# Portal de Clínica — Turnos, Estudios e Historias Clínicas

Aplicación web para una clínica privada: los **pacientes** sacan turnos, consultan sus
turnos anteriores y ven sus estudios; los **profesionales** (médicos, bioquímicos,
odontólogos, nutricionistas, kinesiólogos) manejan su agenda, cargan historias clínicas
y solicitan análisis.

Es **una sola aplicación con un único login**. Lo que cambia no es la página: es el
**rol** del usuario. El backend decide qué datos entrega y qué acciones habilita.

> **La seguridad no está en el frontend, está en la API.** Cada request pasa por
> middlewares que verifican *quién sos* (JWT), *qué podés hacer* (RBAC) y *si el dato
> es tuyo* (control de pertenencia).

---

## Funcionalidades

**Paciente**
- Buscar profesional filtrando por tipo, especialidad, nombre o texto libre
- Sacar turno eligiendo fecha y horario (franjas de 30 min, 08:00 a 18:30)
- Ver turnos pendientes y realizados, y cancelar los pendientes
- Consultar sus estudios (análisis, radiografías) con su estado

**Profesional**
- Ver su agenda de turnos
- Buscar pacientes y abrir su ficha
- Cargar historia clínica y observaciones
- Solicitar estudios, que le aparecen al paciente en su portal

---

## Stack

| Capa | Tecnología |
|------|-----------|
| Frontend | HTML + **Bootstrap 5** + JavaScript (sin framework, sin CSS propio salvo el tema) |
| Backend | **Node.js + Express** |
| Base de datos | **Sequelize** + SQLite (desarrollo) → Postgres/Supabase (producción) |
| Autenticación | **JWT** (`jsonwebtoken`) + **bcryptjs** |
| Seguridad | `helmet`, `cors`, `express-rate-limit`, `express-validator` |

---

## Cómo correrlo

Necesitás **Node 18 o superior**.

```bash
git clone https://github.com/TU-USUARIO/clinica-app.git
cd clinica-app/backend

npm install                 # instalar dependencias
cp .env.example .env        # crear el archivo de entorno
#   -> abrí .env y poné un JWT_SECRET largo y aleatorio
#      podés generarlo con:  openssl rand -hex 32

npm run seed                # crea las tablas + datos de ejemplo
npm start                   # levanta todo
```

Abrí **http://localhost:3000** — el backend también sirve el frontend, así que con un
solo comando tenés la app andando.

### Cuentas de prueba

| Email | Contraseña | Rol |
|-------|-----------|-----|
| `paciente@demo.com` | `1234` | paciente |
| `medico@demo.com` | `1234` | profesional |
| `admin@demo.com` | `1234` | admin |

> Son cuentas de ejemplo creadas por `npm run seed`. Borralas antes de cualquier uso real.

### Probar el flujo completo

1. Entrá como **médico** → pestaña *Pacientes* → elegí *Juan Paciente* → cargá una
   observación y solicitá un análisis de bioquímica.
2. Salí y entrá como **paciente** → pestaña *Estudios*: ahí está el análisis que
   el médico acaba de pedir.

---

## Estructura

```
clinica-app/
├── backend/
│   ├── server.js              # arranque, middlewares globales, montaje de rutas
│   ├── config/database.js     # conexión a la base (cambiar acá para Postgres)
│   ├── models/index.js        # tablas y relaciones
│   ├── middleware/auth.js     # verificarToken (JWT) y verificarRol (RBAC)
│   ├── controllers/           # lógica de cada recurso
│   ├── routes/                # qué middleware protege cada endpoint
│   ├── tests/seguridad.test.js# pruebas automatizadas (npm test)
│   ├── seed.js                # datos de ejemplo
│   └── .env.example
└── frontend/
    └── index.html             # la app entera (Bootstrap + fetch a la API)
```

---

## Cómo funciona la seguridad

Tres capas, **todas del lado del servidor**. Es el punto central del proyecto.

### 1. Autenticación — *¿quién sos?* (`verificarToken`)

Al loguearse, el backend compara la contraseña contra su **hash** (bcrypt: la contraseña
nunca se guarda en texto plano) y devuelve un **JWT firmado** con `JWT_SECRET`.
En cada request siguiente el cliente manda ese token; si falta o está adulterado → **401**.

Como el token está firmado, **nadie puede editarlo para cambiar su rol**: si lo tocan,
la firma deja de validar.

### 2. Autorización por rol / RBAC — *¿qué podés hacer?* (`verificarRol`)

Antes de entrar al endpoint se chequea el rol que viene dentro del token. Un paciente
que golpea un endpoint de profesional recibe **403**.

**Esto es lo que impide que un paciente actúe como médico**, y no depende de cuántas
páginas tenga el frontend: un atacante puede ignorar la interfaz y pegarle directo a la
API con curl o Postman. La cerradura está acá.

### 3. Control de pertenencia — *¿este dato es tuyo?*

No alcanza con ser paciente: los datos se filtran **siempre por el id que viene del
token**, nunca por un id de la URL o del body. Así se evita el **IDOR**
(*Insecure Direct Object Reference*): que alguien vea o modifique datos de otro
cambiando un número.

```js
// Ejemplo real (controllers/turnoController.js)
// El pacienteId sale del TOKEN, no del body que manda el cliente:
const turno = await Turno.create({
  pacienteId: req.usuario.pacienteId,   // <-- del token
  profesionalId, fecha, hora,
});
```

Si un paciente manda `{"pacienteId": 999}` para sacar un turno a nombre de otro,
el dato se ignora. Hay una prueba automatizada que lo verifica.

### Otras medidas

- **Registro público solo crea pacientes.** Los profesionales los da de alta un admin
  (si cualquiera pudiera registrarse como médico, todo lo anterior no serviría de nada).
- **Rate limiting** en `/api/auth` (20 intentos cada 15 min) → frena fuerza bruta.
- **Validación de entrada** con `express-validator` en registro y login.
- **Mensajes de error genéricos** en el login ("Credenciales inválidas"): no revelamos
  si el email existe, para que nadie pueda descubrir qué cuentas son válidas.
- **`helmet`** para cabeceras HTTP seguras y **CORS** configurable.
- **El token se guarda en memoria, no en `localStorage`**. `localStorage` es cómodo pero
  queda expuesto a **XSS**: cualquier script inyectado puede leerlo y robar la sesión.
  El precio es que hay que loguearse de nuevo al recargar.
- **Escapado de HTML** en el frontend antes de mostrar datos de la base (anti-XSS).
- **Sin `stack traces` al cliente**: los errores internos no filtran detalles.

### Mapeo con OWASP Top 10

| Riesgo | Cómo se aborda |
|--------|----------------|
| **A01** Broken Access Control | RBAC + control de pertenencia (anti-IDOR) |
| **A02** Cryptographic Failures | Contraseñas hasheadas con bcrypt · HTTPS pendiente para producción |
| **A03** Injection | Sequelize (consultas parametrizadas) + validación de entrada |
| **A07** Auth Failures | Rate limiting, expiración de tokens, errores genéricos |

---

## Endpoints y qué los protege

`verificarToken` = tenés que estar logueado · `verificarRol(...)` = tenés que tener ese rol

| Método | Ruta | ¿Quién? | Protección |
|--------|------|---------|------------|
| POST | `/api/auth/register` | Público | validación + rate-limit · **solo crea pacientes** |
| POST | `/api/auth/login` | Público | validación + rate-limit · devuelve el JWT |
| GET | `/api/auth/me` | Logueado | `verificarToken` |
| GET | `/api/profesionales` | Logueado | `verificarToken` · solo datos no sensibles |
| GET | `/api/turnos/disponibilidad` | Logueado | `verificarToken` · devuelve horas, no pacientes |
| GET | `/api/turnos/mios` | Logueado | `verificarToken` · filtra por el id del token |
| POST | `/api/turnos` | Paciente | `verificarRol('paciente')` · el `pacienteId` sale del token |
| DELETE | `/api/turnos/:id` | Paciente (dueño) | `verificarRol` + **pertenencia** |
| GET | `/api/estudios/mios` | Paciente | `verificarRol('paciente')` · filtra por el token |
| POST | `/api/estudios` | Profesional | `verificarRol('profesional')` |
| POST | `/api/historias` | Profesional | `verificarRol('profesional')` |
| GET | `/api/pacientes` | Profesional | `verificarRol('profesional')` |
| GET | `/api/pacientes/:id/estudios` | Profesional | `verificarRol('profesional')` |
| GET | `/api/pacientes/:id/historias` | Profesional | `verificarRol('profesional')` |

---

## Pruebas

```bash
npm test
```

El script levanta el servidor, corre **33 pruebas** y lo apaga solo. No usa ninguna
librería externa, solo Node.

Cubre el flujo real (paciente saca turno → el médico lo ve en su agenda → el médico pide
un estudio → el paciente lo ve) y la seguridad:

```
 -- Autenticacion (quien sos) --
  [OK ] sin token                                        -> 401
  [OK ] token adulterado                                 -> 401
  [OK ] login con clave incorrecta                       -> 401
 -- RBAC (un paciente no puede actuar como profesional) --
  [OK ] PACIENTE -> GET /pacientes                       -> 403
  [OK ] PACIENTE -> POST /historias                      -> 403
 -- Pertenencia / IDOR (no ver ni tocar datos de otro) --
  [OK ] mando pacienteId:999 -> guarda el mio (1)        -> 1
  [OK ] otro paciente NO cancela mi turno                -> 403
  [OK ] yo SI cancelo mi turno                           -> 200

 RESULTADO: 33 OK / 0 fallos
```

---

## Decisiones de diseño

**¿Por qué una sola app y no dos sitios separados (uno para pacientes, otro para médicos)?**
Porque separar el frontend **no agrega seguridad**: el frontend corre en la máquina del
usuario, que puede ignorarlo y pegarle directo a la API. Dos frontends serían dos puertas
a la misma casa; la cerradura está en los datos. Además duplicaría la lógica de login
(el doble de superficie para meter un bug) y daría una falsa sensación de seguridad.
La separación que **sí** suma es a nivel de red (exponer el panel de profesionales solo
por VPN o red interna), y eso va **encima** del RBAC, no en lugar de él.

**¿Por qué "tipo" de profesional no es un rol?**
Médico, bioquímico, odontólogo, nutricionista y kinesiólogo comparten el rol
`profesional`. El tipo es un **atributo** (se muestra y sirve para filtrar), no una
frontera de permisos. La frontera crítica es *paciente vs profesional*. Si más adelante
necesitás que solo el bioquímico cargue resultados, se refina el RBAC ahí puntualmente.

**¿Por qué SQLite?**
Para que el proyecto levante sin instalar nada. Cambiar a Postgres/Supabase es editar
**un solo archivo** (`config/database.js`); el resto del código queda igual.

---

## Estado del proyecto

Esto es un **proyecto académico / demo funcional**. La lógica de seguridad está
implementada y probada, pero **antes de usarlo con pacientes reales** falta:

- [ ] **HTTPS obligatorio.** Datos de salud viajando en claro es grave.
- [ ] `JWT_SECRET` fuerte y fuera del repo (ya está en `.gitignore`).
- [ ] `FRONTEND_URL` con el dominio real en el CORS, no `*`.
- [ ] Migrar de SQLite a **Postgres/Supabase**.
- [ ] **Registro de auditoría**: quién vio o modificó qué historia clínica y cuándo.
- [ ] Refresh tokens / renovación de sesión.
- [ ] Subida real de archivos de estudios (hoy el estado es informativo).
- [ ] Recuperación de contraseña.
- [ ] **Marco legal**: los datos de salud son *datos sensibles* según la Ley 25.326 de
      Protección de Datos Personales, con requisitos más estrictos que los datos comunes.
      Conviene verificar la normativa vigente antes de manejar pacientes reales.

---

## Licencia

MIT — libre para usar y modificar.
