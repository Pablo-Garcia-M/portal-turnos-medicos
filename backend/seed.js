require('dotenv').config();
const bcrypt = require('bcryptjs');
const { sequelize, Usuario, Paciente, Profesional, Turno, Estudio, HistoriaClinica } = require('./models');

/*
  Carga datos de ejemplo. OJO: sync({ force: true }) BORRA y recrea las tablas.
  Usalo solo en desarrollo.
*/
async function seed() {
  await sequelize.sync({ force: true });

  const profesionales = await Profesional.bulkCreate([
    { nombre: 'Dra. Laura Gimenez',   tipo: 'Medico',        especialidad: 'Clinica Medica'    },
    { nombre: 'Dr. Martin Rios',      tipo: 'Medico',        especialidad: 'Cardiologia'       },
    { nombre: 'Bioq. Sofia Herrera',  tipo: 'Bioquimico',    especialidad: 'Analisis Clinicos' },
    { nombre: 'Od. Diego Sosa',       tipo: 'Odontologo',    especialidad: 'Odontologia'       },
    { nombre: 'Lic. Carla Dominguez', tipo: 'Nutricionista', especialidad: 'Nutricion'         },
    { nombre: 'Klgo. Andres Molina',  tipo: 'Kinesiologo',   especialidad: 'Kinesiologia'      },
  ]);

  const pacientes = await Paciente.bulkCreate([
    { nombre: 'Juan Paciente', dni: '30111222', nacimiento: '1990-05-14' },
    { nombre: 'Ana Lopez',     dni: '28999111', nacimiento: '1985-11-02' },
  ]);

  const hash = await bcrypt.hash('1234', 10);
  await Usuario.create({ email: 'paciente@demo.com', passwordHash: hash, rol: 'paciente',    pacienteId: pacientes[0].id });
  await Usuario.create({ email: 'medico@demo.com',   passwordHash: hash, rol: 'profesional', profesionalId: profesionales[1].id });
  await Usuario.create({ email: 'admin@demo.com',    passwordHash: hash, rol: 'admin' });

  await Turno.bulkCreate([
    { pacienteId: pacientes[0].id, profesionalId: profesionales[1].id, fecha: '2026-05-12', hora: '10:00', estado: 'realizado' },
    { pacienteId: pacientes[0].id, profesionalId: profesionales[3].id, fecha: '2026-07-22', hora: '09:30', estado: 'pendiente' },
  ]);

  await Estudio.bulkCreate([
    { pacienteId: pacientes[0].id, tipo: 'Analisis de sangre',   solicitadoPorId: profesionales[0].id, fecha: '2026-06-05', estado: 'Disponible' },
    { pacienteId: pacientes[0].id, tipo: 'Radiografia de torax', solicitadoPorId: profesionales[1].id, fecha: '2026-06-10', estado: 'Disponible' },
  ]);

  await HistoriaClinica.create({
    pacienteId: pacientes[0].id, profesionalId: profesionales[0].id,
    fecha: '2026-06-03', texto: 'Buena evolucion. Control en 30 dias.',
  });

  console.log('Seed completo.');
  console.log('Usuarios demo (pass: 1234):');
  console.log('  paciente@demo.com  (rol paciente)');
  console.log('  medico@demo.com    (rol profesional)');
  console.log('  admin@demo.com     (rol admin)');
  await sequelize.close();
}

seed();
