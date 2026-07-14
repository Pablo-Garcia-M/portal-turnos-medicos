const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

/* =========================================================================
   MODELOS (tablas de la base de datos)
   ========================================================================= */

// Paciente: datos de la persona que se atiende
const Paciente = sequelize.define('Paciente', {
  nombre:     { type: DataTypes.STRING, allowNull: false },
  dni:        { type: DataTypes.STRING, allowNull: false, unique: true },
  nacimiento: { type: DataTypes.DATEONLY },
});

// Profesional: medico, bioquimico, odontologo, nutricionista, kinesiologo...
// OJO: "tipo" es un ATRIBUTO, no un rol de seguridad. El rol de todos es 'profesional'.
const Profesional = sequelize.define('Profesional', {
  nombre:       { type: DataTypes.STRING, allowNull: false },
  tipo:         { type: DataTypes.STRING, allowNull: false },
  especialidad: { type: DataTypes.STRING },
});

// Usuario: lo que se usa para loguearse. Guarda el HASH de la contrasena, nunca la clave.
// Se vincula a un Paciente O a un Profesional segun el rol.
const Usuario = sequelize.define('Usuario', {
  email:        { type: DataTypes.STRING, allowNull: false, unique: true },
  passwordHash: { type: DataTypes.STRING, allowNull: false },
  rol:          { type: DataTypes.ENUM('paciente', 'profesional', 'admin'), allowNull: false },
});

const Turno = sequelize.define('Turno', {
  fecha:  { type: DataTypes.DATEONLY, allowNull: false },
  hora:   { type: DataTypes.STRING, allowNull: false },
  estado: { type: DataTypes.ENUM('pendiente', 'realizado', 'cancelado'), defaultValue: 'pendiente' },
});

const Estudio = sequelize.define('Estudio', {
  tipo:    { type: DataTypes.STRING, allowNull: false },
  detalle: { type: DataTypes.STRING },
  fecha:   { type: DataTypes.DATEONLY },
  estado:  { type: DataTypes.ENUM('Pendiente', 'Disponible'), defaultValue: 'Pendiente' },
});

const HistoriaClinica = sequelize.define('HistoriaClinica', {
  fecha: { type: DataTypes.DATEONLY, allowNull: false },
  texto: { type: DataTypes.TEXT, allowNull: false },
});

/* =========================================================================
   ASOCIACIONES (relaciones entre tablas)
   ========================================================================= */
Usuario.belongsTo(Paciente,    { foreignKey: 'pacienteId' });
Usuario.belongsTo(Profesional, { foreignKey: 'profesionalId' });

Turno.belongsTo(Paciente,    { foreignKey: 'pacienteId' });
Turno.belongsTo(Profesional, { foreignKey: 'profesionalId' });

Estudio.belongsTo(Paciente,    { foreignKey: 'pacienteId' });
Estudio.belongsTo(Profesional, { foreignKey: 'solicitadoPorId' }); // profesional que lo pidio

HistoriaClinica.belongsTo(Paciente,    { foreignKey: 'pacienteId' });
HistoriaClinica.belongsTo(Profesional, { foreignKey: 'profesionalId' });

module.exports = { sequelize, Usuario, Paciente, Profesional, Turno, Estudio, HistoriaClinica };
